# PhoniX

PhoniX is a phonics app for children aged 4 to 12. A child picks an owl, chooses a starting level (Basic, Intermediate or Advanced) and works through short lessons: review earlier sounds, meet a sound or spelling pattern, play two small games, then a five question check (see "How a lesson teaches" below). Finished lessons earn stickers, owl clothes and badges. A grown-ups area (behind a hold-and-answer gate) shows progress, settings and data controls. On a fresh install, three short welcome pages explain what PhoniX is, how to use it and how it helps (each can be read aloud, and Skip goes straight to setup).

It ships as one web app that runs in three places:

- the web (`apps/web`)
- a Chrome extension (`apps/extension`, Manifest V3)
- an Android app (`apps/android`, a Capacitor wrapper around the same web bundle)

The 114 units are split over 10 worlds: Basic (Listening Land, then worlds 1 to 3), Intermediate (worlds 4 to 6) and Advanced (worlds 7 to 9). A child can switch level at any time.

**Mastery gate.** A finished unit opens the next one when its check is mastered (4 of 5 or better) or after it has been played twice, so a child is never stuck. A lesson a child has already gone past never locks again when units are added. Until then the map shows the big "Play again" button with the line "Play once more to open the next one." (`packages/ui/src/screens/mapLogic.ts`).

**Placement ("two minute sound check").** Seven letter-sound items, then, if the sounds reach World 4, two reading items (a written CVC word and a magic-e word, each with three pictures). Intermediate needs the CVC word right and Advanced needs both, so a child who knows sounds but cannot blend is not placed too high.

