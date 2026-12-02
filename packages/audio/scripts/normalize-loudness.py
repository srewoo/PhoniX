#!/usr/bin/env python3
"""Normalizes every speech clip to one loudness (see loudness.py), in both accents.

    python3 packages/audio/scripts/normalize-loudness.py            # all clips
    python3 packages/audio/scripts/normalize-loudness.py --measure  # measure only, no audio changes
    python3 packages/audio/scripts/normalize-loudness.py --force    # re-measure every clip, never re-encode a normalized one
    python3 packages/audio/scripts/normalize-loudness.py --files us/word.cat.m4a uk/word.cat.m4a

Clips whose manifest status is "studio" are never touched (they are measured and recorded only).
Writes packages/audio/loudness.json (measured LUFS, true peak, size per clip) and refreshes the
manifest durationMs where the manifest already records one. Needs ffmpeg; no Python packages.
"""

from __future__ import annotations

import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Dict, List

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import loudness  # noqa: E402

AUDIO = loudness.PKG / "public" / "audio"
MANIFEST = AUDIO / "manifest.json"
WORKERS = 6


def load(path: Path, default: dict) -> dict:
    return json.loads(path.read_text("utf8")) if path.exists() else default


def studio_files(manifest: dict) -> set:
    return {e["file"] for clip in manifest["clips"].values() for e in clip.values() if e["status"] == "studio"}


def all_files(manifest: dict) -> List[str]:
    return sorted(e["file"] for clip in manifest["clips"].values() for e in clip.values())


def process(rel: str, studio: set, measure_only: bool, force: bool, done: dict) -> Dict[str, object]:
    """A clip with a loudness.json record that still matches its file was already normalized: it is never
    gained, limited or re-encoded again (that would squash it a little more each run, and add an AAC
    generation). --force only re-measures it. Anything else is a fresh file and is normalized."""
    path = AUDIO / rel
    prior = done.get(rel)
    current = bool(prior) and prior["bytes"] == path.stat().st_size and (
        "sha256" not in prior or prior["sha256"] == loudness.sha256(path))
    if current and not force and not measure_only:
        return prior
    if current or measure_only or rel in studio:
        lufs, tp = loudness.measure(path)
        keep = {k: prior[k] for k in ("gainDb", "capped") if prior and k in prior}
        return {**loudness.record(path, lufs, tp), **keep}
    return loudness.normalize(path)


def write_json(path: Path, data: dict) -> None:
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", "utf8")
    tmp.replace(path)


def refresh_durations(manifest: dict, records: Dict[str, dict]) -> int:
    """Keeps manifest durationMs honest after re-encoding. Only entries that already carry one."""
    changed = 0
    for clip in manifest["clips"].values():
        for entry in clip.values():
            rec = records.get(entry["file"])
            if rec and "durationMs" in entry and entry["durationMs"] != rec["ms"]:
                entry["durationMs"], changed = rec["ms"], changed + 1
    return changed


def run(files: List[str], measure_only: bool, force: bool) -> None:
    manifest = load(MANIFEST, {})
    whole_set = files == all_files(manifest)
    studio = studio_files(manifest)
    done = loudness.load_records()
    with ThreadPoolExecutor(WORKERS) as pool:
        results = list(pool.map(lambda f: process(f, studio, measure_only, force, done), files))
    loudness.save_records(dict(zip(files, results)), set(files) if whole_set else None)
    if not measure_only and refresh_durations(manifest, dict(zip(files, results))):
        write_json(MANIFEST, manifest)
    print(f"{len(files)} clips {'measured' if measure_only else 'normalized'} "
          f"(target {loudness.TARGET_LUFS} LUFS, {len(studio)} studio clips untouched); wrote loudness.json")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--measure", action="store_true", help="measure and record only")
    parser.add_argument("--force", action="store_true", help="re-measure clips already in loudness.json (never re-encodes them)")
    parser.add_argument("--files", nargs="+", metavar="REL", help="clip paths relative to public/audio")
    args = parser.parse_args()
    run(args.files or all_files(load(MANIFEST, {})), args.measure, args.force)


if __name__ == "__main__":
    main()
