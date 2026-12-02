# PhoniX UX review: the first-time child's view

Date: 2026-12-01
Reviewer role: UI/UX researcher, children's educational apps and early-literacy pedagogy
Build reviewed: `npm run build:web`, served with `vite preview` on port 4317, driven with Playwright (Chromium) at 400x850 (Android approximation) and 1280x800 (extension tab approximation).
Method: three personas walked through in character, plus the grown-up path. Audio was judged from code, from an instrumented log of every clip that actually started playing, and from the clip files themselves (amplitude envelopes and a local, offline Whisper transcription of a sample of clips). No source code was changed.

---

## 1. Verdict

PhoniX has a sound skeleton: a sensible synthetic-phonics sequence (s a t p, i n, then CVC, digraphs, magic e, vowel teams, morphology), short lessons, no fail states, calm visuals and no manipulative mechanics. As shipped, though, it cannot teach a child phonics, because **every phoneme clip says the wrong thing**: the draft generator's `[[inpt PHON]]` command was not honoured by the macOS voices, so the clip for /t/ is spoken as roughly "input phon, tee, input text" (letter name plus command words), and vowels come out as "one A E" and the like. On top of that, a child who cannot read meets text-only buttons on almost every screen, wrong answers are never corrected (the child just retries until something works), the blending game says the word for the child before asking them to pick it, and heart words are in the data but never taught. For a 7 to 11 year old who can read the instructions the games are usable and respectful, but several mechanics can be passed by visual matching instead of decoding.

| Dimension | Score /10 |
|---|---|
| First-time-kid clarity | 3 |
| Phonics teaching quality (as shipped, with current audio) | 2 |
| Phonics teaching quality (design intent, if the audio were fixed) | 5 |
| Engagement | 5 |
| Age-range fit, 4 to 6 | 2 |
| Age-range fit, 7 to 9 | 5 |
| Age-range fit, 10 to 12 | 5 |

---

## Screenshot index

All screenshots are in `/private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/`. Full paths:

| Id | Screen | Path |
|---|---|---|
| S1 | Onboarding, phone, first load | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-01-onboarding-first-load.png |
| S2 | Map, phone, first visit | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-03-map-first.png |
| S3 | Meet card s a t p | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-04-lesson-meet.png |
| S4 | Sound Pop, wrong answer | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-07-game1-wrong-feedback.png |
| S5 | Sound Slide after "slide" | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya2-07-w1-u02-step2-after-slide.png |
| S6 | Check: word options for a non-reader | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-09-after-game1.png |
| S7 | Reward | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya-400-12-after-game2.png |
| S8 | Build-a-Word Basic, wrong attempt | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya2-07-w1-u03-step2-wrong.png |
| S9 | Stepping Stones, wrong attempt | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya3-06-w1-u07-step2-wrong.png |
| S10 | Word Fishing on Basic (h b unit) | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya3-18-w1-u08-step2-wrong.png |
| S11 | Rhyme Pond | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/maya3-26-w1-u10-step1-start.png |
| S12 | Warm-up (spaced review) | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/extras-05-lesson-warmup.png |
| S13 | Storybook page 1 (lower-cased, no punctuation) | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/extras-07-story-p1.png |
| S14 | Magic Wand, laptop | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/leo-03-w4-u01-step1-start.png |
| S15 | Build-a-Word i_e, "Listen" card and "l / i e / k" slots | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/leo-17-w4-u02-step2-right.png |
| S16 | Word Fishing, Intermediate | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/leo-26-w4-u03-step2-start.png |
| S17 | Sound Slide u_e, "r / u e / l" tiles | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/leo-40-w4-u04-step2-after-slide.png |
| S18 | Syllable Chop rainbow | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/aisha-05-w7-u01-step1-cuts-placed.png |
| S19 | Sorting Baskets un / re | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/aisha-20-w7-u02-step2-start.png |
| S20 | Sentence Train, "robot" marked wrong | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/aisha-34-w7-u10-step2-wrong.png |
| S21 | Sticker book, laptop | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/ext1280-07-stickers.png |
| S22 | Map, Advanced tab one tap away | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/extras-11-map-advanced-tab.png |
| S23 | Parent gate question | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/extras-13-gate-question.png |
| S24 | Parent progress | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/extras-14-parent-progress.png |
| S25 | Onboarding, laptop | /private/tmp/claude-502/-Users-sharajrewoo-DemoReposQA-PhoniX/cd99bbc4-0680-43ad-913f-fadd9b0e9b69/scratchpad/shots/ext1280-01-onboarding.png |