**Listening Land (world 0)** comes first for Basic and teaches no letters at all: everything is by ear and pictures, as in the listening ("phase 1") work UK schools do before letters. Its four units are Rhyme time (do two words rhyme? which picture rhymes?), Clap the beats (tap a drum once per syllable, then Check; the beats show as dots), Sound talk (hear a word's sounds one by one and pick the picture, the same blend-by-ear round the Basic check uses) and I spy (the sound hunt on easy first sounds: s, m, f, sh, l). A new Basic explorer starts there with World 1 locked and a "Skip to letters" button on the map (a child or a grown-up can press it). Existing explorers are not sent back: World 1 stays open and Listening Land is an optional place on the map. Intermediate and Advanced explorers never start there.

## How a lesson teaches

The teaching methods follow common UK synthetic phonics practice. The wording, characters and stories are original.

| Step | What happens | When it appears |
|---|---|---|
| Speed sounds | A quick flash of letter sounds already taught: the child says each one, then hears it. A second, faster pass follows, then "Which sound is missing?" (four sounds are shown, one is hidden). Not scored; Skip ends it. | From the second lesson, when 3 or more sounds have been taught (the finale needs 4). Not in worlds 7 to 9, which teach word parts and sentences. |
| Warm-up | A few spaced-repetition review questions. | When items are due. |
| Meet | The new sound or pattern. Single letters have **Trace it** (follow the path from the green dot with a finger, mouse or pen; **Show me** demonstrates the strokes). Words carry **sound buttons**: a dot under each single-letter sound and a dash under a multi-letter sound (sh, igh); tap one to hear it. The unit's focus spelling is coloured and bold. Longer words have **Read it in chunks** (the end is covered, then uncovered: st, op, stop). Easily confused sounds have a **how-to-say-it tip** ("hand on your throat: buzz or no buzz?"). Spelling rules have a short **rule story** with before/after words (cap → cape). Units with more than 4 sounds show one sound at a time. | Every lesson. Sound buttons, colour and chunks at Basic and Intermediate. |
| Sound hunt | "Does it start with /p/?" picture questions, answered Yes or No, to practise hearing the first sound. Not scored. | Units in worlds 1 to 3 whose consonant starts enough pictured words. |
| Two games | The unit's games. | Every lesson. |
| Meaning | Prefix and suffix meanings. | World 7 units that have them. |
| Check | Five scored questions. Blending questions say the sounds twice before the choices appear. The focus colour is off here so it cannot give away answers. | Every lesson; can be restarted (with an "Are you sure?" step) or redone from the reward screen. |
| Reward | Stars (the saved best), stickers, and an optional **challenge word**: a harder word to read with sound buttons, checked with "Hear the word". | After a full lesson; the challenge word at Basic and Intermediate. |

**Grown-up settings per child** (grown-ups area, Explorers tab):

- **Short lessons** (on by default for Basic, off for Intermediate and Advanced; a grown-up's choice, once made, wins). A short lesson has one pass of speed sounds with no "Which sound is missing?" finale, at most 4 sound hunt rounds and only the first game. Meet, meaning and the five-question check are unchanged, so stars stay comparable; a world 1 lesson takes about 3.5 minutes instead of 5. The lesson records that it is short when it starts, so changing the setting mid-lesson does not change its shape. Profiles saved before the setting existed have no stored value and simply follow the level.
- **I sit with my child** (off by default). In the first pass of speed sounds and on the meet card, after a sound plays the child hears "Your turn. Say it!" (spoken on Basic) and a dashed "For grown-ups" strip offers "Said it" and "Try again". It never blocks (it moves on after a few seconds, and Next and Skip always work). "Try again" replays the sound and is remembered, on the device only, in the "Sounds to practise" list on the Progress tab (with a Clear button). Nothing is scored; stars and spaced repetition are unaffected. This mode does not use the microphone.
- **Read-aloud check with the microphone (on this device only)** (off by default; needs Chrome 139+ with an on-device speech pack). Adds a "Read it to me" button on the challenge word and on a tapped story word. Matching is lenient and feedback is always encouraging (praise, or "Good try! Listen:" and the word). A grown-up first presses "Check this device for on-device speech"; the switch can be turned on only if that check finds on-device recognition. The check never runs by itself, because `SpeechRecognition.available()` crashed the page in headless Chromium 159; the child's button never calls it either and hides itself if listening fails. When the language pack is downloadable there is a "Download the speech pack (about 50 MB, once)" button.
- **Look** (Playful for ages 4-8, Calm for ages 9-12; Calm is the default for Advanced). Calm uses plainer shapes, paler colours, less motion and more neutral wording ("Progress" instead of "Stickers"). Spoken clips are the same.

The grown-ups area also has a **How to help** tab: a short page of tips for sitting with a 4 to 6 year old.

**Progress and Report tabs.** Progress shows, per world, each unit played with best stars, the last check score ("4 of 5"), times played and the mastered date, plus sounds secure, sounds and words to revisit, the grown-up "Sounds to practise" list and the read-aloud summary. **Report** is a one-page summary of one explorer for a teacher or tutor, with "Print or save as PDF".

**Class tab.** Every explorer in one table: next lesson, sounds to revisit, lessons mastered, minutes in the last 7 days and last day played, with "Save as a spreadsheet (CSV)". **Pick a lesson** puts one lesson at the top of the map for one explorer or for everyone, until it is played.

**Backup.** The Privacy tab saves every explorer, all progress and the settings as `phonix-backup-YYYY-MM-DD.json`. "Open a backup" checks the file (at most 5 MB and 60 explorers), then offers **Combine** (joins it with what is on this device; the best result of each lesson is kept and nothing is counted twice) or **Replace everything**, which asks again. Combining is how to join two devices, or a class set of tablets, without accounts. On Android, Save opens the share sheet. The grown-ups area reminds you after 5 days of play that no backup holds, and the browser is asked not to clear PhoniX's storage.

**Sound out a word** (on the "Who is learning today?" screen): type a word PhoniX teaches to see and hear each of its sounds. No explorer is needed and nothing is scored.

**Listening Land lessons** are shorter: the owl's spoken intro (instead of a meet card), one listening game (6 rounds, 4 in a short lesson), then a 5-question check made of that game's own round type, scored into stars like any unit. No speed sounds, warm-up, sound hunt, second game or challenge word, and nothing is added to spaced repetition or "words read" (its item ids start `l:`). With "I sit with my child" on, Sound talk and the "which one rhymes" rounds say "Your turn, say it!" after the word (a grown-up marks it; it never blocks and is not asked in the check). The lesson records `listen: { checkSize }` when it starts; the game builds its rounds from the lesson seed, so only the size is stored.

**Owl guide:** a small owl in the lesson header shows the instruction being spoken and reacts to answers.

Where the pieces live: `packages/core/src/learning/` (`speed`, `hunt`, `challenge` and the lesson step order in `lesson.ts`), `packages/content/src/` (`tips.ts`, `stories.ts`, `chunks.ts`, `letterStrokes.ts`, `pictureNames.ts`, `listeningInstructions.ts`) and `packages/ui/src/` (`components/SoundButtons.tsx`, screens and games).

## Privacy: what is actually implemented

- No accounts, no sign-in, no email, no analytics, no ads.
- Progress is stored on the device only (IndexedDB, through Dexie). Nothing is uploaded. A backup file goes only where a grown-up saves or shares it.
- The app makes no network requests of its own. Sounds are audio files packaged with the app and loaded from the same origin. The e2e tests fail if any request leaves the origin.
- If a clip is missing, the app may fall back to the browser's text-to-speech, but only with a voice marked `localService` (on-device). It never picks a network voice. If there is no local voice, it stays silent.
- The microphone is off by default. A grown-up can turn on "Read it to me" for one explorer. It uses the browser's on-device speech recognition only (`processLocally = true`, unprefixed `SpeechRecognition`, never `webkitSpeechRecognition`). If on-device recognition is unavailable (for example Android WebView, or Chrome without the language pack) the feature is hidden; it never falls back to server-based recognition. No audio is recorded or stored, and only counts (`spoken`: tries and times heard per word) are kept.
- On Android, `allowBackup` is `false`, so progress is not copied to cloud backups.
- The grown-ups area has "Delete all data" and per-explorer delete, each with a confirmation step.

## Placeholders you should know about

- **Draft audio.** Clips come from two places. The 34 units added in December 2026 are spoken by Kokoro-82M (Apache-2.0, so these clips may be sold with the app), rendered on this machine and checked with Whisper only; no person has listened to them yet. Everything older is made with ElevenLabs (Matilda for US, Alice for UK) and was checked with Whisper; the 1,008 word clips were also checked by ear. They were made on the ElevenLabs free plan, which does not allow commercial use, so replace them before a paid release, either with a paid ElevenLabs plan or with `generate-kokoro.py --replace-unlicensed` (`packages/audio/README.md`). `npm run audio:licences -- --strict` fails until that is done. The two voices sound different. The 94 phoneme clips use the same voices: held sounds, long vowels and most stops are spoken by ElevenLabs; k, b, ch, dh, ng, ks and the short vowels are cut from the word clips (see `packages/audio/README.md`). All are `draft`; have the phonemes checked by a phonics teacher first, because they matter most for teaching. Check them by ear with `packages/audio/listen.html`.
- **Icons.** The extension, store and Android launcher icons are an original owl generated with Google Gemini (Nano Banana) in the app palette (master: `release/chrome-web-store/src/owl-logo-1024.png`). Check the generator's terms for commercial use before release. The store screenshots and promo tiles still use the in-app SVG owl.
- **Pictures.** Word pictures are bundled illustrations (Microsoft Fluent Emoji, 3D style, MIT) in `packages/audio/public/pictures/`, served next to the audio in every build. Content still stores the emoji (`picture: "🐱"`); `pictureSrc(emoji)` in `packages/content/src/pictures.ts` maps it to the file, and the `Picture` component falls back to the emoji if a file fails to load. These are third-party stock art, not commissioned illustrations: swap the files (same names) when original art exists.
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
| `packages/content` | Graphemes, phonemes, instructions, praise and the world JSON files, as the English content pack (`contentFor('en')`; see `docs/adding-a-language.md`) |
| `packages/audio` | Audio manifest and the generation scripts |
| `packages/ui` | React screens, games, audio engine, storage |
| `apps/web`, `apps/extension`, `apps/android` | The three shells |

The visual direction is in `DESIGN.md` and the design in `docs/superpowers/specs/2026-11-30-phonix-design.md`.

## Test

```bash
npm run typecheck
npm run lint
npm test                 # Vitest unit and component tests
npm run coverage         # v8 coverage report
npm run e2e              # Playwright against the built web app (desktop and Pixel 7)
npm run e2e:extension    # builds the extension, then runs it in headed Chromium
```

`.github/workflows/ci.yml` runs the same checks, plus an audit of production dependencies, on every pull request.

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

The web app can be installed (Add to Home Screen) and works offline: a small service worker (`apps/web/src/sw.ts`) keeps the app at once and each sound after its first play. When it is installed, all sounds for the chosen accent (about 18 MB) are fetched ahead, unless the phone is saving data.

## Chrome extension (load unpacked)

```bash
npm run build:extension  # output in apps/extension/dist
```

Then open `chrome://extensions`, turn on Developer mode, choose "Load unpacked" and select `apps/extension/dist`. Clicking the toolbar icon opens PhoniX in a full browser tab (or focuses it if it is already open). On first install the app tab opens by itself. The app has an optional full-screen button. **Alt+Shift+P** opens it from the keyboard, and typing `phonix ship` in the address bar opens "Sound out a word" for that word. The extension asks for no permissions and sets a strict content security policy (`default-src 'self'; script-src 'self'; object-src 'none'`, with nothing allowed off the extension itself).

## Android

The Android shell is a Capacitor project. It needs Android Studio or the command-line tools with SDK 34 and Java 17. The debug build was built and run on an emulator (see below). The full steps are in [`apps/android/README.md`](apps/android/README.md). In short:

```bash
npm run sync -w @phonix/android
cd apps/android/android && ./gradlew assembleDebug
```

The verified build ran a locally installed Gradle 8.9 (`gradle assembleDebug`) because the wrapper's Gradle 8.2.1 download timed out on this network. If `./gradlew` cannot download its distribution, a local Gradle 8.x works the same way.

Privacy settings in `AndroidManifest.xml`: `allowBackup="false"`, `fullBackupContent="false"`, and `dataExtractionRules` pointing at `res/xml/data_extraction_rules.xml`, which excludes every storage domain from both cloud backup and device-to-device transfer (Android 12 and later). There is no INTERNET permission.

Verified on an Android 14 (API 34, google_apis, arm64-v8a) emulator on 1 Dec 2026, using JDK 17 (Homebrew openjdk@17), Android SDK platform 34, build-tools 34.0.0, AGP 8.2.1 and Gradle 8.9. The debug APK (about 31 MB) installed and launched, showed onboarding, finished onboarding, opened the first Basic lesson, moved through the teaching step and answered a game question, and kept the explorer profile after a force-stop and relaunch. `dumpsys package` lists no INTERNET permission, and logcat showed no Capacitor, CSP or asset-load errors. Not verified: saving a backup through the share sheet (added after this run; the Android app has not been rebuilt since), actual sound output (the emulator ran with `-no-audio`), the backup and device-transfer exclusions, release builds, and physical devices. Mid-lesson game progress restarts at the first question after a relaunch.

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

Listening Land (`w0-listening-land.json`) is the one world that teaches nothing. Its units have an empty `focus`, a `listen` block (`kind` rhyme, beats, blend or spy; rhyme lists its `rhymes` groups, spy its first `sounds`) and the matching listening game twice. Every word needs a picture and a word clip (words are checked for spelling, never for "taught"), and its words never count as taught: they are left out of the known words, word bank and sound hunt of later units. Beats come from a word's stored `syllables`, otherwise its explicit `beats` count (1 to 3). Pictures for rhyme and blend answers must not have another common name (see `pictureNames.ts`).

To check your changes:

```bash
npx vitest run packages/content packages/core/src/curriculum
```

If you add words, make their clips with `uv run --python 3.11 packages/audio/scripts/generate-kokoro.py`, which renders only what is missing. Add new units at the end of a world: a unit's place is its id, and saved progress uses it.

- **Pictures** (`picture` on a word, an emoji) must have a bundled file: `packages/content/src/pictures.test.ts` fails if a used emoji has no PNG in `packages/audio/public/pictures/` or a PNG is unused. They also feed the sound hunt: a consonant unit gets a hunt only when enough pictured words start with its sound. `packages/content/src/huntSweep.test.ts` lists which units must have one.
- **Tips** (`tips.ts`) are attached by phoneme, so every spelling of a sound gets its tip. **Rule stories** (`stories.ts`) are attached by unit; their before/after words must have word clips.
- **Chunks** (`chunks.ts`) are computed, not authored: words with 4 or more graphemes split at stored syllables or at onset and rime.
- New spoken lines go in `instructions.ts`; `npm run audio:generate` makes placeholder clips, then render them with Kokoro or ElevenLabs (`packages/audio/README.md`).

## Licences

Andika (SIL Open Font License) is bundled locally so the app works offline.

Pictures: Microsoft Fluent Emoji, MIT (3D style, copyright Microsoft Corporation). The files and the licence text are in `packages/audio/public/pictures/`.

PhoniX itself is all rights reserved (`LICENSE`). Everything made by others is listed in `THIRD_PARTY_NOTICES.md`.
