# PhoniX: Design Spec

Date: 2026-11-30
Status: Draft for owner review
Inputs: owner Q&A, PM brief (`docs/product/pm-brief.md`), reference app analysis (alfredang/PhonixQuest), `DESIGN.md`.

## 1. Summary

PhoniX teaches children aged 4 to 12 basic, intermediate and advanced phonics through short daily adventures, mini-games and a growing owl companion. It ships as an **Android app** and a **Chrome extension** built from **one shared TypeScript codebase**. It is offline-first, has no accounts, no ads, no network calls and no child data leaving the device.

## 2. Goals and non-goals

**Goals**
- Pedagogically correct: true phoneme audio (not letter names), systematic synthetic phonics order, mastery plus spaced review.
- Complete: all 8 worlds (~76 units) authored at launch. Build fails on any incomplete unit. No placeholder lessons.
- Engaging and healthy: kids return daily because it is fun and short, not because of guilt mechanics.
- Calm, warm, playful look and soft sound per `DESIGN.md`.
- Same experience and same release cadence on Android and Chrome.

**Non-goals (v1)**
- Speech recognition / pronunciation grading (privacy + poor accuracy on child voices). Architecture leaves a slot.
- Cloud sync, accounts, teacher dashboards, payments, iOS, other languages.
- LLM features of any kind.

## 3. Users

- **Children 4 to 12**, who pick a level themselves: **Basic**, **Intermediate**, **Advanced**. Any child can switch level at any time. An optional 2-minute placement check suggests a starting world.
- **Parent** (behind a parent gate): progress view, accent (US/UK), daily goal, session timer, sound levels, child profiles, delete data.

Age adaptation:
- Basic: voice-first, every instruction spoken + icon, no reading required, tap targets >= 64px.
- Intermediate: short spoken + written instructions.
- Advanced: written instructions with optional audio, less decorative feedback. (Optional timed fluency rounds moved to v2.)

## 4. Curriculum

Systematic synthetic phonics. Order follows Jolly Phonics / Letters and Sounds for early phases with UFLI-style cumulative review. Tricky words are taught as "heart words" (decode the regular part, mark the irregular part). US/UK variants are per-unit overrides (audio, some words, r-controlled vowels, spellings like colour/color).

| Level | World | Content | Units |
|---|---|---|---|
| Basic | 1. Meadow of Sounds | s a t p i n, m d g o c k, ck e u r h b f l; oral blending | 10 |
| Basic | 2. Blend Brook | CVC blending/segmenting, word chains, first heart words | 8 |
| Basic | 3. Digraph Dunes | sh ch th ng qu, ff ll ss zz, CVCC/CCVC blends | 9 |
| Intermediate | 4. Magic E Meadow | a_e i_e o_e u_e e_e, open-syllable long vowels | 7 |
| Intermediate | 5. Vowel Team Forest | ai ay ee ea oa ow igh ie oo ew ue ar or ur er ir ou oi oy air ear are | 14 |
| Intermediate | 6. Spelling Switch City | alternative spellings, soft c/g, ph wr kn tch dge, schwa | 10 |
| Advanced | 7. Word Builder Castle | compounds, prefixes, suffixes, syllable types, multisyllable chunking | 10 |
| Advanced | 8. Story Skyline | decodable sentences and short decodable books, fluency | 8 |

Total: 76 units. Each unit has: focus graphemes, >= 8 decodable words (each with picture key or sentence for Advanced), >= 4 distractors, 2 assigned games, a 5-item check, heart words where relevant.

**Content format:** JSON per world in `packages/content`, validated by a zod schema at build and in tests. A world with any missing field, unknown grapheme, word not decodable from graphemes taught so far, or missing audio key fails the build.

## 5. Lesson loop (5 to 8 minutes)

1. **Warm-up:** 3 review items from the spaced-repetition queue (weakest first).
2. **Meet it:** large grapheme card, true phoneme audio, mouth-shape illustration, key word + picture. Intermediate/Advanced: pattern or rule card ("a_e says /ay/").
3. **Play:** 2 mini-games (one recognition, one blending/decoding/encoding).
4. **Check:** 5 items, no fail state. Wrong answer replays audio and re-offers. >= 80% marks the unit mastered; below that the next unit still unlocks and missed items enter review.
5. **Reward:** stars, sticker, owl moment, gentle "see you tomorrow".

## 6. Mini-games (all playable without a microphone)

