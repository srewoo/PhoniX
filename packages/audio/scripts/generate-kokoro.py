# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "torch==2.8.0",
#   "kokoro==0.9.4",
#   "misaki[en]>=0.9.4",
#   "soundfile==0.13.1",
#   "huggingface-hub>=0.26,<1",
#   "openai-whisper==20250625",
#   "en-core-web-sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl",
# ]
# ///
"""Renders words, sentences, stories and instructions (US + UK) with Kokoro-82M, on this machine.

Kokoro's weights are Apache-2.0, so its clips may be shipped commercially (unlike clips made on the ElevenLabs
free plan). No key, no network after the first model download.

    uv run --python 3.11 packages/audio/scripts/generate-kokoro.py                    # only clips that do not exist yet
    uv run --python 3.11 packages/audio/scripts/generate-kokoro.py --replace-unlicensed   # also replace ElevenLabs free-plan clips
    uv run --python 3.11 packages/audio/scripts/generate-kokoro.py --keys word.wasp   # some clips again
    ... --shard 1/3      # one third of the work: run 1/3, 2/3 and 3/3 at the same time

"studio" clips are never touched, and phonemes are never rendered here. Words are cut out of
a carrier sentence (see kokoro_words.py). Every clip is checked with Whisper; what it does not recognise is tried again in
other ways, then listed in kokoro-review.json for a person to hear.
"""

from __future__ import annotations

import argparse
import difflib
import fcntl
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import TYPE_CHECKING

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE / "phonemes"))

import loudness  # noqa: E402
from kokoro_words import TAKES, cut_word, sounds  # noqa: E402

if TYPE_CHECKING:
    import numpy as np
    from kokoro_words import Take

