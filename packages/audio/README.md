# @phonix/audio

The audio manifest (`public/audio/clips.json`), the clips it points to, and the scripts that make them.

| Clips | Made by | Status |
|---|---|---|
| words, word parts, sentences, stories, instructions, praise | `scripts/generate-elevenlabs.py` (ElevenLabs: Matilda US, Alice UK) | `draft`, `source: "elevenlabs-draft"` |
| words, sentences and stories of the units added in December 2026 | `scripts/generate-kokoro.py` (Kokoro-82M: af_heart US, bf_emma UK) | `draft`, `source: "kokoro-draft"` |
| fallback for new content without an ElevenLabs key | `scripts/generate-audio.ts` (macOS `say`, robotic) | `draft` |
| the 47 phonemes, US and UK | `scripts/generate-phonemes-elevenlabs.py` (same voices) | `draft`, `source: "elevenlabs-draft"` or `"elevenlabs-cut"` |

`generate-audio.ts` never renders phonemes: `say` reads phoneme markup aloud as words, which is how the first
phoneme clips ended up as 3-second recordings of "input phon...". It skips phoneme jobs and `sayInput` throws if
one reaches it.

## Clips from Kokoro

Kokoro-82M runs on this machine, needs no key, and is Apache-2.0, so its clips may be used commercially. Needs uv and ffmpeg.

```bash
uv run --python 3.11 packages/audio/scripts/generate-kokoro.py                        # only clips that do not exist yet
uv run --python 3.11 packages/audio/scripts/generate-kokoro.py --keys word.wasp       # some clips again
uv run --python 3.11 packages/audio/scripts/generate-kokoro.py --shard 1/3            # a third of the work; run 1/3, 2/3, 3/3 together
uv run --python 3.11 packages/audio/scripts/generate-kokoro.py --replace-unlicensed   # also replace ElevenLabs free-plan clips
npm run audio:licences                                                                # who made the clips; -- --strict fails if any may not be sold
```

- **Never render a word alone.** Kokoro adds a false syllable in front of very short text ("clam" comes out as "ta clam"),
  which would teach the wrong first sound. `kokoro_words.py` says each word inside "Okay. … Okay." and cuts it out at the silences.
- Each clip is checked with Whisper: it must hear the word, or one with the same sounds ("sun" for "son"). A miss is tried
  again up to 12 ways. What still fails is listed in `kokoro-review.json` for a person to hear.
- Whisper cannot judge how good a clip is for teaching. Listen with `listen.html` before a release.
- It never renders phonemes and never touches `studio` clips.

## Clips from ElevenLabs

```bash
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-elevenlabs.py --dry-run
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-elevenlabs.py
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-elevenlabs.py --speech   # sentences, stories, instructions, praise
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-elevenlabs.py --keys uk:soggy,us:story.w1.p7   # fresh takes
```

- Words are rendered in curriculum order (`scripts/list-word-jobs.ts`), both accents together, and the run stops
  before the account's remaining characters (minus `--reserve`) run out. Rerun after a quota reset or an upgrade to
  continue; finished words are skipped.
- Words are spoken after hidden context (`previous_text`), which steadies the vowel of short words.
- Every clip is checked with Whisper (sentences pass at 85% of words right). A real word it does not recognise is re-rendered once with another seed;
  if it is still not recognised it is kept and listed in `elevenlabs-review.json` for a person to hear.
  Made-up words are never retried.
- Clips are levelled to the shared loudness target and recorded in `loudness.json`.
- `generate-audio.ts` never overwrites a clip that has a `source`.
- **Licence:** clips made on the ElevenLabs free plan may not be used commercially and require attribution.
  Re-render them on a paid plan (Starter or above) before a commercial release.

## Phoneme clips

Each phoneme is a short sound a teacher would model, in the same voices as the words. Two methods, chosen by ear:

- **Spoken** (`elevenlabs-draft`): held sounds (s, z, f, v, sh, th, zh, h, m, n, l, r) and long vowels and
  diphthongs (ay, ee, igh, oa, oo, yoo, ar, or, er, ow, oi, air, ear, aw) are spoken by ElevenLabs from a spelling
  such as "Sssss." or "Eye.". Most stops and glides (t, p, d, g, j, w, y, kw) are spoken with a light vowel
  ("Tuh.", "Wuh."), because "T." or "Tt." gets the letter name ("tee"), even with IPA phoneme tags.
- **Cut** (`elevenlabs-cut`): the rest (k, b, ch, dh, ng, ks, ae, ih, eh, o, uh, schwa, oo-s) are cut from the
  approved word clip ("k" from "kite", "ae" from "apple"), because spoken versions gave the letter name or the
  wrong vowel in at least one accent. They are located with a wav2vec2 phone recognizer. Stops keep a 50 to 60 ms vowel tail so they can be heard; vowels and
  voiced continuants are stretched (WSOLA) to a held length.

Every clip is trimmed, capped at 1.1 s, faded, padded to at least 150 ms and levelled to the loudness target.
The recipe per phoneme is the `RECIPES` table in `scripts/generate-phonemes-elevenlabs.py`.

### Re-run

