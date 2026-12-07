# Adding a teaching language

PhoniX is scaffolded for a second teaching language (for example Spanish) but ships only English. This is the checklist for adding one. Nothing here changes English: its clips stay in `audio/us/` and `audio/uk/`, and the existing named exports of `@phonix/content` stay the English pack.

## What exists today

| Piece | File | Role |
|---|---|---|
| `Language`, `LANGUAGES`, `localeTag()` | `packages/core/src/model/language.ts` | The registry: id, display name, accents with BCP-47 tags. |
| `ContentPack`, `contentFor()`, `registerPack()` | `packages/content/src/pack.ts` | One bundle of content per language. `contentFor('en')` returns the English exports from `packages/content/src/index.ts`. |
| `clipFolder()`, `clipFile(..., language)` | `packages/audio/src/manifest.ts` | Language-aware clip folders and manifest lookup. |
| `AudioEngine.setLanguage()` | `packages/ui/src/audio/AudioEngine.ts` | Changes folder resolution and the cache key. Optional on `AudioPort` (`packages/ui/src/audio/types.ts`). |
| `HouseholdSchema.language` | `packages/core/src/progress/schema.ts` | Saved choice; absent means `'en'`. |
| "Teaching language" setting | `packages/ui/src/screens/parent/SettingsTab.tsx` | Appears only when `LANGUAGES` has more than one entry. |

## Steps

1. **Register the language.** In `packages/core/src/model/language.ts` add the id to `LANGUAGE_IDS` and an entry to `LANGUAGES` (name written in that language, and each accent with a BCP-47 tag, for example `{ id: 'mx', label: 'Español (México)', tag: 'es-MX' }`). Then widen the enum in `HouseholdSchema.language` in `packages/core/src/progress/schema.ts` to match (ideally `z.enum(LANGUAGE_IDS)`). The `Accent` type in `packages/core/src/model/types.ts` is still `'us' | 'uk'`; if the new language has its own accents, widen it (or give the engine and household an accent id type per language) and update `ACCENTS` and `resolveUnit` in `packages/core/src/curriculum/resolve.ts`.

2. **Write the content pack** in new files under `packages/content/src/<lang>/` (keep each file under 300 lines), then call `registerPack({ language, ... })`. A pack supplies:
   - `phonemes`: the sound inventory (id, IPA, example word). Phoneme ids are the clip keys (`phoneme.<id>`).
   - `graphemes`: the spelling inventory as a `GraphemeCatalog` (same shape as `packages/content/src/graphemes.ts`): each grapheme id, its text, and the phonemes it can spell.
   - `worlds`: world JSON files parsed with `WorldSchema` (copy the layout of `packages/content/src/worlds/w1-meadow.json`). Unit ids must be `w<world>-u<NN>`; world and unit counts are checked against `WORLD_UNIT_COUNTS`.
   - `instructions` and `praise`: every `instruction.*` key the games use (see `packages/content/src/instructions.ts`, including the listening, tip and story keys), plus the praise lines.
   - `heartWords`, `soundTips`, `ruleStories`: the irregular words, mouth tips and spelling-rule stories.
   - Also needed by the current UI and still English-only: `SENTENCE_POS`, `AFFIX_MEANINGS`, picture names (`packages/content/src/pictureNames.ts`), and `LETTER_STROKES` for handwriting if the alphabet differs.

3. **Run the validator.** `validateCurriculum(worlds, graphemes, { requireAllWorlds, partsOfSpeech, affixMeanings })` in `packages/core/src/curriculum/validate.ts` must return `[]` for the new pack. Copy the case in `packages/content/src/content.test.ts` for the new language. Expect it to check: unit ids and ordering, that every word is decodable from graphemes taught so far (or listed as a heart word), that every grapheme and phoneme id exists, game configuration, picture rules, sentence-gap rules and meanings. Fix the content, not the validator, unless a rule is genuinely English-specific; in that case make the rule take the pack's data.

4. **Choose the audio folders.** English keeps `us/` and `uk/`. Every other language uses `<language>-<accent>/` (for example `es-mx/`), computed by `clipFolder(language, accent)` in `packages/audio/src/manifest.ts`. Files live in `packages/audio/public/audio/<folder>/<key>.m4a`; the manifest regex requires a folder of that shape.

5. **Add manifest entries.** In `packages/audio/public/audio/clips.json`, give each clip key an entry per folder: `"word.sol": { "es-mx": { "file": "es-mx/word.sol.m4a", "status": "draft" } }`. Generate keys with the scripts in `packages/audio/scripts/` (they currently assume English; point them at the new pack and folder). Missing word clips fall back to speech, so `localeTag(language, accent)` should be passed to the speech fallback voice; phoneme clips never fall back, so all of them must exist.

6. **QA the phoneme clips.** Run the objective checks (`packages/audio/scripts/check-phonemes.py`, `normalize-loudness.py`), write `source` and `durationMs` into the manifest, then have a native speaker listen to every phoneme clip (`packages/audio/scripts/build-listen-page.ts` builds a review page). `packages/audio/src/phonemeClips.test.ts` guards durations and loudness and will need a language dimension.

7. **Wire the selection.** In the app store (`packages/ui/src/state/appStore.ts`), call `audio.setLanguage?.(household.language ?? 'en')` wherever the accent is applied to audio (load and `updateHousehold`), and read content through `contentFor(household.language)` instead of the English named exports. This is the one large refactor the scaffolding does not do for you: callers of `WORLDS`, `GRAPHEMES`, `INSTRUCTIONS` and friends need the active pack. Progress is per language: keep separate progress for each language rather than sharing unit ids.

8. **Test.** Add the language to the registry tests (`packages/core/src/model/language.test.ts`), a `contentFor` equality test (`packages/content/src/pack.test.ts`), folder tests (`packages/audio/src/manifest.test.ts`), and run `npx vitest run` plus `npx tsc -p tsconfig.json --noEmit`.

9. **Store listing and privacy.** Add the language to the Chrome Web Store and Google Play listings (title, description, screenshots in that language, content rating), update the privacy policy if wording changes, and set the `lang` attribute from `localeTag()`. Do not ship a language until a native-speaker review of the text and every phoneme clip is done.