Text and control dumps (button sizes, visible text, clips played per screen) are in the `*.log` files beside the `shots` folder.

---

## 2. Persona walkthroughs

### 2.1 Maya, 4.5, cannot read, first launch, Basic

**Onboarding (S1, S25).** The owl and a spoken greeting ("Hello! I am your owl friend. Shall we learn some sounds?", `instruction.welcome`, played on mount at `Onboarding.tsx:23`). After that the screen is all text: "Pick your owl", three level descriptions, a "two minute sound check" link, a name field and "Start my adventure". On a phone the page is 1307px tall in an 850px viewport, so the big coral button is below the fold.
> Maya: "Owls! I want the green one." *(taps Mint Owl, nothing is said)* "Now what?" *(she cannot read "Start my adventure" and has to scroll to find it)*

Picking an owl gives no sound and no owl reaction. The level choice is unreadable for her, but Basic is pre-selected, so a parent or luck gets her through. If the welcome clip is created before any tap, a real Chrome tab is likely to hold it until the first gesture (see section 6).

**Map (S2).** A clear single coral "Play s a t p" node, other nodes dashed and disabled. Good. No audio at all on the map, and the label is letters she cannot read. The Basic / Intermediate / Advanced tabs are right above the path (Basic tab 58x64px) and one tap moves her to "Play Compound words" (S22).
> Maya: "The orange one!" *(taps it, correct by luck of design)*

**Lesson, Meet (S3).** First lesson has no warm-up (nothing is due yet, `lesson.ts:48-54`). Four cards: s / a / t / p, each with a small underlined example word (35 to 49px wide, under the 64px Basic target). The spoken line is "Here is a new sound. Tap the card to hear it again." (`MeetCard.tsx:11`). But the sound is never played first, there are four sounds not one, there are no pictures and no mouth-shape art, and the "I am ready to play" button is again below the fold (page height 1168px).
> Maya: "Hear it again? I didn't hear it." *(taps the s card)*

What she then hears is the `phoneme.s` clip, which a local transcription renders as "In-phon, ess, in text" (section 4, B1). So the very first "sound" she meets is the letter name "ess" wrapped in nonsense.

**Game 1, Sound Pop (S4).** Spoken instruction then the phoneme prompt. Three big round bubbles (96x96px, good). She taps the wrong one: a soft sfx and the text "Listen again and have another go." No replay of the prompt in games (only the warm-up and check pass `onWrong`, `PickStep.tsx:18-19`), nothing marks which bubble was wrong, and the right one is never shown. She can simply tap the next bubble.
> Maya: *(taps p)* "Boop." *(taps s)* "Yay!" She learned that tapping all the bubbles works.

**Game 2, Sound Slide (S5).** Tiles s / a / t. She must tap each (the "Slide the sounds together" button is disabled until all are tapped, with nothing spoken to explain why). Each tap plays a 3 second phoneme clip. Pressing "Slide" plays the whole word "sat", then three written options appear: sat / pat / sap. Unit 1 has no word pictures at all (0 of 7 words), so the picture fallback for Basic never applies.
> Maya: "Which one says sat? I don't know these." *(guesses)*

A reader would not need to blend either: the tiles above already spell s-a-t and the matching option is printed below it.

