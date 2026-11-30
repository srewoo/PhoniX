# antislop Delivery Gate: PhoniX v1

Design Read: Reading this as: a calm playful phonics app for children aged 4 to 12, in a warm pastel storybook style, dial ENERGY 2 / RHYTHM 2 / MOTION 2

Direction source: `DESIGN.md` (owner answers from brainstorming). Checked against the built web app (`npm run build:web`, served by `vite preview`).

## One-line reasons (R-31)

- Colour: the cream, peach, butter, mint, cocoa palette is the owner's choice in `DESIGN.md`; coral is the single accent and marks only the main next action.
- Layout: one column of rounded cards on a cream page, because a child makes one decision per screen (play this unit, hear this sound, answer).
- Typography: Andika, bundled locally, was chosen because it is built for early literacy (single-storey a and g match handwriting); taught letters use `clamp(3rem, 14vw, 6rem)`.
- Spacing: a 4/8/12/16/24/32/48 step scale; larger tap targets (64px) at the Basic level for small hands.
- Cards: peach cards hold taught sounds, mint holds answers, butter holds hear-it buttons; radius 16 to 20px, never full pills except round answer bubbles that stand for sounds.
- Illustrations: one original owl SVG in the palette (the companion named in `DESIGN.md`); no stock illustration.
- Icons: none from an icon set; the owl and plain text labels only. Word pictures are emoji, labelled "interim pictures until illustrations".

## Honest placeholders

- Extension icons: "Placeholder icons" (`apps/extension/icons/README.md`).
- Emoji word pictures: interim pictures until illustrations exist.
- Draft audio: all clips are machine-generated; 94 phoneme clips need studio re-recording first (`packages/audio/DRAFT_AUDIO.md`).
- Web favicon: none yet (empty `data:,` icon).

## Evidence run on this build

| Check | Result |
| --- | --- |
| `npm run typecheck` | pass, no errors |
| `npm test` | 52 files, 275 tests pass |
| `npm run coverage` | all files 94.32% lines; core: learning 100, model 100, progress 100, util 98, curriculum 99.49 (all above 90) |
| `npm run e2e` | 16 passed (desktop and Pixel 7: a11y axe on onboarding, map, meet card; keyboard-only onboarding; first lesson with zero external requests and zero console errors; reload) |
| `npm run e2e:extension` | 1 passed (headed Chromium) |
| `npm audit --omit=dev` | found 0 vulnerabilities |
| Em dash grep over src, worlds, README, index.html, manifest | none outside two test files that assert the character is absent |
| Network-call grep | no literal `fetch(`, XMLHttpRequest or WebSocket; the only use of `fetch` is the same-origin clip loader in `AudioEngine.ts` |
| Full click-through at 1280px (`CLICKTHROUGH=1`) | passed, 0 external requests, 0 console errors |
| Full click-through at 400px | passed (run before the click-through assertions were tightened; the 1280px run includes them), 0 external requests, 0 console errors, 0 horizontal overflow on any DOM change |
| Lighthouse desktop | performance 100, accessibility 100, best practices 100, SEO 91, LCP 0.5 s, CLS 0 |
| Lighthouse mobile (4 runs, simulated slow 4G) | accessibility 100, best practices 100, LCP 2.0 to 2.3 s, CLS 0 to 0.076, performance 96 to 97 |

Contrast (cocoa `#3D2C2E`): on cream 12.46, peach 8.66, butter 10.30, mint 9.45, white 13.14, coral 4.45. Coral text is always 22px bold (`btn--primary`, large text, AA needs 3:1). Focus ring teal `#2F6F73` on cream 5.47, peach 3.80, butter 4.52, mint 4.15 (3:1 needed for the ring).

## Block 1: Hard Gate (all must be no)

