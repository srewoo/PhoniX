# Product Brief: "Sprout Sounds" (working title) - Phonics for early readers

One shared TypeScript core; Android (Capacitor) + Chrome (MV3). Reference: PhonixQuest (9-15 yrs, dark, text-heavy, TTS letter names, ~40 placeholder lessons, key in bundle). We win by being pedagogically correct, calm, private and genuinely complete.

## 1. Users & personas
- **Primary: ages 4-7 (Pre-K to Grade 2), pre/early readers.** This is when systematic phonics is taught and where parents actively seek and pay for help. PhonixQuest's 9-15 band is a remediation niche with low intrinsic motivation. Secondary: 7-9 for advanced worlds (7-8) and catch-up learners.
- **Child personas:** Mia (4-5): pre-reader, taps/drags only, no reading of instructions, 5-minute sessions. Arjun (6-7): school-taught, wants quests and collecting, can read short words. Leo (8-9): struggling reader, needs age-neutral visuals (no "baby" look) and private progress.
- **Parent (buyer/co-pilot):** wants proof of progress, screen-time control, no ads/data harvesting. **Teacher/tutor:** wants sequence aligned to their scheme, a printable "sounds mastered" report (v2).
- Chrome extension framing: a desktop/Chromebook "Sound Break" companion for school and home laptops, same progress, no tab-scraping or page reading in MVP.

## 2. Curriculum scope and sequence
Systematic synthetic phonics, pure phonemes (no added "uh"), blending-first. Order blends Jolly Phonics/Letters and Sounds with UFLI-style review. Content is JSON data, authored once, with US/UK variants (e.g. "r-controlled" and rhotic vowel audio differ).

| World | Content | Units |
|---|---|---|
| 1. Meadow of Sounds | s a t p i n, m d g o c k, ck e u r h b f l; oral blending/segmenting | 10 |
| 2. Blend Brook | CVC blending and segmenting, short vowels, word chains (sat-sit-sip); first tricky words (the, I, to, no, go) | 8 |
| 3. Digraph Dunes | sh ch th(2) ng qu, ff ll ss zz; CVCC / CCVC blends (st, bl, nd, mp) | 9 |
| 4. Magic E Meadow | split digraphs a-e i-e o-e u-e e-e; long vowels in open syllables | 7 |
| 5. Vowel Team Forest | ai ay, ee ea, oa ow, igh ie y, oo(2) ew ue, ar or, ur er ir, ou ow, oi oy, air ear are | 14 |
| 6. Spelling Switch City | alternative spellings (c/s/k, g/j, ph, wr, kn, tch/dge, ough set), soft c/g, schwa | 10 |
| 7. Word Builder Castle | compound words, prefixes (un re pre dis), suffixes (-ing -ed -s/es -er -est -ly -ful -less), syllable types, multisyllable chunking (VCCV, V/CV) | 10 |
| 8. Story Skyline | decodable sentences and short decodable books (fluency), high-frequency/tricky words woven through all worlds | 8 (+ ~12 books) |

About 76 units. Rule: every unit has unique words, a unique game mix and a mastery gate. No placeholders ship; a world ships only when 100% authored. Tricky words are taught as "heart words" (decode the regular part, mark the irregular part).

## 3. Lesson loop and mini-games
**Loop (5-8 min):** (1) Warm-up review of 3 spaced-repetition items, (2) Meet the sound (mouth video/illustration, true phoneme, key word), (3) Two games (one recognition, one blending/decoding), (4) Mastery check (4-5 items, no fail state), (5) Reward and companion moment, then a soft "come back tomorrow" stop.

| # | Game | Skill | Mic? |
|---|---|---|---|
| 1 | Sound Pop: hear a phoneme, tap the matching bubble | phoneme/grapheme recognition | No |
| 2 | Sound Slide: drag sounds together on a caterpillar to blend (/c/-/a/-/t/) | blending | No |
| 3 | Tap & Count: tap a stepping stone per phoneme for a spoken word, then place letters | segmenting, GPM | No |
| 4 | Build-a-Word: drag graphemes into Elkonin boxes from a picture | encoding, GPM | No |
| 5 | Magic E Wand: wave e at a word to transform it (cap to cape) | split digraphs, decoding | No |
| 6 | Word Fishing: catch real words, release nonsense words | decoding, pseudo-words | No |
| 7 | Sentence Train: tap words as the train reads aloud; fill a gap with the correct decodable word | fluency, comprehension | No |
| 8 | Odd Sound Out / Rhyme Pond | phonemic awareness (listening) | No |
| 9 | Say It (optional): child says the sound; on-device check, always accepts "tried" | production, fluency | Yes, optional |
| 10 | Syllable Snap: split and chunk long words with a scissor tap | multisyllable | No |

MVP is fully playable with no microphone.

