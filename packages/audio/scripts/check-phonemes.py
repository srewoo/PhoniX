# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "kokoro==0.9.4",
#   "soundfile==0.13.1",
#   "openai-whisper==20250625",
# ]
# ///
"""Objective QA of the phoneme clips, since nobody in CI can listen:

- duration (decoded) against the brief's per-class targets and the 1200 ms cap
- Whisper (base) transcript: must never be command text ("input", "phon", "text")
  or a spelled-out letter sequence, which is what the old `say` clips produced
- wav2vec2 IPA phone recognition (facebook/wav2vec2-lv-60-espeak-cv-ft)
- spectral sanity: fricatives high-frequency, nasals low and voiced, F1/F2 for vowels

    uv run --python 3.11 packages/audio/scripts/check-phonemes.py [--json out.json]

Exits non-zero if any clip fails a hard check. Prints a markdown table.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import asdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "phonemes"))

import recipes  # noqa: E402
from analysis import PhoneRecognizer, Transcriber, decode, formants, spectral  # noqa: E402

AUDIO = HERE.parent / "public" / "audio"
# The broken `say` clips read "[[inpt PHON]]s[[inpt TEXT]]" aloud; Whisper renders that as
# e.g. "Intfon S. Intaxed" or "Infawn, 1AE, Inf Text", so match the sound-alikes too.
COMMAND_WORDS = re.compile(r"\b(input|inpt|in[ptf]\w+|\w*ph?[oa]w?ne?\b|\w*fawn|te?xt|taxed|bracket)", re.I)
MAX_WORDS = 2  # a pure sound transcribes as at most a word or two ("Huh.", "All right.")
LETTER_RUN = re.compile(r"\b([a-z])[\s.,-]+([a-z])[\s.,-]+([a-z])\b", re.I)  # "i n p", "P. H. O."


def spelled_letters(text: str) -> bool:
    """A run of 3+ single letters that are not all the same ("S S S" is a fine /s/)."""
    return any(len({c.lower() for c in m.groups()}) > 1 for m in LETTER_RUN.finditer(text))
TARGET_MS = {"continuant": (500, 900), "stop": (150, 450), "vowel": (300, 800)}
HIGH_FRICATIVES = {"s", "sh", "f", "th", "z", "zh"}
NASALS = {"m", "n", "ng"}


def flags(pid: str, kind: str, info: dict) -> tuple[list[str], list[str]]:
    """(hard failures, soft warnings) for one clip."""
    hard: list[str] = []
    soft: list[str] = []
    ms = info["duration_ms"]
    if not 120 <= ms <= 1200:
        hard.append(f"duration {ms} ms outside 120..1200")
    lo, hi = TARGET_MS[kind]
    if not lo <= ms <= hi:
        soft.append(f"duration {ms} ms outside {kind} target {lo}..{hi}")
    text = info["whisper"]
    if COMMAND_WORDS.search(text) or spelled_letters(text):
        hard.append(f"whisper heard command text: {text!r}")
    elif len(re.findall(r"[\w']+", text)) > MAX_WORDS:
        hard.append(f"whisper heard speech, not a sound: {text!r}")
    if pid in HIGH_FRICATIVES and pid not in {"f", "th"} and info["high_share"] < 0.3:
        soft.append(f"fricative with little energy above 4 kHz ({info['high_share']})")
    if pid in NASALS and (info["low_share"] < 0.5 or info["voiced"] < 0.3):
        soft.append(f"nasal not low/voiced (low {info['low_share']}, voiced {info['voiced']})")
    return hard, soft


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", help="write per-clip results here")
    args = parser.parse_args()
    manifest = json.loads((AUDIO / "manifest.json").read_text("utf8"))
    keys = sorted(k for k in manifest["clips"] if k.startswith("phoneme."))
    whisper, phones = Transcriber("base"), PhoneRecognizer()
    rows, failures = [], 0
    print("| clip | accent | ms | whisper | phones | hi>4k | lo<500 | voiced | F1/F2 | flags |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for key in keys:
        pid = key.removeprefix("phoneme.")
        for accent in ("us", "uk"):
            x = decode(str(AUDIO / manifest["clips"][key][accent]["file"]))
            kind = recipes.recipe(pid, accent).kind
            info = {**asdict(spectral(x)), "whisper": whisper.text(x), "phones": phones.phones(x)}
            info["f1f2"] = formants(x) if kind == "vowel" else None
            hard, soft = flags(pid, kind, info)
            failures += bool(hard)
            rows.append({"key": key, "accent": accent, "kind": kind, **info, "hard": hard, "soft": soft})
            f = "/".join(map(str, info["f1f2"])) if info["f1f2"] else ""
            note = "; ".join([*(f"FAIL {h}" for h in hard), *soft])
            print(f"| {pid} | {accent} | {info['duration_ms']} | {info['whisper']} | {info['phones']} | "
                  f"{info['high_share']} | {info['low_share']} | {info['voiced']} | {f} | {note} |", flush=True)
    if args.json:
        Path(args.json).write_text(json.dumps(rows, indent=2, ensure_ascii=False), "utf8")
    print(f"\n{len(rows)} clips checked, {failures} hard failures.")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