**Check (S6).** "Show the owl what you know." Mix of 2 sound items and 3 word items. Word items say a word and offer three written words (at / pat / sat). For a child on her first ever lesson this is a reading test she cannot pass except by guessing; retries are unlimited, only the first try counts.

**Reward (S7).** Static happy owl, three cocoa-coloured stars, "A new sticker is in your sticker book." One clip ("You did it"). The sticker is not shown, the owl does not move, the stars are not gold. She scored 3 stars despite guessing.
> Maya: "Did I win?" *(taps the orange button again)*

**Later Basic games.** Build-a-Word (S8): picture card and spoken word, letter tiles, an "Undo" text button; a wrong build fills the boxes, then silently clears after 600ms with no hint of which box was wrong. Stepping Stones (S9): text-only "Hop", "Start again", "That is all the sounds"; the stones themselves are not tappable and hops make a tap sound, not the phoneme; a wrong count resets to zero with no reveal. Word Fishing on Basic (S10, unit w1-u08): a written pseudo-word ("hup") and two long text buttons "Keep it, a real word" / "Let it swim, a silly word"; no fish picture.
> Maya at Word Fishing: "There's no fish." *(taps a button at random; 50 percent chance either way)*

Rhyme Pond (S11) is the best Basic screen: every option has its own "Hear" button. The label is still the word "Hear", not an ear icon.

**Answer to the brief's questions for Maya.** Does she know what to do without reading? Only on Sound Pop and on the map. Is there a big obvious next thing? Usually yes (coral button), but often below the fold on a phone. What happens when she taps the wrong thing? A soft sound and unreadable text; trial and error always wins. Does she understand sound versus letter name? No: nothing in the app ever explains it, and the audio itself says letter names.

### 2.2 Leo, 7, knows some letters, guesses at words, Intermediate (laptop 1280x800)

**Map and Meet.** "Play a_e" uses the underscore notation, and Sound Pop and the check show raw "a_e", "i_e", "o_e" option labels (`sound-pop/index.tsx:20`, `PickStep.tsx:9`) while the Meet card shows "a e". The Meet card carries a good rule line ("Magic e makes a say its name: cap becomes cape.").
> Leo: "What's the line thing? a... line... e?"

**Magic Wand (S14).** "Hear the word" plays the target (tape), the card shows "tap", and "Wand + e" turns it into "tape" and speaks it. Leo can solve it by toggling and listening for a match, never reading. It does nicely dramatise the split digraph, though there is no wand or animation, just a text button.

**Build-a-Word (S15).** With no picture, the word card shows the giant word "Listen", which a guessing reader may try to build. Building "like" produces slots reading "l | i e | k", so the finished word on screen spells "lie k". The split digraph is never shown wrapping around the consonant.
> Leo: "That says lie-k. Is that right? It said well done."

**Word Fishing (S16).** "yome" on a card; tapping it plays each grapheme clip in turn (good intent: no whole-word give-away). With current clips that is about 9 seconds of "input phon, why, input text..." per word. After answering, the real word is never spoken or explained, so a wrong "keep" of "yome" teaches nothing. Real versus nonsense is a 50 percent guess and rewards vocabulary, not decoding.

**Sound Slide (S17).** Tiles "r | u e | l" spell "ruel"; the slide button speaks "rule"; options rush / rule / mule. Again the app does the blending and the child matches.
> Leo: "I just pick the one it said."

**Storybook.** Unlocks only when a whole world is finished (10 lessons). Pages show an emoji, the sentence as tappable words and "Read this page to me" (S13). Every sentence is lower-cased and stripped of punctuation ("tip is big", `StorybookReader.tsx:21` via `tokenize`, `packages/core/src/curriculum/spell.ts:45-48`), so capital letters, names and full stops, which a beginning reader needs to learn, disappear.

**Does it teach Leo to blend rather than guess?** Not yet. Blending is modelled (sound, sound, sound, word) but never required: every blending-style game either says the word first, shows the answer next to the tiles, or can be brute-forced. The feedback never says "it was rule: r-oo-l".