| Game | Skill | Levels |
|---|---|---|
| Sound Pop | grapheme to phoneme recognition | B, I |
| Sound Slide | blending | B, I |
| Stepping Stones | segmenting | B, I |
| Build-a-Word (sound boxes) | encoding / spelling | all |
| Magic Wand (add e / suffix) | split digraphs, morphology | I, A |
| Word Fishing (real vs nonsense) | decoding | all |
| Rhyme Pond / Odd One Out | phonemic awareness | B |
| Sorting Baskets | alternative spellings | I, A |
| Syllable Chop | multisyllable | A |
| Sentence Train | fluency, comprehension | I, A |

Enhancements adopted from reviewing alfredang/ai4kids (offline parts only, ideas not code or assets; that repo has no licence):
- **Minimal-pair distractors:** "hear the word, pick it" items choose distractors that differ by one grapheme (ship / chip / sip), which trains real sound discrimination instead of guessing.
- **Blend by ear in Basic:** Sound Slide on Basic level offers picture options so pre-readers decode by listening.
- **Sound on placement:** Build-a-Word plays each grapheme's phoneme as its tile lands; silent graphemes play nothing.
- **Owl's Memory Garden (bonus, 11th game):** a word-card to picture-card memory match using words the child has already learned. Unlocked once the daily goal is met, one board per day (bounded, not an endless loop). Optional "play together" mode: two players take turns on one device, scores per player, no network.
- **Milestone badges:** a small fixed set (first world finished, 7 garden days, 50 words read, every game tried), shown in the sticker book. No leaderboard.

Each game is a React component implementing one `GameModule` interface: `{ id, skills, levels, buildRound(unit, rng): Round, Component }`. Rounds are generated from unit data with a seeded RNG so tests are deterministic.

## 7. Spaced repetition

- Each grapheme/pattern per profile has a Leitner box 1 to 5; intervals 1, 2, 4, 7, 14 days.
- Correct: box + 1. Wrong: box 1. Due items feed warm-ups; the parent view lists "sounds to revisit".
- Pure functions in `core`, fully unit-tested with an injected clock.

## 8. Gamification and retention

- **Daily adventure:** one lesson is the daily goal (parent can set 1 to 3).
- **Garden streak:** each day played grows a plant. 2 automatic free skip days per week. Missed days: "welcome back", no loss of progress or items.
- **Owl companion:** the child picks the owl's colour at first launch (an egg-hatching intro is v2). Lessons unlock cosmetic items (hats, scarves, perches). Every reward is shown in advance. No randomness.
- **Sticker book:** one sticker per unit, a page per world. Completing a world unlocks a decodable storybook.
- **World map:** one path per level, one highlighted next node; completed nodes grow on the map.
- **Banned:** ads, child-reachable purchases, loot boxes, timers/countdowns on the map, loss/guilt framing, leaderboards, child-facing notifications, infinite play loops.

## 9. Audio