REPO = HERE.parents[2]
AUDIO = HERE.parent / "public" / "audio"
MANIFEST = AUDIO / "clips.json"
REVIEW = HERE.parent / "kokoro-review.json"
SOURCE = "kokoro-draft"
VOICES = {"us": "af_heart", "uk": "bf_emma"}
SPEEDS = (0.9, 0.75)
SPEECH_MATCH = 0.85
# Word parts said as their own little word; the G2P would spell some of them out.
MORPHEMES = {
    "ness": {"us": "nˈɛs", "uk": "nˈɛs"}, "ment": {"us": "mˈɛnt", "uk": "mˈɛnt"}, "chur": {"us": "ʧˈɜɹ", "uk": "ʧˈɜː"},
    "shun": {"us": "ʃˈʌn", "uk": "ʃˈʌn"}, "us": {"us": "ˈʌs", "uk": "ˈʌs"}, "able": {"us": "ˈAbᵊl", "uk": "ˈAbᵊl"},
    "er": {"us": "ˈɜɹ", "uk": "ˈɜː"}, "mis": {"us": "mˈɪs", "uk": "mˈɪs"}, "sub": {"us": "sˈʌb", "uk": "sˈʌb"},
}
DIGITS = {"1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "8": "eight", "9": "nine", "10": "ten"}


def jobs() -> list[dict]:
    out = subprocess.run(["npx", "tsx", str(HERE / "list-kokoro-jobs.ts")], cwd=REPO, check=True, capture_output=True, text=True)
    return [json.loads(line) for line in out.stdout.splitlines() if line.strip()]


def wanted(job: dict, entry: dict | None, args: argparse.Namespace) -> bool:
    if entry and entry["status"] == "studio":
        return False
    if args.keys:
        return job["key"] in args.keys.split(",")
    if entry is None:
        return True
    if args.redo_words:
        return entry.get("source") == SOURCE and is_word(job)
    return args.replace_unlicensed and entry.get("source", "").startswith("elevenlabs")


class Speaker:
    def __init__(self) -> None:
        from kokoro_synth import KokoroSynth
        from misaki import en, espeak

        self.synth = KokoroSynth()
        self.g2p = {a: en.G2P(trf=False, british=a == "uk", fallback=espeak.EspeakFallback(british=a == "uk")) for a in VOICES}

    def phonemes(self, job: dict, accent: str) -> str:
        if "ipa" in job:
            return job["ipa"][accent] + "."
        if job["key"].startswith("morpheme.") and job["text"] in MORPHEMES:
            return MORPHEMES[job["text"]][accent] + "."
        text = job["text"] if job["text"][-1] in ".!?" else job["text"] + "."
        return self.g2p[accent](text)[0]

    def word(self, job: dict, accent: str, take: Take, out: Path) -> None:
        save_clip(cut_word(self.synth, VOICES[accent], self.phonemes(job, accent).rstrip(". "), take, accent), out)

    def speech(self, job: dict, accent: str, speed: float, out: Path) -> None:
        import numpy as np

        text = self.phonemes(job, accent)
        parts = [text] if len(text) < 400 else re.split(r"(?<=[.!?]) ", text)
        save_clip(np.concatenate([self.synth.synth(VOICES[accent], p, speed).audio for p in parts]), out)

    def sounds_like(self, heard: str, job: dict, accent: str) -> bool:
        """The same sounds, however Whisper spelled them ("sun" for "son", any spelling of a made-up word)."""
        said = re.sub(r"[^a-z ']", "", heard.lower()).strip()
        return bool(said) and sounds(self.g2p[accent](said + ".")[0]) == sounds(self.phonemes(job, accent))


def save_clip(audio: np.ndarray, out: Path) -> None:
    import soundfile

    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        soundfile.write(wav, audio, 24_000)
        part = out.with_suffix(".tmp.m4a")
        trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse," * 2
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-af", trim.rstrip(","), "-ac", "1", "-ar", "22050",
                        "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(part)], check=True)
        part.replace(out)


class Checker:
    def __init__(self) -> None:
        import whisper

        self.model = whisper.load_model("small")

    def matches(self, path: Path, text: str) -> tuple[bool, str]:
        heard = self.model.transcribe(str(path), language="en", fp16=False, temperature=0)["text"].strip()
        a, b = ([DIGITS.get(w, w) for w in re.sub(r"[^a-z0-9 ]", "", t.lower()).split()] for t in (heard, text))
        close = len(b) > 1 and a[:1] == b[:1] and a[-1:] == b[-1:] and difflib.SequenceMatcher(None, a, b).ratio() >= SPEECH_MATCH
        return "".join(a) == "".join(b) or close, heard


def is_word(job: dict) -> bool:
    return "ipa" in job or job["key"].startswith("morpheme.") or len(job["text"].split()) == 1


def make(speaker: Speaker, checker: Checker, job: dict, accent: str, out: Path) -> tuple[bool, str]:
    """Renders one clip, taking the first try that sounds right; otherwise the first try, for a person to hear."""
    word = is_word(job)
    first = ""
    tries = TAKES if word else SPEEDS
    for take in tries:
        speaker.word(job, accent, take, out) if word else speaker.speech(job, accent, take, out)
        ok, heard = checker.matches(out, job["text"])
        if ok or (word and speaker.sounds_like(heard, job, accent)):
            return True, heard
        first = first or heard
    speaker.word(job, accent, tries[0], out) if word else speaker.speech(job, accent, tries[0], out)
    return False, first


def write(path: Path, data: object) -> None:
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", "utf8")
    tmp.replace(path)


def save(done: dict, records: dict, review: dict) -> None:
    """Merges this run's clips into the files on disk under a lock, so shards running side by side never lose each other's work."""
    with open(Path(tempfile.gettempdir()) / "phonix-kokoro.lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        manifest = json.loads(MANIFEST.read_text("utf8"))
        for (key, accent), entry in done.items():
            manifest["clips"].setdefault(key, {})[accent] = entry
        write(MANIFEST, manifest)
        loudness.save_records(records)
        old = json.loads(REVIEW.read_text("utf8")) if REVIEW.exists() else []
        merged = {(r["key"], r["accent"]): r for r in old if (r["key"], r["accent"]) not in done} | review
        write(REVIEW, [merged[k] for k in sorted(merged)])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--replace-unlicensed", action="store_true")
    parser.add_argument("--keys")
    parser.add_argument("--redo-words", action="store_true", help="render every Kokoro word, word part and made-up word again")
    parser.add_argument("--shard", default="1/1", help="which part of the work to do, e.g. 2/3")
    args = parser.parse_args()
    manifest = json.loads(MANIFEST.read_text("utf8"))
    todo = [(j, a) for j in jobs() for a in VOICES if wanted(j, manifest["clips"].get(j["key"], {}).get(a), args)]
    index, count = map(int, args.shard.split("/"))
    todo = todo[index - 1::count]
    print(f"{len(todo)} clips to render", flush=True)
    done: dict = {}
    review: dict = {}
    records: dict = {}
    speaker, checker = Speaker(), Checker()
    try:
        for n, (job, accent) in enumerate(todo, 1):
            file = f"{accent}/{job['key']}.m4a"
            ok, heard = make(speaker, checker, job, accent, AUDIO / file)
            if not ok:
                review[(job["key"], accent)] = {"key": job["key"], "accent": accent, "text": job["text"], "heard": heard}
            records[file] = loudness.normalize(AUDIO / file)
            done[(job["key"], accent)] = {"file": file, "status": "draft", "source": SOURCE}
            if n % 50 == 0:
                print(f"  {n}/{len(todo)}", flush=True)
                save(done, records, review)
    finally:
        save(done, records, review)
    print(f"done; {len(review)} clips need a listen (see {REVIEW.name})")


if __name__ == "__main__":
    main()
