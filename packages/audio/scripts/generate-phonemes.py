# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = [
#   "kokoro==0.9.4",
#   "soundfile==0.13.1",
#   "huggingface-hub>=0.26,<1",
# ]
# ///
"""Renders the 47 teaching phonemes (US + UK) with Kokoro-82M, fully offline after
the first model download. Never overwrites a "studio" clip or an ElevenLabs clip.

    uv run --python 3.11 packages/audio/scripts/generate-phonemes.py            # all draft phonemes
    uv run --python 3.11 packages/audio/scripts/generate-phonemes.py --only s,t # some phonemes
    uv run --python 3.11 packages/audio/scripts/generate-phonemes.py --measure  # only refresh durationMs

Model weights download once into the Hugging Face cache (~/.cache/huggingface), never the repo.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "phonemes"))

import dsp  # noqa: E402
import loudness  # noqa: E402
import recipes  # noqa: E402

AUDIO = HERE.parent / "public" / "audio"
MANIFEST = AUDIO / "manifest.json"
SOURCE = "kokoro-draft"
VOICES = {"us": "af_heart", "uk": "bf_emma"}
REFERENCE_WORDS = 60  # word clips sampled per accent to set the phoneme loudness


def load_manifest() -> dict:
    return json.loads(MANIFEST.read_text("utf8"))


def write_manifest(manifest: dict) -> None:
    """Atomic, and formatted like JSON.stringify(manifest, null, 2) in generate-audio.ts."""
    tmp = MANIFEST.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", "utf8")
    tmp.replace(MANIFEST)


def phoneme_keys(manifest: dict, only: set[str] | None) -> list[str]:
    keys = sorted(k for k in manifest["clips"] if k.startswith("phoneme."))
    missing = [k for k in keys if k.removeprefix("phoneme.") not in recipes.phoneme_ids()]
    if missing:
        raise SystemExit(f"No Kokoro recipe for {missing}; add them to scripts/phonemes/recipes.py")
    if only:
        unknown = only - {k.removeprefix("phoneme.") for k in keys}
        if unknown:
            raise SystemExit(f"Unknown phoneme ids: {sorted(unknown)}")
        keys = [k for k in keys if k.removeprefix("phoneme.") in only]
    return keys


def reference_level(accent: str) -> float:
    words = sorted((AUDIO / accent).glob("word.*.m4a"))[:REFERENCE_WORDS]
    if not words:
        raise SystemExit(f"No word clips in {AUDIO / accent} to match loudness against")
    return dsp.reference_level_db(words)


def render_all(manifest: dict, keys: list[str]) -> None:
    from kokoro_synth import KokoroSynth

    synth = KokoroSynth()
    records: dict = {}
    for accent, voice in VOICES.items():
        level = reference_level(accent)
        print(f"{accent}: voice {voice}, target active level {level:.1f} dBFS")
        for key in keys:
            entry = manifest["clips"][key].get(accent)
            if entry and entry["status"] == "studio":
                print(f"  skip {key} ({accent}): studio recording")
                continue
            if entry and entry.get("source", "").startswith("elevenlabs"):
                print(f"  skip {key} ({accent}): ElevenLabs clip (see generate-phonemes-elevenlabs.py)")
                continue
            recipe = recipes.recipe(key.removeprefix("phoneme."), accent)
            clip = dsp.render_clip(synth, voice, recipe, level)
            file = f"{accent}/{key}.m4a"
            dsp.encode_m4a(clip, AUDIO / file)
            records[file] = loudness.normalize(AUDIO / file)  # same target as every other clip
            ms = dsp.probe_ms(AUDIO / file)
            manifest["clips"][key][accent] = {"file": file, "status": "draft", "source": SOURCE, "durationMs": ms}
            print(f"  {key:<16} {recipe.carrier:<8} {ms:>5} ms {records[file]['lufs']:>6} LUFS")
    loudness.save_records(records)


def measure_all(manifest: dict, keys: list[str]) -> None:
    """Refreshes durationMs, e.g. after dropping in a studio recording."""
    for key in keys:
        for accent, entry in manifest["clips"][key].items():
            entry["durationMs"] = dsp.probe_ms(AUDIO / entry["file"])
            print(f"  {key:<16} {accent} {entry['durationMs']:>5} ms ({entry['status']})")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", help="comma-separated phoneme ids, e.g. s,t,ae")
    parser.add_argument("--measure", action="store_true", help="only refresh durationMs in the manifest")
    args = parser.parse_args()
    manifest = load_manifest()
    keys = phoneme_keys(manifest, set(args.only.split(",")) if args.only else None)
    try:
        (measure_all if args.measure else render_all)(manifest, keys)
    finally:
        write_manifest(manifest)  # keep finished clips even if a later render fails
    print(f"{len(keys)} phoneme keys processed; manifest written.")


if __name__ == "__main__":
    main()
