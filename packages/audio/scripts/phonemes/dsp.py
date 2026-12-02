"""Cutting, trimming, fading, level matching and AAC encoding of phoneme clips."""

from __future__ import annotations

import subprocess
import tempfile
from dataclasses import replace
from pathlib import Path

import numpy as np
import soundfile as sf

from kokoro_synth import SAMPLE_RATE, KokoroSynth, Rendered
from recipes import Recipe

MAX_MS = 1150  # hard cap is 1200 ms; stay safely under after AAC priming
MIN_MS = 160  # floor is 120 ms; stops target 150..450 ms
SILENCE_DB = -40.0  # relative to the clip peak
PEAK_LIMIT_DB = -1.0
FRICATION_LOW_HZ = 1000  # English fricative noise sits above this
VOICING_HIGH_HZ = 900  # voicing bar of a voiced fricative sits below this


def _ms(n_ms: float) -> int:
    return int(SAMPLE_RATE * n_ms / 1000)


def _window(rendered: Rendered, r: Recipe) -> tuple[int, int]:
    start, end = rendered.token_span(*r.cut)
    n = len(rendered.audio)
    if r.extract == "token":
        return start, end
    if r.extract == "to_end":
        return start, n
    if r.extract == "after_closure":
        lo = max(start - _ms(50), 0)
        closure = lo + int(np.argmin(frame_db(rendered.audio[lo:end], 120))) * 120
        after = frame_db(rendered.audio[closure:], 120)
        onset = closure + int(np.argmax(after > after.max() - 15)) * 120  # the release
        # keep the burst / frication only: the UK voice adds a vowel-like release after it
        return closure, min(onset + _ms(r.release_ms), n)
    raise ValueError(f"unknown extract mode {r.extract}")


def strip_vowel_edges(x: np.ndarray, frame: int = 240) -> np.ndarray:
    """Drops leading/trailing frames dominated by energy below 1 kHz (a vowel), keeping
    the burst and aspiration of a released stop."""
    n = len(x) // frame
    if n < 3:
        return x
    frames = x[: n * frame].reshape(n, frame)
    spec = np.abs(np.fft.rfft(frames * np.hanning(frame), axis=1)) ** 2
    low = spec[:, np.fft.rfftfreq(frame, 1 / SAMPLE_RATE) < 1000].sum(axis=1) / (spec.sum(axis=1) + 1e-12)
    keep = np.where(low < 0.7)[0]
    return x[keep[0] * frame: (keep[-1] + 1) * frame] if len(keep) else x


