# PhoniX

PhoniX is a phonics app for children aged 4 to 12. A child picks an owl, chooses a starting level (Basic, Intermediate or Advanced) and works through short lessons: review earlier sounds, meet a sound or spelling pattern, play two small games, then a five question check (see "How a lesson teaches" below). Finished lessons earn stickers, owl clothes and badges. A grown-ups area (behind a hold-and-answer gate) shows progress, settings and data controls.

It ships as one web app that runs in three places:

- the web (`apps/web`)
- a Chrome extension (`apps/extension`, Manifest V3)
- an Android app (`apps/android`, a Capacitor wrapper around the same web bundle)

The 76 units are split over 8 worlds: Basic (worlds 1 to 3), Intermediate (worlds 4 to 6) and Advanced (worlds 7 and 8). A child can switch level at any time.

## How a lesson teaches

The teaching methods follow common UK synthetic phonics practice. The wording, characters and stories are original.

| Step | What happens | When it appears |
|---|---|---|
| Speed sounds | A quick flash of letter sounds already taught: the child says each one, then hears it. A second, faster pass follows, then "Which sound is missing?" (four sounds are shown, one is hidden). Not scored; Skip ends it. | From the second lesson, when 3 or more sounds have been taught (the finale needs 4). Not in worlds 7 and 8, which teach word parts and sentences. |
| Warm-up | A few spaced-repetition review questions. | When items are due. |
| Meet | The new sound or pattern. Words carry **sound buttons**: a dot under each single-letter sound and a dash under a multi-letter sound (sh, igh); tap one to hear it. The unit's focus spelling is coloured and bold. Longer words have **Read it in chunks** (the end is covered, then uncovered: st, op, stop). Easily confused sounds have a **how-to-say-it tip** ("hand on your throat: buzz or no buzz?"). Spelling rules have a short **rule story** with before/after words (cap → cape). Units with more than 4 sounds show one sound at a time. | Every lesson. Sound buttons, colour and chunks at Basic and Intermediate. |
| Sound hunt | "Does it start with /p/?" picture questions, answered Yes or No, to practise hearing the first sound. Not scored. | Units in worlds 1 to 3 whose consonant starts enough pictured words. |
| Two games | The unit's games. | Every lesson. |
| Meaning | Prefix and suffix meanings. | World 7 units that have them. |
| Check | Five scored questions. Blending questions say the sounds twice before the choices appear. The focus colour is off here so it cannot give away answers. | Every lesson; can be restarted (with an "Are you sure?" step) or redone from the reward screen. |
| Reward | Stars (the saved best), stickers, and an optional **challenge word**: a harder word to read with sound buttons, checked with "Hear the word". | After a full lesson; the challenge word at Basic and Intermediate. |

Where the pieces live: `packages/core/src/learning/` (`speed`, `hunt`, `challenge` and the lesson step order in `lesson.ts`), `packages/content/src/` (`tips.ts`, `stories.ts`, `chunks.ts`) and `packages/ui/src/` (`components/SoundButtons.tsx`, screens and games).

## Privacy: what is actually implemented

- No accounts, no sign-in, no email, no analytics, no ads.
- Progress is stored on the device only (IndexedDB, through Dexie). Nothing is uploaded.
- The app makes no network requests of its own. Sounds are audio files packaged with the app and loaded from the same origin. The e2e tests fail if any request leaves the origin.
- If a clip is missing, the app may fall back to the browser's text-to-speech, but only with a voice marked `localService` (on-device). It never picks a network voice. If there is no local voice, it stays silent.
- The microphone is never used.
- On Android, `allowBackup` is `false`, so progress is not copied to cloud backups.
- The grown-ups area has "Delete all data" and per-explorer delete, each with a confirmation step.

## Placeholders you should know about

- **Draft audio.** Every word, sentence, story page and instruction is made with ElevenLabs (Matilda for US, Alice for UK) and was checked with Whisper; the 1,008 word clips were also checked by ear. They were made on the ElevenLabs free plan, which does not allow commercial use, so re-render them on a paid plan before a release (`packages/audio/README.md`). The 94 phoneme clips use the same voices: held sounds, long vowels and most stops are spoken by ElevenLabs; k, b, ch, dh, ng, ks and the short vowels are cut from the word clips (see `packages/audio/README.md`). All are `draft`; have the phonemes checked by a phonics teacher first, because they matter most for teaching. Check them by ear with `packages/audio/listen.html`.
- **Placeholder icons.** The extension icons in `apps/extension/icons/` are placeholders until a logo is commissioned.
- **Emoji pictures.** Word pictures are emoji, used as interim pictures until illustrations exist.
- **The owl** is a simple original SVG drawn in the palette from `DESIGN.md`.

## Develop

Requires Node 22 or newer.

```bash
npm install
npm run dev -w @phonix/web        # Vite dev server
```

Layout:

| Path | What it holds |
| --- | --- |
| `packages/core` | Types, schemas, curriculum validator, lesson, spaced repetition, streak and reward logic |
| `packages/content` | Graphemes, phonemes, instructions, praise and the 8 world JSON files |
| `packages/audio` | Audio manifest and the generation scripts |
| `packages/ui` | React screens, games, audio engine, storage |
| `apps/web`, `apps/extension`, `apps/android` | The three shells |

The visual direction is in `DESIGN.md` and the design in `docs/superpowers/specs/2026-11-30-phonix-design.md`.

## Test

```bash
npm run typecheck
npm test                 # Vitest unit and component tests
npm run coverage         # v8 coverage report
npm run e2e              # Playwright against the built web app (desktop and Pixel 7)
npm run e2e:extension    # builds the extension, then runs it in headed Chromium
```

