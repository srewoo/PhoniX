# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "openai-whisper==20250625",
# ]
# ///
"""Renders word clips (US + UK) with ElevenLabs, in curriculum order, until a character
budget runs out. Each word is rendered in both accents or not at all.

    ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-elevenlabs.py
    ... --max-world 3        # only words first taught in worlds 1-3
    ... --reserve 300        # characters to leave unspent (default 200)
    ... --dry-run            # print what would be rendered and the cost

The key is read from the environment and never written anywhere. Never overwrites a
"studio" clip or a clip already made by ElevenLabs. Every clip is checked with Whisper:
a real word Whisper does not recognise is re-rendered once with another seed; if it is
still not recognised it is kept and listed in elevenlabs-review.json for a person to hear.
Made-up (nonsense) words are never retried, since Whisper cannot judge them.
"""

from __future__ import annotations

import argparse
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import loudness  # noqa: E402

REPO = HERE.parents[2]
AUDIO = HERE.parent / "public" / "audio"
MANIFEST = AUDIO / "manifest.json"
REVIEW = HERE.parent / "elevenlabs-review.json"
SOURCE = "elevenlabs-draft"
API = "https://api.elevenlabs.io/v1"
MODEL = "eleven_multilingual_v2"
VOICES = {"us": "XrExE9yKIg1WjnnlVkGX", "uk": "Xb7hH8MSUJpSbSDYk0k2"}  # Matilda (US), Alice (UK)
SETTINGS = {"stability": 0.6, "similarity_boost": 0.8, "style": 0.0, "use_speaker_boost": True, "speed": 0.9}
SEEDS = (7, 23)
# Context the model hears but does not speak: it steadies the vowel of short words (tested: pan, hat, nut, bun
# were mis-voiced without it and correct with it).
PREVIOUS_TEXT = "Listen to this word, then say it with me:"
SPEECH_MATCH = 0.85  # share of words Whisper must get right in a sentence (it drops or merges a few)
NUMBERS = {"1": "one", "2": "two", "4": "four", "6": "six", "8": "eight", "10": "ten"}


def api_key() -> str:
    key = os.environ.get("ELEVENLABS_API_KEY", "")
    if not key.startswith("sk_"):
        raise SystemExit("Set ELEVENLABS_API_KEY to an ElevenLabs API key (it starts with sk_).")
    return key


def remaining_chars(key: str) -> int:
    req = urllib.request.Request(f"{API}/user/subscription", headers={"xi-api-key": key})
    with urllib.request.urlopen(req, timeout=30) as res:
        sub = json.load(res)
    return int(sub["character_limit"]) - int(sub["character_count"])