## 4. Retention and gamification (healthy)
- **Daily goal:** one "adventure" (about 5 min); parent can set 1-3.
- **Gentle streaks:** "days you visited the meadow" shown as growing flowers, never a flame. Auto streak freeze (2 per week, free), missed days are just "welcome back", never lost progress.
- **Companion:** an egg that hatches into a pet; learning feeds and grows it. Collectibles are cosmetic and earned only by play; each is deterministic (you see what you earn).
- **World map:** one clear next node, calm path, no countdown timers.
- **Reward cadence:** micro (sparkle and sound each correct), unit (sticker), world (new pet habitat and a decodable storybook).
- **Spaced repetition:** per-grapheme Leitner/FSRS-lite score on-device. Wrong answers re-queue after 1 day, 3 days, 7 days; warm-up always pulls weakest sounds. Parent view lists "sounds to revisit".
- **AVOID:** loot boxes and gacha, guilt or loss-framed notifications ("your pet is sad"), ads, pay-to-win or paid hearts/lives, infinite scroll or autoplay chains, fake urgency, leaderboards against strangers, social comparison, forced sharing, dark-pattern upsells (no purchase UI reachable by the child).

## 5. Audio/visual direction
- **Palette:** warm off-white and pastel sage, sky, butter, blush; one soft coral accent for CTAs. Never pure black or saturated primaries; contrast 4.5:1 for letters (AA); large rounded sans (dyslexia-friendly, single-storey a/g letterforms for early readers); letters always big and uncluttered.
- **Music:** gentle looping instrumental per world, off at 40% default, one-tap mute, auto-ducks under speech, no music on the mastery check. SFX are soft chimes, with no buzzers or fail sounds.
- **Voice (recommendation): pre-recorded studio phoneme audio** (one professional voice per accent, US and UK), about 44 phonemes, plus words, sentences, and praise lines; shipped as compressed bundled assets (est. under 30 MB). Reason: on-device TTS cannot produce clean isolated phonemes (the reference's core flaw), varies by device and cannot be QA'd. Neural TTS is allowed only for authoring drafts, never shipped without human review. Bundle via the same assets in Android and extension, offline.

## 6. Privacy and safety
- Offline-first, local storage (IndexedDB), no child account, no login, no email. Optional parent-owned export or sync is v2 and parent-authenticated.
- COPPA/GDPR-K/UK Children's Code by design: data minimisation, no persistent identifiers, no third-party analytics or ad SDKs on child data; only aggregate, anonymous, opt-in crash reporting self-hosted or privacy-first. Every network call listed in a public data inventory.
- Parent gate (hold-to-confirm or adult-level maths) in front of settings, purchases, links out. No LLM or cloud API calls from the client, ever; no keys in the bundle.
- Android: Designed for Families, target "Kids" category, no ads SDKs. Chrome: minimal permissions (storage, alarms only), no host permissions, no remote code, no page reading.
- **Speech recognition in MVP: no.** Accuracy on 4-7-year-old voices and isolated phonemes is poor, false negatives frustrate kids, and cloud ASR breaks the privacy promise. Revisit in v2 with on-device models behind a lenient "encourage, never fail" design. *Update (v0.2.0): built as an opt-in, grown-up-enabled "Read it to me" check using Chrome's on-device recognition only (never cloud), counts only, never scored; see README.*

## 7. Parent area (gated)
Progress: sounds mastered per world, "to revisit" list, time on task, 7-day activity. Settings: daily session timer with gentle wind-down (not hard cut mid-lesson), sound/music sliders, accent US/UK, daily goal, reset progress, delete all data, multiple child profiles (name and avatar only). Printable weekly summary (v2).

## 8. Prioritised scope
**MVP (must):** Worlds 1-4 fully authored (34 units), games 1-6 and 8, recorded phoneme audio (US+UK), world map, daily goal, gentle streak with freeze, companion pet and sticker book, spaced repetition, parent gate and dashboard, timer, offline, Android build and Chrome extension (new-tab and popup "5-minute adventure", shared storage per surface). Update: the extension now opens in a full browser tab on toolbar click; the popup is superseded.
**v2:** Worlds 5-6, games 7, 9 (opt-in mic), 10, decodable storybooks, cross-device parent sync, teacher report, additional accents, placement quiz that skips known sounds.
**Later:** Worlds 7-8 completion, Spanish/other languages, classroom mode, iOS.

**Success metrics:** D1 >= 40%, D7 >= 20% (kids' apps median is far lower, target honestly); sessions/week >= 4; lessons per session 1.5-2.5; mastery rate (units passed at >=80% within 2 attempts) >= 75%; review-item retention at 7 days >= 80%; parent-reported "learning" survey; guardrail: median session <= 10 min and zero child-data egress. Measured locally and via opt-in, parent-consented aggregates only.

## 9. Open questions for the founder
1. Primary market and accent: US (UFLI/OG) or UK (Letters and Sounds), which is launch default?
2. Business model: one-time paid unlock, subscription via parent gate, or free with a school edition? (No ads either way.)
3. Budget and source for professional phoneme recordings and illustration, or is a recorded voice by a speech-language specialist available?
4. Is the Chrome extension a distinct school/Chromebook channel or just a parity port; should it include page-based reading help later (which would add privacy risk)?
5. Is 9-15 remediation still a business goal, which would need a separate skin and content?