Needs [uv](https://docs.astral.sh/uv/) and ffmpeg (`brew install uv ffmpeg`). From the repo root:

```bash
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-phonemes-elevenlabs.py --out /tmp/ph   # render to a folder to listen
uv run --python 3.11 packages/audio/scripts/generate-phonemes-elevenlabs.py --from /tmp/ph                            # install those exact clips
ELEVENLABS_API_KEY=sk_... uv run --python 3.11 packages/audio/scripts/generate-phonemes-elevenlabs.py --only s,t      # render and install some
uv run --python 3.11 packages/audio/scripts/check-phonemes.py                                                        # objective QA
```

Cut phonemes depend on the word clips, so re-render them after re-rendering those words. The script writes each
clip's `durationMs` and `source` into the manifest. `src/phonemeClips.test.ts` fails the build if any phoneme clip
is outside 120 to 1200 ms, if the durations look templated, or if a file's size disagrees with its duration.

The older Kokoro-82M generator (`scripts/generate-phonemes.py`, recipes in `scripts/phonemes/recipes.py`) is kept
for reference; its clips were replaced because the phone recognizer and a listener found many of them unclear.

### Listen

Open `packages/audio/listen.html` in a browser (no network needed). It lists every phoneme with its example word
in both accents, so a person can check all 94 sounds by ear in about five minutes.

## Loudness

Every speech clip (words, sentences, stories, instructions, praise, morphemes, phonemes, both accents) is brought to
one target: **-18 LUFS integrated, true peak <= -1.5 dBTP**. Before this, the UK voice (Daniel) was about 6 dB
quieter than the US voice (Samantha), and the UK phonemes were matched to those quiet UK words.

```bash
npm run normalize -w @phonix/audio   # normalize every clip, update loudness.json and any manifest durationMs
npm run loudness -w @phonix/audio    # measure only, no audio changes
```

Needs ffmpeg and python3 (no Python packages). The script is `scripts/normalize-loudness.py` (logic in
`scripts/loudness.py`). It is idempotent: a clip that has a record in `loudness.json` matching its file (size and
sha256) is never gained, limited or re-encoded again. `--force` only re-measures such clips and keeps their stored
`gainDb` and `capped` flag. A clip is normalized only when it is new or its file changed (a fresh render or a
replaced recording); if a normalized clip truly needs different treatment, re-render it and run the script.

- Measurement is ffmpeg `ebur128` on the speech only (leading and trailing silence stripped). Clips under 2.0 s are
  measured as a seamless loop of themselves, because BS.1770 gating needs 400 ms blocks.
- Gain is measured per clip (not a fixed offset) and applied with the same AAC, mono, 22.05 kHz, 64 kbps encode as
  every other clip, then the real encode is re-measured (AAC overshoots peaks) and the gain corrected from the
  original. Where the gain would push a peak above the ceiling a limiter (-2 dBFS before encoding, at most 8 dB of
  peak reduction) catches it. A few dB of that on a word is hard to hear; 8 dB on a few spiky UK clips may be
  audible, so spot check them. `capped: true` in `loudness.json` marks a clip that stopped short of -18 LUFS.
- Bursts under 400 ms (the stops /p t k ch/ and similar) have so little energy for their peak that matching -18 LUFS
  would need up to +17 dB and clip. Their gain stops at the peak ceiling instead (no limiter), so they sit at the
  same peak level in both accents but below -18 LUFS. This is the only case where a clip is below target.
- Clips whose manifest status is `studio` are measured and recorded but never modified.
- `loudness.json` holds the measured LUFS, true peak, duration and byte size of every clip.
  `src/loudness.test.ts` asserts the US and UK means differ by under 1.5 dB (overall and per kind of clip), no clip is more than 3 dB from the target
  (peak-capped bursts excepted), and no true peak is above the ceiling. It also fails if a clip changed without
  re-measuring (sha256 check). `src/normalizeIdempotent.test.ts` runs the CLI on synthetic clips in a temp
  directory and asserts a second and a `--force` run change no bytes.
- `generate-audio.ts`, `generate-elevenlabs.py` and `generate-phonemes-elevenlabs.py` run the same normalization on
  every clip they render, so new clips match.
- Writes are atomic (temp file then rename), and entries for clips removed from the manifest are pruned on a full run.

## Swap in studio recordings

1. Record the clip as AAC in an `.m4a` file, trimmed, about the same loudness as the word clips.
2. Overwrite the file, for example `public/audio/us/phoneme.s.m4a`.
3. In `public/audio/clips.json`, set that clip's `status` to `"studio"` and its `source` to `"studio"`.
4. Run `npm run loudness -w @phonix/audio` to record its measured level in `loudness.json` (it is measured, never
   modified; `src/loudness.test.ts` fails on a changed file until you do). Studio clips are not normalized: record
   them at about -18 LUFS, true peak under -1.5 dBTP.
5. Phonemes: run `uv run --python 3.11 packages/audio/scripts/generate-phonemes.py --measure` to record the new
   `durationMs` (the test requires it, and 120 to 1200 ms).
6. Run `npm run audio:report` to refresh `DRAFT_AUDIO.md`.

No generator ever overwrites a clip whose status is `studio`.