Notes:

- `npm run e2e` builds the web app and serves it with `vite preview` on port 4173.
- `npm run e2e:extension` opens a real browser window because extensions only load in headed Chromium.
- Playwright needs its browser once: `npx playwright install chromium`.
- `apps/web/e2e/screenshots.spec.ts` rewrites the PNGs in `docs/screenshots/`; it is skipped unless `SCREENSHOTS=1` is set.
- Lighthouse results (desktop and mobile, run with `npx lighthouse@12` against `npm run preview`) are saved as `docs/lighthouse-desktop.json` and `docs/lighthouse-mobile.json`.
- `apps/web/e2e/clickthrough.spec.ts` is a long, exhaustive pass that plays whole lessons. It is skipped unless `CLICKTHROUGH=1` is set.

## Build the web app

```bash
npm run build:web        # output in apps/web/dist
npm run preview -w @phonix/web
```

## Chrome extension (load unpacked)

```bash
npm run build:extension  # output in apps/extension/dist
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `apps/extension/dist`. Clicking the toolbar icon opens PhoniX in a full browser tab (or focuses it if it is already open). On first install the app tab opens by itself. The app has an optional full-screen button. The extension asks for no permissions and sets a strict content security policy (`default-src 'self'; script-src 'self'; object-src 'none'`, with nothing allowed off the extension itself).

## Android

The Android shell is a Capacitor project. It needs Android Studio or the command-line tools with SDK 34 and Java 17. The debug build was built and run on an emulator (see below). The full steps are in [`apps/android/README.md`](apps/android/README.md). In short:

```bash
npm run sync -w @phonix/android
cd apps/android/android && ./gradlew assembleDebug
```

The verified build ran a locally installed Gradle 8.9 (`gradle assembleDebug`) because the wrapper's Gradle 8.2.1 download timed out on this network. If `./gradlew` cannot download its distribution, a local Gradle 8.x works the same way.

Privacy settings in `AndroidManifest.xml`: `allowBackup="false"`, `fullBackupContent="false"`, and `dataExtractionRules` pointing at `res/xml/data_extraction_rules.xml`, which excludes every storage domain from both cloud backup and device-to-device transfer (Android 12 and later). There is no INTERNET permission.

Verified on an Android 14 (API 34, google_apis, arm64-v8a) emulator on 1 Dec 2026, using JDK 17 (Homebrew openjdk@17), Android SDK platform 34, build-tools 34.0.0, AGP 8.2.1 and Gradle 8.9. The debug APK (about 31 MB) installed and launched, showed onboarding, finished onboarding, opened the first Basic lesson, moved through the teaching step and answered a game question, and kept the explorer profile after a force-stop and relaunch. `dumpsys package` lists no INTERNET permission, and logcat showed no Capacitor, CSP or asset-load errors. Not verified: actual sound output (the emulator ran with `-no-audio`), the backup and device-transfer exclusions, release builds, and physical devices. Mid-lesson game progress restarts at the first question after a relaunch.

## Regenerate audio and swap in studio recordings

The generator uses macOS `say` and `afconvert`, so it only runs on a Mac.

```bash
npm run audio:generate           # macOS `say` fallback for new clips only; never touches phonemes, "studio" clips or ElevenLabs clips
npm run audio:generate -- --force   # re-renders draft clips
npm run audio:report             # rewrites packages/audio/DRAFT_AUDIO.md
```

To replace a draft with a studio recording:

1. Record the clip as AAC in an `.m4a` file.
2. Overwrite the file named in the checklist, for example `packages/audio/public/audio/us/phoneme.s.m4a`.
3. In `packages/audio/public/audio/manifest.json`, change that clip's `status` from `"draft"` to `"studio"`.
4. Run `npm run audio:report` to refresh the checklist.

Clips are kept per accent (`us` and `uk`). A clip with status `studio` is never overwritten by the generator.

## Author or change content

Worlds live in `packages/content/src/worlds/w<N>-<slug>.json`. Each unit has an `id`, a `title`, the graphemes it teaches (`focus`), an optional `rule`, a list of `words` (each with `graphemes` that spell the word, and optionally `picture`, `syllables`, `from` and `wand` for the magic e game), `heartWords`, and the two `games` it uses.

The rules for each level (what may be taught, in which order, and which words may appear) are in tasks 5 to 7 of `docs/superpowers/plans/2026-11-30-phonix-v1.md`. They are enforced by `validateCurriculum` in `packages/core/src/curriculum/validate.ts`: words may only use graphemes taught so far, each word's graphemes must spell it, unit ids must follow the world order, units from world 2 on need at least 8 words, and sentences and storybooks may only use words and heart words already taught.

To check your changes:

```bash
npx vitest run packages/content packages/core/src/curriculum
```

If you add words, regenerate their audio (`npm run audio:generate`) so the clips exist.

- **Pictures** (`picture` on a word) also feed the sound hunt: a consonant unit gets a hunt only when enough pictured words start with its sound. `packages/content/src/huntSweep.test.ts` lists which units must have one.
- **Tips** (`tips.ts`) are attached by phoneme, so every spelling of a sound gets its tip. **Rule stories** (`stories.ts`) are attached by unit; their before/after words must have word clips.
- **Chunks** (`chunks.ts`) are computed, not authored: words with 4 or more graphemes split at stored syllables or at onset and rime.
- New spoken lines go in `instructions.ts`; `npm run audio:generate` makes placeholder clips, then render them with ElevenLabs (`packages/audio/README.md`).

## Licences

Andika (SIL Open Font License) is bundled locally so the app works offline. This repository has no licence file yet for the app itself.