def cut(rendered: Rendered, r: Recipe) -> np.ndarray:
    start, end = _window(rendered, r)
    end = min(end + _ms(r.tail_ms) - _ms(r.end_trim_ms), len(rendered.audio))
    start, end = start + _ms(r.shave_ms), end - (_ms(r.shave_ms) if r.extract == "token" else 0)
    seg = rendered.audio[start:end].copy()
    if r.extract == "after_closure":
        seg = strip_vowel_edges(seg)
    if r.tail_ms:
        # the vowel tail decays fast: a hint of release, not a "tuh"
        n = min(_ms(r.tail_ms), len(seg))
        seg[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2
    return seg


def frame_db(x: np.ndarray, frame: int = 240) -> np.ndarray:
    n = max(len(x) // frame, 1)
    frames = x[: n * frame].reshape(n, frame)
    rms = np.sqrt(np.mean(frames ** 2, axis=1) + 1e-12)
    return 20 * np.log10(rms)


def trim(x: np.ndarray, frame: int = 240, floor_db: float = SILENCE_DB) -> np.ndarray:
    """Drops leading/trailing frames quieter than floor_db below the loudest frame."""
    db = frame_db(x, frame)
    loud = np.where(db > db.max() + floor_db)[0]
    if len(loud) == 0:
        raise ValueError("clip is silent")
    return x[loud[0] * frame: (loud[-1] + 1) * frame]


def fade(x: np.ndarray, in_ms: float = 6, out_ms: float = 25) -> np.ndarray:
    y = x.copy()
    n_in, n_out = min(_ms(in_ms), len(y) // 4), min(_ms(out_ms), len(y) // 3)
    y[:n_in] *= np.linspace(0, 1, n_in)
    y[-n_out:] *= np.linspace(1, 0, n_out)
    return y


def k_weight(x: np.ndarray, sr: int = SAMPLE_RATE) -> np.ndarray:
    """Zero-phase approximation of the ITU-R BS.1770 K-weighting curve (high shelf
    of about +4 dB above ~1.5 kHz), so a hissy /s/ is not louder than a word."""
    f = np.fft.rfftfreq(len(x), 1 / sr)
    shelf_db = 4.0 / (1 + (1500 / np.maximum(f, 1)) ** 2)
    return np.fft.irfft(np.fft.rfft(x) * 10 ** (shelf_db / 20), len(x))


def active_rms_db(x: np.ndarray, sr: int = SAMPLE_RATE) -> float:
    """K-weighted RMS over non-silent frames, so short and long clips compare fairly."""
    db = frame_db(k_weight(x, sr))
    active = db[db > db.max() - 30]
    return float(10 * np.log10(np.mean(10 ** (active / 10))))


def match_level(x: np.ndarray, target_db: float) -> np.ndarray:
    gain = 10 ** ((target_db - active_rms_db(x)) / 20)
    y = x * gain
    peak = float(np.max(np.abs(y))) or 1.0
    limit = 10 ** (PEAK_LIMIT_DB / 20)
    return y * (limit / peak) if peak > limit else y


def stretch(x: np.ndarray, target_ms: int) -> np.ndarray:
    """WSOLA time-stretch (ffmpeg atempo) keeping pitch: sustains a continuant."""
    factor = len(x) / _ms(target_ms)  # atempo < 1 slows down
    if factor >= 0.95:
        return x
    stages: list[str] = []
    while factor < 0.5:
        stages.append("atempo=0.5")
        factor /= 0.5
    stages.append(f"atempo={factor:.4f}")
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SAMPLE_RATE), "-ac", "1", "-i", "-",
         "-af", ",".join(stages), "-f", "f32le", "-"],
        input=x.astype(np.float32).tobytes(), check=True, capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def band(x: np.ndarray, low_hz: float = 0, high_hz: float = SAMPLE_RATE / 2) -> np.ndarray:
    """Zero-phase FFT band-pass with 200 Hz cosine skirts."""
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SAMPLE_RATE)
    low = np.clip((f - low_hz + 200) / 200, 0, 1) if low_hz > 0 else np.ones_like(f)
    gain = low * np.clip((high_hz + 200 - f) / 200, 0, 1)
    return np.fft.irfft(spec * gain, len(x)).astype(np.float32)


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x ** 2) + 1e-12))


def sustain_noise(x: np.ndarray, target_ms: int, n_fft: int = 512) -> np.ndarray:
    """A steady fricative of target_ms: noise with the clip's median magnitude spectrum."""
    hop = n_fft // 4
    win = np.hanning(n_fft)
    frames = [x[i:i + n_fft] * win for i in range(0, len(x) - n_fft, hop)]
    if not frames:
        raise ValueError("fricative too short to analyse")
    spec = np.abs(np.fft.rfft(np.array(frames), axis=1))
    freqs = np.fft.rfftfreq(n_fft, 1 / SAMPLE_RATE)
    power = spec ** 2
    loud = power.sum(axis=1) > power.sum(axis=1).max() * 1e-3
    noisy = power[:, freqs >= FRICATION_LOW_HZ].sum(axis=1) > 0.6 * power.sum(axis=1)
    pick = spec[loud & noisy] if np.any(loud & noisy) else spec[loud]  # frication frames, not the vowel
    mag = np.median(pick, axis=0)
    mag[freqs < FRICATION_LOW_HZ] = 0  # no vowel/voicing residue
    rng = np.random.default_rng(0)
    n = _ms(target_ms)
    out = np.zeros(n + n_fft)
    norm = np.zeros(n + n_fft)
    for i in range(0, n, hop):
        phase = np.exp(1j * rng.uniform(0, 2 * np.pi, len(mag)))
        out[i:i + n_fft] += np.fft.irfft(mag * phase, n_fft) * win
        norm[i:i + n_fft] += win ** 2
    y = (out / np.maximum(norm, 1e-3))[:n]
    attack, release = _ms(40), _ms(80)
    y[:attack] *= np.linspace(0, 1, attack)
    y[-release:] *= np.linspace(1, 0, release)
    return y.astype(np.float32)


