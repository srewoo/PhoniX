"""Loudness measurement and normalization of the m4a clips (stdlib + ffmpeg only).

One target for all speech: TARGET_LUFS integrated, true peak <= PEAK_CEILING_DB.
Clips shorter than LOOP_BELOW_S are measured as a seamless loop of themselves, because
BS.1770 gating needs 400 ms blocks and is meaningless on a single 150 ms burst.
Imported by normalize-loudness.py, generate-phonemes.py and (via the CLI) generate-audio.ts.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

PKG = Path(os.environ.get("PHONIX_AUDIO_PKG") or Path(__file__).resolve().parent.parent)  # env override: tests use a temp copy
SIDECAR = PKG / "loudness.json"
TARGET_LUFS = -18.0
PEAK_CEILING_DB = -1.5  # true peak ceiling after AAC encoding
LIMITER_DB = -2.0  # limiter ceiling before encoding; AAC overshoots by up to ~0.5 dB
LOOP_BELOW_S = 2.0  # below this, measure a seamless loop of the clip
LOOP_SIZE = 131072  # samples aloop may buffer: longer than any clip it is applied to
_STRIP = "silenceremove=start_periods=1:start_threshold=-50dB"
IMPULSE_S = 0.4  # below this, a clip is a burst: gain is capped by its peak, never squashed by a limiter
MAX_SQUASH_DB = 8.0  # most a limiter may take off a word's peaks to reach the target
MAX_PASSES = 6
TOLERANCE_DB = 0.3  # clips already this close to their goal are left alone, so reruns do not re-encode
ENCODE = ["-ac", "1", "-ar", "22050", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart"]

_I = re.compile(r"^\s+I:\s+(-?[\d.]+|-inf)\s+LUFS", re.M)
_TP = re.compile(r"^\s+Peak:\s+(-?[\d.]+|-inf)\s+dBFS", re.M)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def duration_s(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout
    return float(out.strip())


def measure(path: Path) -> Tuple[float, float]:
    """Returns (integrated LUFS, true peak dBTP) of a clip's speech. Leading and trailing silence is
    stripped, and clips under LOOP_BELOW_S are measured as a seamless loop of themselves: BS.1770 gating
    needs 400 ms blocks, and padding would otherwise count as quiet speech (different for every clip)."""
    chain = [_STRIP, "areverse", _STRIP, "areverse"]
    if duration_s(path) < LOOP_BELOW_S:
        chain.append(f"aloop=loop=60:size={LOOP_SIZE}")
    chain.append("ebur128=peak=true")
    cmd = ["ffmpeg", "-nostats", "-hide_banner", "-i", str(path), "-af", ",".join(chain), "-f", "null", "-"]
    err = subprocess.run(cmd, check=True, capture_output=True, text=True).stderr
    summary = err[err.rfind("Summary:"):]
    i, tp = _I.search(summary), _TP.search(summary)
    if not i or not tp:
        raise RuntimeError(f"{path}: could not parse ebur128 output")
    return float(i.group(1)), float(tp.group(1))


def gain_filter(gain: float, ceil: Optional[float]) -> str:
    chain = f"volume={gain:.3f}dB"
    if ceil is not None:
        limit = 10 ** (ceil / 20)
        chain += f",alimiter=limit={limit:.5f}:attack=2:release=30:level=disabled"
    return chain


def encode(src: Path, dst: Path, gain: float, ceil: Optional[float]) -> None:
    """Same AAC mono 22.05 kHz 64 kbps encode as every other clip, with a gain (and optional peak limiter)."""
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src), "-af", gain_filter(gain, ceil), *ENCODE, str(dst)],
        check=True,
    )


def next_gain(gain: float, ceil: Optional[float], lufs: float, tp: float, max_gain: float) -> Tuple[float, Optional[float]]:
    """One control step from the previous encode's measurement; returns (gain, limiter ceiling), unchanged
    when done. ceil is None for bursts (no limiter).
    Bursts (stops such as /t/ and /k/) hold so little energy for their peak that -18 LUFS would need up to
    +17 dB and clip, so their gain stops at the peak ceiling. AAC overshoots the pre-encode peak by up to
    ~2 dB on noise bursts, hence measuring the real encode rather than trusting the maths."""
    err, safe_peak = TARGET_LUFS - lufs, PEAK_CEILING_DB - 0.4
    if tp > PEAK_CEILING_DB:
        over = tp - safe_peak
        return gain - over, (None if ceil is None else ceil - over)
    if err < -TOLERANCE_DB:
        return gain + err, ceil
    if err > TOLERANCE_DB:
        step = min(err, max_gain - gain) if ceil is not None else min(err, safe_peak - tp)
        return (gain + step, ceil) if step > TOLERANCE_DB else (gain, ceil)
    return gain, ceil


def normalize(path: Path) -> Dict[str, object]:
    """Measures, then re-encodes from the untouched original with a corrected gain until the real encode
    meets the target and the peak ceiling (at most MAX_PASSES). A clip already in spec is left alone.
    Returns the sidecar record."""
    burst = duration_s(path) < IMPULSE_S
    lufs0, tp0 = measure(path)
    err0 = TARGET_LUFS - lufs0
    max_gain = float("inf") if burst else (LIMITER_DB - tp0) + MAX_SQUASH_DB
    if tp0 <= PEAK_CEILING_DB and abs(err0) <= TOLERANCE_DB:
        return record(path, lufs0, tp0, 0.0, False)  # already in spec
    gain = min(err0, LIMITER_DB - tp0) if burst else err0
    ceil: Optional[float] = None if burst else LIMITER_DB
    best: Optional[Tuple[float, float, bytes, float]] = None  # the in-spec encode closest to the target
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "clip.m4a"
        for _ in range(MAX_PASSES):
            encode(path, out, gain, ceil)
            lufs, tp = measure(out)
            if tp <= PEAK_CEILING_DB and (best is None or abs(TARGET_LUFS - lufs) < abs(TARGET_LUFS - best[0])):
                best = (lufs, tp, out.read_bytes(), gain)
            nxt = next_gain(gain, ceil, lufs, tp, max_gain)
            if nxt == (gain, ceil):
                break
            gain, ceil = nxt
    if best is None:
        raise RuntimeError(f"{path}: true peak above {PEAK_CEILING_DB} dBTP after {MAX_PASSES} passes")
    tmp_out = path.with_suffix(".tmp.m4a")  # atomic: an interrupted run never leaves a truncated shipped clip
    tmp_out.write_bytes(best[2])  # peak safety wins over the last 1 dB of loudness when the AAC overshoot oscillates
    tmp_out.replace(path)
    return record(path, best[0], best[1], best[3], abs(TARGET_LUFS - best[0]) > TOLERANCE_DB)


def record(path: Path, lufs: float, tp: float, gain: Optional[float] = None,
           capped: Optional[bool] = None) -> Dict[str, object]:
    """Sidecar entry. gainDb is the gain applied by normalize(); capped means the clip stopped short of the
    target because of its peak ceiling or limiter budget, so it must never be pushed further."""
    rec: Dict[str, object] = {"lufs": round(lufs, 1), "tpDb": round(tp, 1), "ms": round(duration_s(path) * 1000),
                              "bytes": path.stat().st_size, "sha256": sha256(path)}
    if gain is not None:
        rec["gainDb"], rec["capped"] = round(gain, 1), bool(capped)
    return rec


def load_records() -> Dict[str, Dict[str, object]]:
    return json.loads(SIDECAR.read_text("utf8"))["clips"] if SIDECAR.exists() else {}


def save_records(records: Dict[str, Dict[str, object]], keep: Optional[set] = None) -> None:
    """Merges per-clip records (keyed like "us/word.cat.m4a") into packages/audio/loudness.json.
    With keep, entries for clips outside it (deleted from the manifest) are pruned."""
    merged = {k: v for k, v in {**load_records(), **records}.items() if keep is None or k in keep}
    tmp = SIDECAR.with_suffix(".json.tmp")
    tmp.write_text(json.dumps({"targetLufs": TARGET_LUFS, "maxTruePeakDb": PEAK_CEILING_DB,
                               "clips": dict(sorted(merged.items()))}, indent=2) + "\n", "utf8")
    tmp.replace(SIDECAR)