- R-02 em dash: PASS (grep above; none in UI text, README or this file).
- R-03 overflow at mobile: PASS (400px full pass, in-page observer recorded none; screenshots spec asserts `scrollWidth <= clientWidth` at 400 and 1280). Two real overflows were found and fixed, see Fixes.
- R-17 statistics: PASS (no stats in UI; README states only counts taken from the code: 76 units, 8 worlds, 94 draft phoneme clips).
- R-18 testimonials: PASS (none).
- R-23 assets without instruction: PASS (owl is required by `DESIGN.md`; placeholders labelled above).
- R-24 nav to missing pages: PASS (no navbar; every nav control opens a screen that exists, shown in the click log).
- R-25 contrast: PASS (figures above; axe reports no violations on onboarding, map, meet card).
- R-26 dead controls: PASS (click log; every control produced a result).
- R-27 empty, loading, error states: PASS (loading "Opening your adventure"; `FailedScreen` with "Try again"; `ErrorBoundary` with "Back to the map"; memory garden notices when not enough words or already played; "No explorers yet"; diagnostics empty state and error alert; parent save errors via `role="alert"`). Not triggered in the browser: FailedScreen, ErrorBoundary, parent save error (covered by RTL tests).
- R-28 FAQ: PASS (none).
- R-32 keyboard and focus: PASS (e2e keyboard-only onboarding; global `:focus-visible` 4px ring; parent gate traps Tab and closes on Escape, verified in click log and RTL tests). Not covered by a browser keyboard test: lessons and games by keyboard alone (native buttons, RTL only).
- R-33 patched by script: PASS (all in source).
- R-34 theme toggle: PASS (none exists; single light theme).
- R-35 run and click-through: PARTIAL. Web app: PASS (full click-through below at 1280 and 400px; coverage stated in "Coverage"). Verified for the extension by `npm run e2e:extension` only: the app opens in a full tab, onboarding works, the Full screen button is visible and overlaps no other control, no horizontal overflow, progress is shared across tabs, zero external requests; the manifest requests zero permissions. NOT verified: a manual click-through of every extension control (left to a person: an agent cannot stand in for a hands-on pass), and the Android app (no SDK here, never built or run).
- R-36 fabricated claims: PARTIAL. Web and extension claims are backed by tests (no accounts, no analytics, zero external requests in e2e, local-only TTS voices, zero extension permissions). The Android claim (backups off) is only read from `AndroidManifest.xml` (`allowBackup="false"`); the Android app was never built or run, so it is unverified at runtime.
- R-37 direction: PASS (`DESIGN.md` plus Design Read above).
- R-38 fabricated content: PASS (sticker and badge lists come from the curriculum; empty slots say "not yet").

## Block 2: Purpose-Gate (all must be no)

- R-01 gradients/glows: PASS (no gradient anywhere in CSS).
- R-04 icons: PASS (no icon set; owl is the product mascot).
- R-06 mono, tracked caps, chosen typeface: PASS (Andika, reason written above; no mono, no uppercase tracking).
- R-07 background patterns: PASS (none).
- R-08 arrows on buttons: PASS (none).
- R-09 capsule badges: PASS (none; "(not yet)" on badges is a real state).
- R-10 glass: PASS (none).
- R-12 shadows: PASS (one: a 4px offset under the coral primary button, marks the main action).
- R-13 glow: PASS (none).
- R-14 identical cards: PASS (peach sound cards, mint answer bubbles, butter baskets, mint pads, car strips all differ in shape and job).
- R-19 motion: PASS (owl hop once on success, 120ms press scale, stone lift; no loops; `prefers-reduced-motion` shortens all to 0.01ms).
- R-22 generic illustrations: PASS (one original owl).

## Block 3: Liveliness (all must be yes)

- Dials explicit: PASS (ENERGY 2 / RHYTHM 2 / MOTION 2).
- Output matches dials: PASS (calm, few moving parts; screens vary between map, card, game, reward, so rhythm is not one template).
- One focal point per screen: PASS (screenshots: coral action or the large letter).
- Structural whitespace: PASS (screenshots).
- One deliberate accent: PASS (one coral `variant="primary"` button rendered per screen; the memory garden start screen has coral "Play on my own" and a mint second option).
- Identity motif: PASS (the owl, cocoa outlines, rounded cards).
- Design Read declared: PASS.

## Block 4: Craftsmanship (all must be no)