def tts(key: str, voice: str, text: str, seed: int, previous: str | None) -> bytes:
    payload = {"text": text, "model_id": MODEL, "seed": seed, "voice_settings": SETTINGS}
    if previous:
        payload["previous_text"] = previous
    body = json.dumps(payload).encode()
    req = urllib.request.Request(
        f"{API}/text-to-speech/{voice}?output_format=mp3_44100_128",
        data=body, headers={"xi-api-key": key, "Content-Type": "application/json"},
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return res.read()
        except urllib.error.HTTPError as err:  # surface the API's reason, never the key
            if err.code in (429, 500, 502, 503, 504) and attempt < 3:
                time.sleep(5 * 2 ** attempt)
                continue
            raise SystemExit(f"ElevenLabs refused '{text}': {err.code} {err.read()[:300]!r}") from err
        except (urllib.error.URLError, TimeoutError) as err:  # network blip: back off and retry
            if attempt == 3:
                raise
            print(f"  network error on '{text}' ({err}); retrying", flush=True)
            time.sleep(5 * 2 ** attempt)
    raise AssertionError("unreachable")


def to_m4a(mp3: bytes, out: Path) -> None:
    """Same format as every other clip: AAC in m4a, mono 22.05 kHz 64 kbps."""
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "in.mp3"
        src.write_bytes(mp3)
        part = out.with_suffix(".tmp.m4a")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-ac", "1", "-ar", "22050",
                        "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(part)], check=True)
        part.replace(out)


def word_jobs(manifest: dict) -> list[dict]:
    """Curriculum words, then any other word clip in the manifest (e.g. options of spoken rounds that are
    not unit words), so every word the app can play gets the same voice."""
    out = subprocess.run(["npx", "tsx", str(HERE / "list-word-jobs.ts")], cwd=REPO,
                         check=True, capture_output=True, text=True).stdout
    jobs = [json.loads(line) for line in out.splitlines() if line.strip()]
    known = {j["key"] for j in jobs}
    extra = sorted(k for k in manifest["clips"] if k.startswith("word.") and k not in known)
    return jobs + [{"key": k, "text": k.removeprefix("word."), "world": 99, "nonsense": False} for k in extra]


def speech_jobs() -> list[dict]:
    """Instructions, praise, word parts, sentences and story pages, most-heard first."""
    out = subprocess.run(["npx", "tsx", str(HERE / "list-speech-jobs.ts")], cwd=REPO,
                         check=True, capture_output=True, text=True).stdout
    jobs = [json.loads(line) for line in out.splitlines() if line.strip()]
    for j in jobs:  # word parts ("un", "ing") cannot be judged by Whisper, like made-up words
        j.update(speech=True, nonsense=j["kind"] == "morpheme", world=0)
    return jobs


def clean(s: str) -> str:
    s = re.sub(r"[^a-z0-9' ]", "", s.lower()).strip()
    return NUMBERS.get(s, s)  # Whisper writes "ten" as "10"


class Checker:
    def __init__(self) -> None:
        import whisper
        self.model = whisper.load_model("small")

    def heard(self, path: Path) -> str:
        return self.model.transcribe(str(path), language="en", fp16=False, temperature=0)["text"].strip()

    def matches(self, path: Path, text: str, speech: bool = False) -> tuple[bool, str]:
        heard = self.heard(path)
        if not speech:
            return clean(heard) == clean(text), heard
        a, b = [[NUMBERS.get(w, w) for w in clean(t).split()] for t in (heard, text)]
        return difflib.SequenceMatcher(None, a, b).ratio() >= SPEECH_MATCH, heard


def needs_render(manifest: dict, key: str) -> bool:
    entry = manifest["clips"].get(key, {})
    return not all(entry.get(a, {}).get("status") == "studio" or entry.get(a, {}).get("source") == SOURCE
                   for a in VOICES)


def job_text(job: dict) -> str:
    # a word gets a full stop for a natural falling, finished ending; sentences keep their own punctuation
    return job["text"] if job.get("speech") else f"{job['text']}."


def job_accents(job: dict) -> list[str]:
    return job.get("accents") or list(VOICES)


def worst_cost(job: dict) -> int:
    tries = 1 if job["nonsense"] else len(job.get("seeds", SEEDS))
    return len(job_text(job)) * len(job_accents(job)) * tries


def render_word(key_: str, job: dict, checker: Checker, review: list) -> int:
    """Renders one clip in each of its accents; returns characters spent."""
    text = job_text(job)
    previous = None if job.get("speech") else PREVIOUS_TEXT
    spent = 0
    for accent in job_accents(job):
        voice = VOICES[accent]
        out = AUDIO / accent / f"{job['key']}.m4a"
        seeds = job.get("seeds", SEEDS)
        tries = seeds if not job["nonsense"] else seeds[:1]
        first_heard = None
        for i, seed in enumerate(tries):
            mp3 = tts(key_, voice, text, seed, previous)
            spent += len(text)
            target = out if i == 0 else out.with_name(out.stem + ".retry.m4a")
            to_m4a(mp3, target)
            if job["nonsense"]:
                break
            ok, heard = checker.matches(target, job["text"], bool(job.get("speech")))
            if ok:
                if i > 0:
                    target.replace(out)
                break
            first_heard = first_heard or heard
            if i > 0:
                target.unlink()
        else:
            review.append({"key": job["key"], "accent": accent, "text": job["text"], "heard": first_heard})
    return spent


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--max-world", type=int, default=99)
    parser.add_argument("--reserve", type=int, default=200)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--redo-review", action="store_true",
                        help="re-render only the words listed in elevenlabs-review.json")
    parser.add_argument("--speech", action="store_true",
                        help="render instructions, praise, word parts, sentences and stories instead of words")
    parser.add_argument("--keys", help="re-render these clips with new seeds, e.g. uk:soggy,us:story.w1.p7")
    args = parser.parse_args()
    key_ = api_key()
    manifest = json.loads(MANIFEST.read_text("utf8"))
    if args.keys:
        wanted: dict[str, list[str]] = {}
        for item in args.keys.split(","):
            accent, _, word = item.strip().partition(":")
            if accent not in VOICES or not word:
                raise SystemExit(f"--keys entries look like uk:soggy, got {item!r}")
            wanted.setdefault(word if "." in word else f"word.{word}", []).append(accent)
        by_key = {j["key"]: j for j in [*word_jobs(manifest), *speech_jobs()]}
        missing = sorted(set(wanted) - set(by_key))
        if missing:
            raise SystemExit(f"Unknown clips: {missing}")
        jobs = [{**by_key[k], "accents": a, "seeds": (41, 59, 83)} for k, a in wanted.items()]
    elif args.speech:
        jobs = [j for j in speech_jobs() if needs_render(manifest, j["key"])]
    elif args.redo_review:
        flagged = {r["key"] for r in json.loads(REVIEW.read_text("utf8"))} if REVIEW.exists() else set()
        jobs = [j for j in word_jobs(manifest) if j["key"] in flagged]
    else:
        jobs = [j for j in word_jobs(manifest) if j["world"] <= args.max_world and needs_render(manifest, j["key"])]
    budget = remaining_chars(key_) - args.reserve
    # worst case per word: both accents, plus one retry each for a real word
    print(f"{len(jobs)} clips to render, {budget} characters available after the reserve")
    if args.dry_run:
        print(f"first-try cost of all: {sum(len(job_text(j)) * len(job_accents(j)) for j in jobs)} characters")
        return
    checker = Checker()
    review: list = []
    records: dict = {}
    rendered: set = set()
    done = 0
    try:
        for job in jobs:
            if worst_cost(job) > budget:
                print(f"Budget reached before '{job['text']}' (world {job['world']}); stopping.")
                break
            budget -= render_word(key_, job, checker, review)
            for accent in job_accents(job):
                file = f"{accent}/{job['key']}.m4a"
                records[file] = loudness.normalize(AUDIO / file)
                manifest["clips"].setdefault(job["key"], {})[accent] = {"file": file, "status": "draft", "source": SOURCE}
            rendered.add(job["key"])
            done += 1
            if done % 25 == 0:
                print(f"  {done} clips done (world {job['world']}), {budget} characters left", flush=True)
    finally:
        tmp = MANIFEST.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf8")
        tmp.replace(MANIFEST)
        loudness.save_records(records)
        old = json.loads(REVIEW.read_text("utf8")) if REVIEW.exists() else []
        redone = {(k, a) for j in jobs if j["key"] in rendered for k, a in [(j["key"], x) for x in job_accents(j)]}
        REVIEW.write_text(json.dumps([r for r in old if (r["key"], r["accent"]) not in redone] + review,
                                     indent=2) + "\n", "utf8")
    print(f"{done} clips rendered; {len(review)} clips need a listen (see {REVIEW.name}).")


if __name__ == "__main__":
    main()
