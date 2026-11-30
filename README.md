# PhoniX

PhoniX is a phonics app for children aged 4 to 12. A child picks an owl, chooses a starting level (Basic, Intermediate or Advanced) and works through short lessons: meet a sound or spelling pattern, play two small games, then a five question check. Finished lessons earn stickers, owl clothes and badges. A grown-ups area (behind a hold-and-answer gate) shows progress, settings and data controls.

It ships as one web app that runs in three places:

- the web (`apps/web`)
- a Chrome extension (`apps/extension`, Manifest V3)
- an Android app (`apps/android`, a Capacitor wrapper around the same web bundle)

The 76 units are split over 8 worlds: Basic (worlds 1 to 3), Intermediate (worlds 4 to 6) and Advanced (worlds 7 and 8). A child can switch level at any time.

## Privacy: what is actually implemented

- No accounts, no sign-in, no email, no analytics, no ads.
- Progress is stored on the device only (IndexedDB, through Dexie). Nothing is uploaded.
- The app makes no network requests of its own. Sounds are audio files packaged with the app and loaded from the same origin. The e2e tests fail if any request leaves the origin.
- If a clip is missing, the app may fall back to the browser's text-to-speech, but only with a voice marked `localService` (on-device). It never picks a network voice. If there is no local voice, it stays silent.
- The microphone is never used.
- On Android, `allowBackup` is `false`, so progress is not copied to cloud backups. The Android project has not been built in this environment (see below).
- The grown-ups area has "Delete all data" and per-explorer delete, each with a confirmation step.

## Placeholders you should know about

- **Draft audio.** Every sound and word is currently machine-generated (macOS `say`). 94 phoneme clips are marked `draft` and should be re-recorded first, because they matter most for teaching. See `packages/audio/DRAFT_AUDIO.md`.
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

The Android shell is a Capacitor project. It needs Android Studio or the command-line tools with SDK 34 and Java 17. It has not been built in this environment, so treat the steps as untested here. The full steps are in [`apps/android/README.md`](apps/android/README.md). In short:

```bash
npm run sync -w @phonix/android
cd apps/android/android && ./gradlew assembleDebug
```

Privacy settings in `AndroidManifest.xml`: `allowBackup="false"`, `fullBackupContent="false"`, and `dataExtractionRules` pointing at `res/xml/data_extraction_rules.xml`, which excludes every storage domain from both cloud backup and device-to-device transfer (Android 12 and later). There is no INTERNET permission.

Not verified on device: the APK has not been built or run on a device or emulator here, so the WebView loading with no INTERNET permission, audio playback, saved progress and the backup and transfer exclusions are all untested. Run the emulator smoke test from spec section 13 before release.

## Regenerate audio and swap in studio recordings

The generator uses macOS `say` and `afconvert`, so it only runs on a Mac.

```bash
npm run audio:generate           # renders missing clips, never overwrites a "studio" clip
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

## Licences

Andika (SIL Open Font License) is bundled locally so the app works offline. This repository has no licence file yet for the app itself.