- C-1 AI default only: PASS (each decision traced to `DESIGN.md` or a child-use reason above).
- C-2 inert elements: PASS (click log).
- C-3 template-filler sections: PASS (every screen serves a lesson step).
- C-4 breaks in state/breakpoint/no mouse: PARTIAL (web: 400 and 1280 passes, keyboard onboarding; extension full-tab layout checked by e2e only; Android never run; see "Not exercised").
- C-5 fabricated claims: PASS.
- R-05 AI template layout: PASS.
- R-11 all pill-shaped: PASS (radii 12 to 20px; circles only for sound bubbles and map dots).
- R-15 generic CTAs: PASS ("Start my adventure", "I am ready to play", "Back to the map", "Slide the sounds together").
- R-16 buzzwords: PASS (none).
- R-20 generic if renamed: PASS (owl, magic e wand, stepping stones are specific to phonics).
- R-21 forced dark / deferred toggle: PASS (light only by owner direction; no toggle required).
- R-29 palette: PASS (4 pastels plus coral plus cocoa, from `DESIGN.md`; teal focus ring is a utility colour).
- R-30 clone of a known product: PASS.
- R-31 reasons writable: PASS (section above).

## UI checklist (antislop-ui)

All yes: palette from `DESIGN.md`; accent only on the key action; no decorative emoji in headings, buttons or bullets (emoji appear only as word pictures); layout varies; no pill above H1; every control has behaviour; motion minimal and purposeful; no status dots without state; numbers are real; name field empty by default; empty/loading/error states name cause and next step; holds at 400 and 1280, and keyboard onboarding passes. Tested only at 400 and 1280 px widths, one theme.

## Fixes made during the gate

