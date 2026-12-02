# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "kokoro==0.9.4",
#   "soundfile==0.13.1",
#   "openai-whisper==20250625",
# ]
# ///
"""Teaching sounds (the 47 phonemes, US + UK) in the same voices as the words, chosen by ear:

- "say": held sounds and long vowels are spoken by ElevenLabs from a spelling ("Sssss.", "Eye.").
- "say" also covers most stops and glides, spelled with a light vowel ("Tuh.", "Wuh.").
- "cut": the remaining short sounds (k, b, ch, dh, ng, ks and the short vowels) are cut out of the approved ElevenLabs word clip,
  located with a wav2vec2 phone recogniser; stops keep a short vowel tail so they are audible ("t" from "tap").

    ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-phonemes-elevenlabs.py
    ... --only s,t,ae      # some phonemes
    ... --out DIR          # write clips to DIR for listening instead of the app (manifest untouched)
    ... --from DIR         # install clips already written by --out (the exact ones listened to; no API calls)

Never overwrites a "studio" clip. The key is read from the environment and never written anywhere.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE / "phonemes"))

import dsp  # noqa: E402
import loudness  # noqa: E402

AUDIO = HERE.parent / "public" / "audio"
MANIFEST = AUDIO / "manifest.json"
SR = 24_000
MIN_VOWEL_S = 0.12
MIN_MS = 150
MAX_MS = 1100  # the app's phoneme duration guard is 1200 ms
VOICES = {"us": "XrExE9yKIg1WjnnlVkGX", "uk": "Xb7hH8MSUJpSbSDYk0k2"}  # Matilda, Alice: same as the words
SETTINGS = {"stability": 0.7, "similarity_boost": 0.8, "style": 0.0, "use_speaker_boost": True, "speed": 0.85}
PREVIOUS = "Say just the sound, not the letter name:"


@dataclass(frozen=True)
class Say:
    us: str
    uk: str | None = None  # None: same as us


@dataclass(frozen=True)
class Cut:
    word: str  # an approved word clip
    first: int  # index of the first phone kept (recogniser order)
    last: int  # index of the last phone kept
    tail_ms: int = 0  # keep this much of the next phone (stops need a vowel tail to be heard)
    hold_ms: int = 0  # stretch to this length (vowels, voiced continuants); 0 keeps the cut as is


RECIPES: dict[str, Say | Cut] = {
    # held sounds, spoken from a spelling
    "s": Say("Sssss."), "z": Say("Zzzzz."), "f": Say("Fffff."), "v": Say("Vvvvv."), "sh": Say("Shhhhh."),
    "th": Say("Thhhhh."), "zh": Say("Zhhhhh."), "h": Say("Hhhh."), "m": Say("Mmmmm."), "n": Say("Nnnnn."),
    "l": Say("Lllll."), "r": Say("Rrrrr."),
    # long vowels and diphthongs: whole syllables a voice says naturally
    "ay": Say("Ay."), "ee": Say("Eee."), "igh": Say("Eye."), "oa": Say("Oh."), "oo": Say("Ooo."),
    "yoo": Say("You."), "ar": Say("Ar.", "Ah."), "or": Say("Or.", "Aw."), "er": Say("Er."), "ow": Say("Ow."),
    "oi": Say("Oy."), "air": Say("Air."), "ear": Say("Ear."), "aw": Say("Aw."),
    # stops and glides spoken with a light vowel: "T." or "Tt." gets the letter name ("tee"), "Tuh." does not
    "t": Say("Tuh."), "p": Say("Puh."), "d": Say("Duh."), "g": Say("Guh."), "j": Say("Juh."), "w": Say("Wuh."),
    "y": Say("Yuh."), "kw": Say("Kwuh."),
    # short sounds cut from words: spoken versions said the letter name or the wrong vowel in at least one accent
    "k": Cut("kite", 0, 0, 60), "b": Cut("bat", 0, 0, 60), "ch": Cut("chip", 0, 0, 50),
    "dh": Cut("this", 0, 0, 0, 450), "ng": Cut("ring", 2, 2, 0, 450), "ks": Cut("box", 2, 3),
    "ae": Cut("apple", 0, 0, 0, 420), "ih": Cut("insect", 0, 0, 0, 380), "eh": Cut("egg", 0, 0, 0, 380),
    "o": Cut("octopus", 0, 0, 0, 420), "uh": Cut("umbrella", 0, 0, 0, 380), "schwa": Cut("about", 0, 0, 0, 300),
    "oo-s": Cut("book", 1, 1, 0, 380),
}


def tts(key: str, accent: str, text: str, seed: int = 7) -> np.ndarray:
    body = json.dumps({"text": text, "previous_text": PREVIOUS, "model_id": "eleven_multilingual_v2",
                       "seed": seed, "voice_settings": SETTINGS}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[accent]}?output_format=mp3_44100_128",
                                 data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as res, tempfile.NamedTemporaryFile(suffix=".mp3") as tmp:
        tmp.write(res.read())
        tmp.flush()
        return decode(tmp.name, SR)


def decode(path: str, sr: int) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()


class Aligner:
    """Phone spans (seconds) from wav2vec2 CTC frames (20 ms)."""

    def __init__(self) -> None:
        from analysis import PhoneRecognizer
        import torch
        self.r, self.torch = PhoneRecognizer(), torch

    def spans(self, x16: np.ndarray) -> list[tuple[str, float, float]]:
        pad = np.zeros(3200, np.float32)
        inp = self.r.processor(np.concatenate([pad, x16, pad]), sampling_rate=16_000, return_tensors="pt")
        with self.torch.no_grad():
            ids = self.r.model(inp.input_values).logits[0].argmax(-1).tolist()
        tok, blank, out, prev = self.r.processor.tokenizer, self.r.processor.tokenizer.pad_token_id, [], None
        for i, t in enumerate(ids):
            if t != blank and t != prev:
                out.append([tok.convert_ids_to_tokens(t), i, i])
            elif t != blank:
                out[-1][2] = i
            prev = t
        return [(p, s * 0.02 - 0.2, e * 0.02 - 0.18) for p, s, e in out]


def trim(x: np.ndarray, floor_db: float = -40) -> np.ndarray:
    f = 240
    e = np.array([20 * np.log10(np.sqrt(np.mean(x[i:i + f] ** 2)) + 1e-9) for i in range(0, max(len(x) - f, 1), f)])
    on = np.where(e > e.max() + floor_db)[0]
    return x[on[0] * f:(on[-1] + 1) * f] if len(on) else x


def cut(aligner: Aligner, accent: str, r: Cut) -> np.ndarray:
    path = str(AUDIO / accent / f"word.{r.word}.m4a")
    x, x16 = trim(decode(path, SR)), trim(decode(path, 16_000))
    sp = aligner.spans(x16)
    if len(sp) <= r.last:
        raise RuntimeError(f"{accent} {r.word}: recogniser found {[p for p, _, _ in sp]}")
    # CTC marks where each phone starts (its first 20 ms frame), so a phone runs to the next phone's mark
    start = 0.0 if r.first == 0 else max(0.0, sp[r.first][1] - 0.02)
    end = sp[r.last + 1][1] if r.last + 1 < len(sp) else len(x) / SR
    if r.hold_ms:
        end = max(end, start + MIN_VOWEL_S)  # a vowel cut needs a steady middle to stretch
    seg = x[int(start * SR):int((end + r.tail_ms / 1000) * SR)]
    if r.hold_ms:  # stretch the steady middle, not the transitions
        edge = min(int(0.02 * SR), len(seg) // 5)
        seg = dsp.stretch(seg[edge:len(seg) - edge], r.hold_ms)
    return seg


def finish(x: np.ndarray) -> np.ndarray:
    x = dsp.fade(trim(x)[: int(MAX_MS / 1000 * SR)].astype(np.float32), 6, 40)
    short = int(MIN_MS / 1000 * SR) - len(x)  # a bare stop can be ~90 ms: pad with silence, never stretch it
    return np.concatenate([x, np.zeros(short, np.float32)]) if short > 0 else x


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--from", dest="src", type=Path)
    args = parser.parse_args()
    key = os.environ.get("ELEVENLABS_API_KEY", "")
    ids = args.only.split(",") if args.only else list(RECIPES)
    if not args.src and not key.startswith("sk_") and any(isinstance(RECIPES[i], Say) for i in ids):
        raise SystemExit("Set ELEVENLABS_API_KEY (starts with sk_).")
    aligner = None if args.src else Aligner()
    made: dict[str, dict] = {}
    for accent in VOICES:
        for pid in ids:
            r = RECIPES[pid]
            entry = json.loads(MANIFEST.read_text("utf8"))["clips"].get(f"phoneme.{pid}", {}).get(accent, {})
            if entry.get("status") == "studio" and not args.out:
                continue
            file = f"{accent}/phoneme.{pid}.m4a"
            out = (args.out / file) if args.out else (AUDIO / file)
            if args.src:
                shutil.copyfile(args.src / file, out)
            else:
                x = finish(tts(key, accent, r.uk or r.us if accent == "uk" else r.us) if isinstance(r, Say) else cut(aligner, accent, r))
                dsp.encode_m4a(x, out)
            rec = loudness.normalize(out) if not args.out else {}
            made[file] = {"source": "elevenlabs-draft" if isinstance(r, Say) else "elevenlabs-cut",
                          "ms": dsp.probe_ms(out), "rec": rec}
            print(f"  {file:<26} {made[file]['source']:<17} {made[file]['ms']:>5} ms", flush=True)
    if args.out:
        return
    manifest = json.loads(MANIFEST.read_text("utf8"))  # re-read: other tools may have added keys meanwhile
    for file, m in made.items():
        accent, name = file.split("/")
        manifest["clips"][name.removesuffix(".m4a")][accent] = {"file": file, "status": "draft",
                                                               "source": m["source"], "durationMs": m["ms"]}
    tmp = MANIFEST.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf8")
    tmp.replace(MANIFEST)
    loudness.save_records({f: m["rec"] for f, m in made.items()})
    print(f"{len(made)} phoneme clips written.")


if __name__ == "__main__":
    main()