def voiced_fricative(voicing: np.ndarray, frication: np.ndarray, target_ms: int) -> np.ndarray:
    """Low band of the stretched voiced token + shaped noise from the devoiced one."""
    voice = band(trim(stretch(trim(voicing), target_ms)), high_hz=VOICING_HIGH_HZ)
    noise = sustain_noise(trim(frication), round(len(voice) / SAMPLE_RATE * 1000))
    n = min(len(voice), len(noise))
    voice, noise = voice[:n], noise[:n]
    return voice + noise * (rms(voice) / rms(noise))


def finish(seg: np.ndarray, target_db: float, r: Recipe, frication: np.ndarray | None = None) -> np.ndarray:
    floor = {"stop": -50.0, "vowel": -35.0}.get(r.kind, SILENCE_DB)  # vowels: drop the breathy decay
    x = trim(seg, floor_db=floor)
    if frication is not None:
        x = voiced_fricative(x, frication, r.stretch_to_ms)
    elif r.stretch_to_ms and r.sustain == "noise":
        x = sustain_noise(x, r.stretch_to_ms)
    elif r.stretch_to_ms:
        x = trim(stretch(x, r.stretch_to_ms))
    x = x[: _ms(MAX_MS)]
    fades = {"stop": (4, 12), "vowel": (30, 60)}.get(r.kind, (6, 40))  # soft vowel onset, no "d"-like click
    x = match_level(fade(x, *fades), target_db)
    if len(x) < _ms(MIN_MS):  # a bare burst can be ~80 ms; pad with silence, never stretch it
        x = np.concatenate([x, np.zeros(_ms(MIN_MS) - len(x))])
    return x.astype(np.float32)


def render_clip(synth: KokoroSynth, voice: str, r: Recipe, target_db: float) -> np.ndarray:
    """Recipe -> finished float clip (24 kHz)."""
    seg = cut(synth.synth(voice, r.carrier, 1.0, dict(r.durations)), r)
    frication = None
    if r.frication:
        carrier, span = r.frication
        frication = cut(synth.synth(voice, carrier), replace(r, cut=span, shave_ms=0, extract="to_end"))
    return finish(seg, target_db, r, frication)


def encode_m4a(x: np.ndarray, out: Path) -> None:
    """AAC in m4a, mono 22.05 kHz 64 kbps: the same format as the word clips."""
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "clip.wav"
        sf.write(wav, x, SAMPLE_RATE, subtype="FLOAT")
        part = out.with_suffix(".tmp.m4a")
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-ac", "1", "-ar", "22050",
             "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(part)],
            check=True,
        )
        part.replace(out)


def probe_ms(path: Path) -> int:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        check=True, capture_output=True, text=True,
    ).stdout
    return round(float(out.strip()) * 1000)


def reference_level_db(paths: list[Path]) -> float:
    """Median active RMS of existing word clips: phonemes play at the same loudness."""
    from analysis import decode  # local import keeps dsp usable without analysis deps

    levels = [active_rms_db(decode(str(p)), sr=16_000) for p in paths]
    return float(np.median(levels))