1. Level tabs on the map were cut off at 400px ("Ba...", "Intermedia..."). Fixed in `packages/ui/src/screens/WorldMap.css` (no ellipsis, 1rem text, smaller padding).
2. Meet card for `a_e` showed the example word "rain" (the phoneme's stock example). `MeetCard.tsx` now prefers a word from the unit that uses the grapheme (shows "cake").
3. Sound Pop bubble letters were 28px; raised to `clamp(2.5rem, 10vw, 3.5rem)` in `OptionGrid.css` (taught letters are meant to be very large).
4. `npm audit --omit=dev` reported a high zod advisory (zod 3.25.76). Upgraded `zod` to 4.6.7 in core and audio, updated `z.record` calls (schema.ts, manifest.ts). Audit now reports 0.
5. The zod 4 upgrade logged a CSP console error (it probes `new Function`). Added `packages/core/src/zodConfig.ts` (`z.config({ jitless: true })`, imported first by the core barrel) and the same call in `packages/audio/src/manifest.ts`. Console errors are 0.
6. Build-a-word answer slots overflowed a 400px screen with 5 or 6 sounds (+48px and +136px). `games.css` now wraps, uses 52px slots below 600px and a fluid font size.
7. `apps/web/index.html`: `favicon.ico` 404 was a console error in Lighthouse; added an empty `data:,` icon and a meta description (best practices 96 to 100, SEO 82 to 91).

## Coverage of the click-through (exact)

Units played end to end in the browser (meet card, both games, check, reward): Basic 13 of 27, Intermediate 8 of 31, Advanced 11 of 18 (the first units of each level in order, which includes worlds 1, 4 and 7 in full and the first unit of worlds 2, 5 and 8 as reached). The remaining units were not played; they use the same ten game components, which were each played at least once, but their own word lists and sentences were not exercised in the browser (the curriculum validator and unit tests cover content).

## Not exercised in a real browser (stated plainly)

- Rest screen (session time limit reached): needs a real 10 minute wait; RTL tests only.
- FailedScreen, ErrorBoundary screen and parent "could not save" alerts: need injected failures; RTL tests only.
- Diagnostics "Clear this list": the button only renders when entries exist and none were recorded, so it was not clicked.
- Real sound quality: the harness plays clips 8x faster to keep the pass short (pacing only); audio output was not listened to.
- Keyboard-only play of lessons and games (only onboarding is keyboard-tested in a browser).
- Chrome extension manual click-through: only `npm run e2e:extension` was run; no manual pass is claimed.
- Android: not built here.
- Known open points: phoneme clips are about 3 seconds long each (draft audio, includes trailing silence), which makes sound-by-sound steps slow; the single JS chunk is about 620 kB (165 kB gzip), of which the audio manifest is about 245 kB source; one flaky failure of the phone e2e radio check was seen once; the helper now clicks and asserts `toBeChecked()`, and `npm run e2e` passed 3 of 3 runs afterwards.

## Click-through log, 1280px viewport (`apps/web/e2e/clickthrough.spec.ts`)

Onboarding owl radio "Peach Owl" -> selected
Onboarding owl radio "Butter Owl" -> selected
Onboarding owl radio "Mint Owl" -> selected
Onboarding owl radio "Coral Owl" -> selected
Onboarding level radio "Intermediate" -> selected
Onboarding level radio "Advanced" -> selected
Onboarding level radio "Basic" -> selected
Onboarding "Not sure? Try a two minute sound check" -> placement; "Hear the sound" and answer buttons work; "Use <level>" -> back to onboarding with level suggested
Onboarding name field -> accepts text (max 20)
Start my adventure -> creates profile, shows map
Map tab "Intermediate" -> selected, shows that level's worlds
Map tab "Advanced" -> selected, shows that level's worlds
Map tab "Basic" -> selected, shows that level's worlds
Basic: Play s a t p -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Map finished-unit dot "s a t p, N stars, play again" -> reopens the unit; "Back to the map (lesson)" -> map
Back to the map (mid-lesson, after the meet card) then reopening the unit -> resumes at the saved step (step 3 of 5), not the meet card
Basic: Play i n -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play m d -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play g o -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play c k -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play ck e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play u r -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play h b -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play f l ff ll ss -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Vowel review -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short a words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short i words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short o words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic world 1 complete
Storybook: "Read this page to me" and tapping a word -> play audio, no error
Storybook "Previous page" (after Next page) -> goes back one page
Storybook Next page (to last page) and "The end" -> back to sticker book
Sticker book "Back to the map" -> map
Wardrobe checkboxes -> toggle on and off
Wardrobe "Back to the map" -> map
Map "Garden" -> garden screen; "Back to the map" -> map
Memory garden "Play on my own" and card taps -> cards flip; matched pairs: 12 of 12 cards (status: finished message shown)
Intermediate: Play a_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play i_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play o_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play u_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play e_e and open e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play Open o and i -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play Magic E review -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play ai ay -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Compound words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play un re -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play pre dis -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play s and es -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ing -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ed -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play er and est -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ly ful less -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Closed and open beats -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Long words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play At the pond -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Games exercised in the real browser: build-a-word, magic-wand, options, rhyme-pond, sentence-train, sorting-baskets, sound-slide, stepping-stones, syllable-chop, word-fishing
Audio helper controls (Hear what to do, Hear the word or sound, Hear it again, Read it to me, word cards, rhyme pond Hear) clicked: 190 distinct controls across 10 game kinds, no error
Map "Switch explorer" -> profile picker; "Add an explorer" -> onboarding; start -> second profile map
Profile picker card "Tester" -> selects that explorer (map)
Picker "Grown-ups" -> parent gate; Escape closes it
Parent gate "Back" -> closes it
Parent gate short press on hold button -> does nothing (needs 2 seconds)
Parent gate hold 2 seconds then correct times-table answer -> parent area
Parent tab "Progress" -> opens its panel
Parent tab "Settings" -> opens its panel
Settings: accent radios, daily goal radio, session limit select, music and effects sliders -> all accept changes, no error shown
Parent tab "Explorers" -> opens its panel
Explorers "Delete Second" then "Keep" -> keeps the explorer
Explorers "Delete Second" then "Yes, delete" -> explorer removed
Parent tab "Privacy" -> opens its panel
Privacy "Delete all data" then "Keep my data" -> nothing deleted
Parent tab "Diagnostics" -> opens its panel
Diagnostics -> empty state "No problems recorded" (no sound or storage failure during the whole pass); "Clear this list" is only rendered when there are entries, so it was NOT clicked
Privacy "Delete all data" then "Yes, delete everything" -> all data removed
After delete-all the app returns to onboarding
Horizontal overflow check at 1280px viewport, every DOM change of the whole pass: none

External requests: 0

Console errors: 0



## Click-through log, 400px viewport

Onboarding owl radio "Peach Owl" -> selected
Onboarding owl radio "Butter Owl" -> selected
Onboarding owl radio "Mint Owl" -> selected
Onboarding owl radio "Coral Owl" -> selected
Onboarding level radio "Intermediate" -> selected
Onboarding level radio "Advanced" -> selected
Onboarding level radio "Basic" -> selected
Onboarding "Not sure? Try a two minute sound check" -> placement; "Hear the sound" and answer buttons work; "Use <level>" -> back to onboarding with level suggested
Onboarding name field -> accepts text (max 20)
Start my adventure -> creates profile, shows map
Map tab "Intermediate" -> selected, shows that level's worlds
Map tab "Advanced" -> selected, shows that level's worlds
Map tab "Basic" -> selected, shows that level's worlds
Basic: Play s a t p -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Map finished-unit dot "s a t p, N stars, play again" -> reopens the unit; "Back to the map (lesson)" -> map
Back to the map (mid-lesson) then reopening the unit -> lesson screen shows again (resume step visible: later step)
Basic: Play i n -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play m d -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play g o -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play c k -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play ck e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play u r -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play h b -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play f l ff ll ss -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Vowel review -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short a words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short i words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic: Play Short o words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Basic world 1 complete
Storybook: "Read this page to me" and tapping a word -> play audio, no error
Storybook Next page (to last page) and "The end" -> back to sticker book
Sticker book "Back to the map" -> map
Wardrobe checkboxes -> toggle on and off
Wardrobe "Back to the map" -> map
Map "Garden" -> garden screen; "Back to the map" -> map
Memory garden "Play on my own" and card taps -> cards flip; matched pairs: 12 of 12 cards (status: finished message shown)
Intermediate: Play a_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play i_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play o_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play u_e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play e_e and open e -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play Open o and i -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play Magic E review -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Intermediate: Play ai ay -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Compound words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play un re -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play pre dis -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play s and es -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ing -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ed -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play er and est -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play ly ful less -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Closed and open beats -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play Long words -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Advanced: Play At the pond -> played whole lesson (meet card buttons, games, check), reward screen, back to map
Games exercised in the real browser: build-a-word, magic-wand, options, rhyme-pond, sentence-train, sorting-baskets, sound-slide, stepping-stones, syllable-chop, word-fishing
Audio helper controls (Hear what to do, Hear the word or sound, Hear it again, Read it to me, word cards, rhyme pond Hear) clicked: 189 distinct controls across 10 game kinds, no error
Map "Switch explorer" -> profile picker; "Add an explorer" -> onboarding; start -> second profile map
Profile picker card "Tester" -> selects that explorer (map)
Picker "Grown-ups" -> parent gate; Escape closes it
Parent gate "Back" -> closes it
Parent gate short press on hold button -> does nothing (needs 2 seconds)
Parent gate hold 2 seconds then correct times-table answer -> parent area
Parent tab "Progress" -> opens its panel
Parent tab "Settings" -> opens its panel
Settings: accent radios, daily goal radio, session limit select, music and effects sliders -> all accept changes, no error shown
Parent tab "Explorers" -> opens its panel
Explorers "Delete Second" then "Keep" -> keeps the explorer
Explorers "Delete Second" then "Yes, delete" -> explorer removed
Parent tab "Privacy" -> opens its panel
Privacy "Delete all data" then "Keep my data" -> nothing deleted
Parent tab "Diagnostics" -> opens its panel
Diagnostics -> empty state "No problems recorded" (no sound or storage failure during the whole pass); "Clear this list" is only rendered when there are entries, so it was NOT clicked
Privacy "Delete all data" then "Yes, delete everything" -> all data removed
After delete-all the app returns to onboarding
Horizontal overflow check at 400px viewport, every DOM change of the whole pass: none

External requests: 0

Console errors: 0