### 2.3 Aisha, 11, struggling reader, Advanced

**Tone.** The Advanced screens drop the auto-spoken instruction (`GameShell.tsx:27`), show plain written instructions, and use a calm palette. That is respectful. Remaining childish touches: "Show the owl what you know", "Ride the train", owl stickers, owl clothes as the main reward, "Garden (1)". Borderline for an 11 year old, not offensive. A struggling 11 year old reader may actually need the instruction read aloud by default; it is one tap away ("Hear what to do"), which is fine.

**Syllable Chop (S18).** "Tap between the letters to chop the word into beats." Letters are rendered with faint dotted lines between them. The gaps are 12px wide with an invisible 44px hit area (`games.css:26-27`), so adjacent hit areas overlap on a phone; letters are fairly small. A wrong chop silently clears all cuts; the correct split (rain | bow) is never shown, and the rule from the Meet card ("split between two consonants") is not referenced at the moment of error.
> Aisha: "I chopped it, it wiped everything. Where was I meant to cut?"

**Prefixes (S19 and Magic Wand "kind" to "unkind").** Sorting "replay" into "un" or "re" baskets is pure visual matching of the first two letters; no meaning is involved ("re means again") even though that is the point of morphology instruction. Magic Wand again solvable by ear.

**Sentence Train (S20).** "the ? sat in the garden", options robot / about / rabbit. "robot" is grammatical and sensible (the unit's own next sentence is "The robot sat on the carpet"), but it is marked wrong. Distractors come from spelling similarity only (`sentence-train/logic.ts:20`), not checked for fit. For a struggling reader this is the worst kind of feedback: she was right and was told to "listen again".
> Aisha: "A robot can sit in a garden. This is dumb."

**Long words Meet card.** Units with no focus graphemes (w7-u01, w7-u09, w7-u10, all of World 8) show only a rule sentence and the "I am ready to play" button, no worked example cards.

### 2.4 Grown-up path

Reached only from "Switch explorer" then "Grown-ups". Hold for 2 seconds, then an arithmetic question on a keypad (S23). That is a good gate. The parent area has Progress, Settings, Explorers, Privacy, Diagnostics. Progress (S24) shows units done per world, "Sounds to revisit: s, m, a" and minutes. Missing: any guidance on how to help (how to say pure sounds, how to model blending, what heart words are), any view of check scores or mastery (a 1-star finish counts the same as 3 stars), and a way to hear the "sounds to revisit". Settings has accent, daily goal, session limit and volumes, all clear.

---

## 3. What works well

- **Scope and sequence.** World 1 starts with s a t p, then i n, m d, g o, c k, ck e, u r, h b, f l ff ll ss (close to Jolly Phonics / Letters and Sounds Phase 2), then CVC, digraphs, blends, magic e, vowel teams, alternative spellings, morphology, syllables. Build-time validation checks decodability of words, sentences and storybooks against taught graphemes plus heart words (`packages/core/src/curriculum/validate.ts:33-53`).
- **No fail state, no guilt.** No timers, no lives, no streak loss, two free rest days a week, rewards shown in advance (wardrobe lists star costs), daily goal then a bounded Memory Garden. This is ethically clean and matches the spec's banned list.
- **One clear primary action** in coral on most screens, and generous targets in games (96x96 options, 72px listen buttons, 64px nodes).
- **Spoken instructions on Basic and Intermediate**, a persistent "Hear what to do" and per-game "Hear the sound / word / it again" buttons on every game screen.
- **Minimal-pair distractors** for word items (sat / pat / sap), which, once reading is required, train real discrimination.
- **Grapheme-level thinking:** digraphs (sh, ck, igh) are single tiles, and Build-a-Word plays each sound as it lands.
- **Word Fishing never plays the whole word** before the answer, the right idea for decoding practice.
- **Rhyme Pond** lets the child hear every option, the most non-reader-friendly game.
- **Calm, readable visual design**: Andika, large letters, cocoa on cream at 12.5:1.
- **Parent gate** is a hold plus two-digit arithmetic with lockout, appropriate for this age.
- **Privacy**: no network, no accounts, no analytics.

---

## 4. Problems, ranked

### Blocker

**B1. Every phoneme clip speaks command text and the letter name instead of the sound.**
- Screen: every screen that plays a sound (Meet, Sound Pop, Sound Slide tiles, Stepping Stones reveal, Build-a-Word placement, Word Fishing sound-out, warm-up, check, placement).
- Evidence: `packages/audio/scripts/generate-audio.ts:19` sends `[[inpt PHON]]<phon>[[inpt TEXT]]` to `say -v Samantha` / `Daniel`. All 47 US and 47 UK phoneme clips are 2.9 to 4.5 seconds long (a real phoneme is 0.2 to 0.8 s) and all 94 share an identical first 0.9 s. Re-running the same `say` command reproduces the shipped `phoneme.t` envelope exactly. Offline Whisper transcriptions: `phoneme.t` "Infawn, tea, inftext"; `phoneme.s` "Infon, yes, in text"; `phoneme.b` "Infawn, Be, Inf Text"; `phoneme.ch` "Infawn, see, inf-text"; `phoneme.ae` "Infawn, 1A.E. Int text"; `phoneme.ay` "Infawn, 1-EU-Y, Inf-Texed". Word, instruction, sentence, story and praise clips transcribe correctly.
- Why it hurts: the app's core promise ("true phoneme audio, not letter names") is inverted. A first-time learner hears letter names (tee, bee, see for ch) plus nonsense, and vowel clips read out the phoneme code ("one A E"). This actively teaches the wrong thing, and 3 to 4 seconds per sound makes blending impossible (working memory cannot hold /s/ ... 3 s ... /a/ ... 3 s ... /t/).
- Fix: do not ship draft phonemes. Record the ~44 phonemes per accent (the spec already plans this), trimmed to the sound with under 50 ms of silence, continuant sounds (s, m, f) held ~0.6 s, stop sounds (t, p, b) clipped without a schwa. Until then, add a build check that fails if any `phoneme.*` clip is longer than ~1.0 s or if a transcription contains "input"/"text". Mark `status: draft` phonemes as not playable rather than playing them.

**B2. A non-reader cannot get through Basic without reading.**
- Screens: onboarding (`Onboarding.tsx:28-53`), Meet "I am ready to play" (`MeetCard.tsx:31`), Stepping Stones "Hop / Start again / That is all the sounds" (`stepping-stones/index.tsx:59-61`), Word Fishing "Keep it, a real word / Let it swim, a silly word" (`word-fishing/index.tsx:41-42`), Build-a-Word "Undo", Rhyme Pond "Hear", Sound Slide "Slide the sounds together", feedback text (`GameShell.tsx:55`), reward text, map labels.
- Why it hurts: the spec promises "Basic: voice-first, every instruction spoken + icon, no reading required" (spec section 3). Maya can only follow a coral button. Key decisions (keep or swim, which word) depend on reading.
- Fix: give every Basic control an icon (ear for hear, arrow for next, fish-in-net vs fish-swimming-away, footprints for hop, undo arrow) and speak control names on press-and-hold. Speak the reward text ("You earned a sticker!"). For Word Fishing on Basic, either drop it from World 1 to 2 or use picture bins (a net and the pond).

**B3. Blending is never required, so it is never practised.**
- Screen: Sound Slide (`sound-slide/index.tsx:31,41-47`, `logic.ts:26-36`).
- Why it hurts: "Slide the sounds together" plays the whole word, then asks the child to pick the word just heard; and the tiles above already spell the answer. A child passes by echo-matching or by visual matching. Blending is the central skill of synthetic phonics.
- Fix: after the child taps the sounds, the "slide" should be done by the child (drag a finger along an arrow under the tiles, which plays the phonemes stretched and closer together, "sssaaat"), then the options appear and the word is spoken only after the child answers. On Basic, options should be pictures (add pictures to all World 1 words; unit 1 currently has none). Hide or fade the tiles once options appear so the answer cannot be copied.

### Major

**M1. Error feedback is not corrective; retries are unlimited and only trial-and-error is learned.**
- Screens: all games and the check (`useRoundFlow.ts:34-38`, `GameShell.tsx:55`).
- Why it hurts: the child is never shown or told the right answer and why. Inside games the prompt is not even replayed (`onWrong` only passed from `PickStep.tsx:19`). Tapping each option in turn always succeeds, so the cheapest strategy wins. Build-a-Word clears after 600 ms (`build-a-word/index.tsx:36`), Stepping Stones resets to zero, Syllable Chop wipes all cuts, none reveal the answer. The feedback line looks identical for right and wrong except for the words.
- Fix: on the first miss, replay the prompt and dim the tapped option; on the second miss, highlight and speak the answer with the reason ("This is s. Sss."), then move on and log the item for review. In Build-a-Word mark the first wrong box. In Stepping Stones play each phoneme as the child hops and reveal the correct count after a miss. Show a distinct visual for right (owl hops, tick) vs try-again (owl tilts head), so non-readers can tell them apart.

**M2. Heart (tricky) words are never taught.**
- Evidence: `heartWords` exist in w1-u10 (is, the), w2-u08 (the, to, I, no, go, into), w3-u08 (he, she, we, me, be, was, my, you), w4-u01 (a), but the only UI use is audio preloading (`packages/ui/src/state/lessonAudio.ts:11`). Units titled "Heart words" (w2-u08) and "More heart words" (w3-u08) play CVC and sh games. Storybooks then use "the", "was", "he", "I".
- Why it hurts: children meet "the" and "was" in the story with no instruction, and the unit name promises something that is not there.
- Fix: a Heart Word card on the Meet step: show the word, sound out the regular part, mark the tricky part with a heart, say it, then a quick "find the heart word" round. Rename the units if this is deferred.

**M3. Spaced review covers only graphemes, and only some of them.**
- Evidence: `packages/core/src/progress/apply.ts:29` updates SRS only for `g:` items. Per lesson only 2 focus graphemes go into the check (`lesson.ts:39-40`), so in "s a t p" two of the four sounds may never enter review. Words (`w:`), sentences and nonsense items are never reviewed. Units with no grapheme focus (w7-u01, w7-u09, w7-u10, all of World 8) produce no review items at all. The warm-up (S12) did appear correctly when items were due.
- Why it hurts: decoding words is the skill; reviewing only letter-sound recognition misses it. Older learners get no review at all.
- Fix: record every focus grapheme met in games (Sound Pop already exercises all of them), add word-level SRS items (missed check words, missed Build-a-Word words), and pull one word item into each warm-up.

**M4. The Basic check asks a first-lesson non-reader to read words.**
- Evidence: `lesson.ts:41-43` makes 3 of 5 check items "hear a word, pick the written word". In lesson 1 that is at / pat / sat.
- Why it hurts: the check determines stars and mastery and is effectively a guess for a 4 year old who has had one lesson; stars therefore do not mean anything (Maya got 3 stars guessing).
- Fix: for the first 3 to 4 units, use picture options for word items or replace them with oral blending items ("listen: s-a-t, which picture?").

**M5. Split digraphs are displayed in the wrong position in tiles and slots.**
- Screens: Build-a-Word (S15, "l | i e | k"), Sound Slide (S17, "r | u e | l"), also compound "cupcake" = c u p c a_e k.
- Why it hurts: the screen spells "liek" / "ruel". The defining feature of a split digraph (the e jumps over the consonant) is hidden, and a guesser sees misspellings praised.
- Fix: render a_e tiles as two linked letters that land in their true positions (a in slot 2, e in slot 4) with a connecting arc, as in UFLI and Letters and Sounds materials.

**M6. Sentence Train accepts only one answer even when a distractor fits.**
- Screen: S20 ("the ? sat in the garden": robot marked wrong). `sentence-train/logic.ts:20` picks distractors by spelling distance only.
- Why it hurts: a correct reader is told she is wrong, damaging trust, especially for an older struggling reader.
- Fix: author distractors per sentence in content, or choose distractors of a different word class, and add a content test that rejects distractors that appear in the same slot in another sentence of the unit.

**M7. Meet step does not actually present the sound.**
- Screen: S3, `MeetCard.tsx:11` plays only `instruction.meet`.
- Why it hurts: "Tap the card to hear it again" refers to a sound that was never played; four new sounds are introduced at once with no model, no picture, no mouth cue, no "this is a sound, not the letter name" framing.
- Fix: auto-play each card in turn (phoneme, then key word, highlight the card), with a picture; introduce at most 2 new sounds per Meet step on Basic; add a one-time owl line "Letters make sounds. This letter says sss" in the first lesson.

**M8. Morphology is taught as letter matching, not meaning.**
- Screens: Sorting Baskets un/re (S19), Magic Wand prefixes. No round asks what "un" or "re" means.
- Why it hurts: Aisha learns nothing about prefixes she did not already see. Some words are unnatural for a struggling reader (precut, prewrite, preplan in w7-u03, female and eve in w4-u05, gopher and morph in w6-u03).
- Fix: add a meaning round (picture of "untie" vs "tie"), state the meaning on the Meet card ("un means not"), and replace low-frequency words.

**M9. Storybooks remove capitals and punctuation.**
- Screen: S13; `StorybookReader.tsx:21` renders `tokenize()` output, which lower-cases and strips punctuation (`spell.ts:45-48`). Sentence Train is the same.
- Why it hurts: concepts of print (capital at start, names, full stop, exclamation) are part of early reading; "tip is big" also hides that Tip is a name.
- Fix: tokenize for audio lookup only; render the original text with each word wrapped.

### Minor

**m1. Phone layout pushes the main action below the fold** on onboarding (1307px page) and Meet (1168px). Fix: compact owl chips into a 2x2 grid and keep the primary button sticky at the bottom.

**m2. Level tabs are one tap away for a 4 year old** (S22). Fix: keep the level switch, but behind a long-press or the parent gate for Basic profiles, or ask "Are you sure? This is for big readers" with audio.

**m3. Grapheme notation leaks** ("a_e", "i_e" on the map title, Sound Pop and check options: `sound-pop/index.tsx:20`, `PickStep.tsx:9`). Fix: reuse the `replace('_', ' ')` display helper everywhere, or better, the linked-letter rendering from M5.

**m4. Weak distractors at Intermediate.** "a_e" against z / b / qu is solvable by "the only vowel". Fix: draw distractors from the same class (other vowels and vowel teams).

**m5. Reward screen is thin.** No sticker shown, stars are cocoa not gold, owl static, only a generic "You did it". Fix: show the sticker flying into the book, an owl hop (DESIGN.md calls for "the owl hops when a sound is right"; the owl never appears inside lessons), and speak what was earned.

**m6. Sticker book is a wall of "not yet"** (S21: 66 dashed "not yet" circles after one world). Stickers are the unit title in a circle, not pictures. Fix: show only the current world page plus a teaser, and draw real stickers.

**m7. Accessibility details.** Coral button with cocoa text is 4.45:1 (passes only as large bold text); stones (#d9cbb8) and mint on cream are 1.5:1 and 1.3:1, below 3:1 for UI components; Syllable Chop selected state is mostly a colour change (coral dotted line) on a 12px gap with overlapping 44px hit areas; Meet example words are 35 to 49px wide on Basic where the spec requires 64px. Fix: darker stone outlines, a visible scissor mark for chop, wider chop gaps, example words as full-width buttons.

**m8. Parent area does not help the parent help.** No tips on pure sounds or blending, no mastery or check-score view, revisit list is not playable (`ProgressTab.tsx:26-37`). Fix: a "How to help at home" card per unit (say the sounds like this, try these words, today's heart word), plus check scores.

**m9. Placement check tests only grapheme recognition** (one item per world, `placementLogic.ts:4-8`) with 3 options, so a child who knows sounds but cannot blend can be placed into Intermediate or Advanced. Fix: add two decoding items (pick the picture for a written CVC word, then a magic e word) before suggesting above Basic.

**m10. Some content oddities.** w1-u01 includes CCVC "spat" and "taps" in the very first unit; Word Fishing (pseudo-words) appears on Basic in w1-u08 before the child can read; "le says ul" is voiced with a schwa clip only. Fix: keep unit 1 to VC/CVC, move Word Fishing to World 2.

---

## 5. Top 5 changes that would most improve learning

1. **Replace the phoneme audio** with recorded, trimmed pure sounds and add a build gate on clip length and content (B1). Nothing else matters until a child hears /s/ instead of "input phon, ess, input text".
2. **Make the child do the blending**: child-driven slide that stretches the sounds, picture options on Basic, word spoken only after the answer, tiles hidden once options appear (B3, M4).
3. **Corrective feedback**: replay on first miss, show and say the right answer with the sound breakdown on the second, distinct right / try-again visuals with the owl reacting (M1).
4. **Truly voice-first Basic**: icons on every control, spoken labels and rewards, primary action always visible, Word Fishing deferred, Meet step that auto-presents one or two sounds with a picture and an explicit "letters make sounds" moment (B2, M7, m1).
5. **Close the curriculum gaps**: teach heart words on the Meet card, review words as well as all focus graphemes, render split digraphs in true position, keep capitals and punctuation in stories, and fix ambiguous Sentence Train distractors (M2, M3, M5, M9, M6).

---

## 6. What I could not verify

- **Listening quality.** I cannot hear audio. B1 rests on clip durations, a shared 0.9 s prefix across all 94 phoneme clips, an exact reproduction with the same `say` command, and offline Whisper (base model) transcriptions of 10 phoneme clips. Whisper is imperfect on isolated sounds, so a human should listen to confirm; the evidence is strong. Word, sentence, story and instruction clips transcribed as expected, but I could not judge voice warmth, pace or accent quality.
- **Autoplay on a real device.** Headless Chromium with `--autoplay-policy=user-gesture-required` still logged the welcome clip as playing in a running context. In a real Chrome tab and in an Android WebView, an `AudioContext` created before any user gesture is normally suspended, so the onboarding greeting (`Onboarding.tsx:23`) and the first auto-played instructions may be silent or delayed until the first tap. Needs checking on a device.
- **Real Android device and Capacitor shell.** Not built or run; touch latency, the hardware back button, safe areas and WebView font rendering were not tested. The phone viewport was an emulated 400x850 with touch enabled.
- **The Chrome extension shell.** Only the same web build at 1280x800 was used, not the unpacked extension.
- **Real children.** Persona reactions are expert predictions, not observed behaviour. A short moderated session with three or four 4 to 5 year olds would validate B2 and M1 quickly.
- **Full curriculum coverage.** I played units w1-u01, u02, u03, u07, u08, u10, w4-u01 to u04, w7-u01, u02, u10, the W1 storybook, placement, warm-up, sticker book, garden, wardrobe and the parent area. Other games (Memory Garden, Sorting Baskets at Intermediate, Sentence Train in World 8) were reviewed from code only.
- **Lesson duration.** Estimated, not timed with a child: with current 3 s phoneme clips a Basic lesson runs roughly 5 to 7 minutes, within the spec's 5 to 8; with real phonemes it would be shorter.