- **Manifest** (`packages/audio/manifest.json`): key to file per accent, with `status: draft | studio`. Keys: `phoneme.<id>`, `word.<word>`, `sentence.<id>`, `praise.<n>`, `instruction.<id>`, `music.<world>`, `sfx.<name>`.
- **Draft generation now:** a build-time Node script (`scripts/generate-audio`) uses macOS `say` with an en-US and an en-GB voice to render words, sentences, praise and instructions, and phoneme input mode for draft phonemes, encoded to AAC via `afconvert`. All generated files are marked `draft`.
- **Studio swap later:** dropping a recorded file with the same key and setting `status: studio` replaces it. A report lists every remaining `draft` phoneme so the owner knows what to record (~44 phonemes x 2 accents).
- **Slow, clean phonemes:** draft phonemes are rendered slower at generation time (`say -r 110`) rather than slowed at runtime, so pitch is untouched on every device.
- **No clipped first sounds:** all clips for a lesson are fetched and decoded before the lesson starts (the lesson shows a loading state meanwhile).
- **One voice at a time:** playing a phoneme stops any in-flight voice clip or device TTS first; `play()` resolves when the clip actually ends, so blend sequences time their pauses from real silence.
- **Playback:** a small `AudioEngine` on Web Audio API with three buses (voice, sfx, music). Music ducks to 20% while voice plays. Missing word clip falls back to device TTS; missing phoneme falls back to a visual-only cue and logs locally (never device TTS for phonemes, since that is the reference app's core flaw).
- **Music:** soft royalty-free or self-produced acoustic loops (licence recorded in `packages/audio/LICENSES.md`). If none are sourced before release, music is off and the toggle is hidden (no dead control).

## 10. Architecture

```
packages/
  core/        pure TS, no DOM: schemas (zod), lesson engine, SRS, streak/pet/sticker rules,
               storage interface, seeded RNG, clock interface
  content/     8 world JSON files + US/UK overrides + validation tests
  audio/       manifest, generated + studio clips, generator script
  ui/          React 18 components, 10 game modules, design tokens from DESIGN.md,
               AudioEngine, owl SVG, screens (profile picker, map, lesson, garden, sticker book, parent area)
apps/
  android/     Capacitor shell; assets bundled in APK; hardware back button mapped to app navigation
  extension/   Chrome MV3: toolbar click opens PhoniX in a full browser tab (focuses it if already open); optional full-screen toggle; zero permissions
```

- **Tooling:** pnpm workspaces, TypeScript strict, Vite, Vitest, React Testing Library, Playwright. State with Zustand. Storage with Dexie (IndexedDB).
- **Storage:** IndexedDB works in Capacitor WebView and in extension pages (all extension tabs share the extension origin, so they share progress). `core` depends only on a `ProgressStore` interface; the Dexie adapter lives in `ui`.
- **Data model:**
  - `Household { accent: 'us'|'uk', dailyGoal: 1|2|3, sessionMinutes: number|null, musicVolume, sfxVolume, parentGateSeed }`
  - `Profile { id, name, owlColour, level: 'basic'|'intermediate'|'advanced', createdAt }`
  - `UnitResult { profileId, unitId, bestScore, attempts, masteredAt|null }`
  - `SrsItem { profileId, itemId, box, dueAt }`
  - `Streak { profileId, days: ISODate[], freezesUsedThisWeek }`
  - `Inventory { profileId, stickers: unitId[], owlItems: itemId[], equipped }`
- **Resilience:** every write goes through a versioned schema; a snapshot of the last valid state is kept; corrupt reads restore the snapshot. Schema migrations are versioned and tested.

## 11. Privacy, security, compliance

- No network requests at runtime. CSP `default-src 'self'` in both shells; no remote code, no `eval`.
- No accounts, no identifiers, no analytics or ad SDKs. Child name is local only and optional (owl-colour avatar works without a name).
- Parent gate (hold + simple adult maths) before parent area and any external link.
- Chrome extension: no permissions requested; no host permissions; no content scripts.
- Android: targets Google Play Families policy; no ads SDK; no INTERNET permission needed at runtime.
- "Delete all data" clears IndexedDB fully.
- Privacy policy page bundled in the app describing exactly this.

## 12. Error handling

- Missing audio: fallbacks per section 9, logged to a local ring buffer visible in parent area "diagnostics".
- Storage failure: in-memory mode for the session with a calm parent-visible notice; the child can keep playing.
- Global React error boundary: friendly "the owl is tidying up" screen with a "back to map" button; error recorded locally.

## 13. Testing

- `core`: unit tests for lesson engine, SRS, streak (including freezes and week boundaries), rewards, migrations. Target >= 90% line coverage.
- `content`: schema validation, decodability check (each word only uses graphemes taught up to that unit plus heart words), audio key presence per accent.
- `ui`: RTL tests per game module (round generation, correct/incorrect paths, keyboard operation), screen state tests (empty/loading/error).
- E2E: Playwright on web build (first launch to unit 1 complete), Playwright with the unpacked extension (two app tabs share progress).
- Accessibility: axe checks in E2E, keyboard-only lesson completion, contrast checks for palette tokens.
- Android: manual smoke on emulator once the Android SDK is installed.

## 14. Deliberate deviations from global engineering rules

- **No Kafka usage events and no microservices:** the product is offline-only for children; emitting activity data would break COPPA/GDPR-K and the privacy promise. There is no backend.
- **Auth/DB/Redis/queue checklist sections:** not applicable (no server). Parent gate is a UX safeguard, not authentication.
- **Observability:** local-only diagnostics instead of Sentry, for the same privacy reason.

## 15. Delivery phases (one plan, built in order)

1. Monorepo scaffold, tooling, design tokens, `core` engine + tests.
2. Content schema + all 8 worlds authored + validation tests.
3. Audio pipeline + draft clip generation (US + UK).
4. UI shell: profiles, map, lesson loop, rewards, parent area.
5. 10 game modules.
6. Chrome extension packaging + E2E.
7. Capacitor Android project + build docs (APK build requires Android SDK on the machine).
8. Antislop Delivery Gate + accessibility + full verification.

## 16. Open items (owner)

- Studio recordings of ~44 phonemes x 2 accents (draft clips ship until then).
- Final owl and logo art (simple original SVG owl ships in v1; R-23 placeholder label for the logo: wordmark "PhoniX" in Andika until a logo is commissioned).
- Music licensing source. (v1 ships an original generative "music box": soft pentatonic notes synthesised on-device with Web Audio, one scale per world, so there is gentle music with no licensing; recorded loops can replace it later.)
- Mouth-shape illustrations for the Meet card: v1 shows the grapheme, its sound, the key word and its picture; a `mouth` image slot is reserved and filled when illustrations are commissioned.
- Android SDK install on the build machine to produce the APK.
