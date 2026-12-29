/**
 * Tiny original stories that make a spelling rule memorable: two or three short sentences with a child-friendly
 * personification, shown on the meet card of the unit that teaches the rule and spoken (instruction audio).
 * `demo` is a before / after pair (cap, cape) or a single example word; every demo word has its own word clip.
 */
export interface StoryDemo {
  readonly from?: string;
  readonly to: string;
}

export interface RuleStory {
  /** Instruction key suffix: `instruction.story-<id>`. */
  readonly id: string;
  /** Units whose meet card shows it. */
  readonly units: readonly string[];
  /** Short name for the control that opens it. */
  readonly label: string;
  readonly text: string;
  readonly demo: readonly StoryDemo[];
}

/*
 * Spoken wording rules: a story is read aloud by a voice that says a bare letter by its NAME ("jay", "kay"), so a sound is
 * never written as a letter ("says j"). A sound is described by a word that starts or ends with it ("the sound at the start
 * of jam"); a letter is called "the letter x" (or "x" only where its name is what is meant). "Magic e" is the one name for
 * the rule, matching the unit's rule line. Rules with exceptions say "usually" or "often".
 */
export const RULE_STORIES: readonly RuleStory[] = [
  { id: 'magic-a', units: ['w4-u01'], label: 'Magic e story', demo: [{ from: 'cap', to: 'cape' }, { from: 'tap', to: 'tape' }],
    text: 'Cap is a sleepy word. Magic e tiptoes to the end and wakes up the letter a. Now it says its name, and e stays quiet: cape.' },
  { id: 'magic-i', units: ['w4-u02'], label: 'Magic e story', demo: [{ from: 'kit', to: 'kite' }, { from: 'pin', to: 'pine' }],
    text: 'Kit is a tiny word. Magic e tiptoes to the end and lends its voice to the letter i. Now it stands tall and says its name: kite.' },
  { id: 'magic-o', units: ['w4-u03'], label: 'Magic e story', demo: [{ from: 'hop', to: 'hope' }, { from: 'not', to: 'note' }],
    text: 'Hop is a quick little word. Magic e tiptoes to the end, and the letter o opens wide and says its name. The e makes no sound: hope.' },
  { id: 'magic-u', units: ['w4-u04'], label: 'Magic e story', demo: [{ from: 'cub', to: 'cube' }, { from: 'cut', to: 'cute' }],
    text: 'Cub is a cuddly word. Magic e tiptoes to the end, and the letter u says its name. The e stays quiet: cube.' },
  { id: 'lone-e', units: ['w4-u05'], label: 'Lone e story', demo: [{ to: 'he' }, { to: 'we' }, { to: 'me' }],
    text: 'Little words like he, we and me have no friend to hold. So the letter e stands alone at the end and says its own name.' },
  { id: 'soft-c', units: ['w6-u01'], label: 'Soft c story', demo: [{ to: 'cent' }, { to: 'cell' }, { to: 'ice' }],
    text: 'The letter c is a shy one. When the letter e, i or y comes next, c usually goes soft and hisses like a snake, as at the start of sun: cent, cell, ice.' },
  { id: 'soft-g', units: ['w6-u02'], label: 'Soft g story', demo: [{ to: 'gem' }, { to: 'cage' }, { to: 'page' }],
    text: 'The letter g is usually gruff. But when the letter e, i or y comes next, g often turns gentle and makes the sound at the start of jam: gem, cage.' },
  { id: 'silent-w-k', units: ['w6-u04'], label: 'Quiet letters story', demo: [{ from: 'not', to: 'knot' }, { to: 'write' }],
    text: 'Some words start with a quiet letter. The w in write is fast asleep, and so is the k in knot. Say the sound after it.' },
  { id: 'tch-dge', units: ['w6-u05'], label: 'Hiding letters story', demo: [{ to: 'catch' }, { to: 'badge' }, { to: 'ditch' }],
    text: 'After a short vowel, the sound at the start of chip usually hides behind the letter t, as in catch. The sound at the start of jam hides behind the letters d and g, as in badge.' },
  { id: 'le-end', units: ['w6-u07'], label: 'Le story', demo: [{ to: 'table' }, { to: 'candle' }],
    text: 'At the end of a word, the letters l and e are best friends. Together they make the last sound you hear in table and candle, and the e stays quiet.' },
  { id: 'ck-end', units: ['w1-u06'], label: 'Ck story', demo: [{ to: 'deck' }, { to: 'sock' }, { to: 'kick' }],
    text: 'After a short vowel, the letters c and k usually hold hands at the end of a word. They make just one sound, the one at the start of kite: deck, sock.' },
  { id: 'double-end', units: ['w1-u09'], label: 'Double letters story', demo: [{ to: 'bell' }, { to: 'puff' }, { to: 'hill' }],
    text: 'After a short vowel at the end, the letters f, l and s usually pop up twice. Two letters, but still one sound: puff, bell.' },
  { id: 'qu', units: ['w2-u07'], label: 'Qu story', demo: [{ to: 'quick' }, { to: 'quiz' }, { to: 'quit' }],
    text: 'The letter q nearly always has a best friend, the letter u. They stick together and make two sounds, the start of kite and the start of wet: quick, quiz.' },
  { id: 'y-says-i', units: ['w5-u04'], label: 'Y story', demo: [{ to: 'fly' }, { to: 'my' }, { to: 'sky' }],
    text: 'At the end of a short word, the letter y can pretend to be the letter i. It says eye: fly, my, sky.' },
  { id: 'n-before-k', units: ['w3-u11'], label: 'Humming n story', demo: [{ to: 'pink' }, { to: 'bank' }, { to: 'sink' }],
    text: 'When the letter k stands behind it, the letter n moves to the back of your mouth and hums, as at the end of ring: pink, bank.' },
  { id: 'quiet-b-g', units: ['w6-u12'], label: 'Quiet letters story', demo: [{ to: 'lamb' }, { to: 'gnat' }],
    text: 'In lamb, the letter b fell asleep behind the letter m. In gnat, the letter g is hiding. Leave them quiet and read the rest.' },
  { id: 'v-needs-e', units: ['w6-u16'], label: 'Letter v story', demo: [{ to: 'give' }, { to: 'have' }, { to: 'fence' }],
    text: 'The letter v wobbles, so it nearly always leans on an e at the end: give, have. After c or g, that quiet e makes them soft: fence, hinge.' },
  { id: 'drop-e', units: ['w7-u11'], label: 'Drop the e story', demo: [{ from: 'make', to: 'making' }, { from: 'hide', to: 'hiding' }],
    text: 'Magic e has done its work. When ing comes along, the e usually steps aside to make room: make, making.' },
  { id: 'double-up', units: ['w7-u12'], label: 'Double up story', demo: [{ from: 'tap', to: 'tapping' }, { from: 'hop', to: 'hopping' }],
    text: 'A short vowel needs a guard. Before ing or ed, the last letter usually doubles up to keep the vowel short: tap, tapping.' },
  { id: 'y-to-i', units: ['w7-u13'], label: 'Y changes story', demo: [{ from: 'cry', to: 'cried' }, { from: 'baby', to: 'babies' }],
    text: 'The letter y likes to be last. When an ending pushes in after it, y usually changes into an i: cry, cried.' },
  { id: 'w-magic', units: ['w9-u04'], label: 'Letter w story', demo: [{ to: 'swan' }, { to: 'want' }, { to: 'wash' }],
    text: 'The letter w is bossy. When the letter a comes next, it often sounds like the vowel in hot: swan, want, wash.' },
];

export const storyKey = (story: RuleStory): string => `instruction.story-${story.id}`;

/** The spoken lines of every story, spread into `INSTRUCTIONS`. */
export const STORY_INSTRUCTIONS: Readonly<Record<string, string>> = Object.fromEntries(RULE_STORIES.map((s) => [storyKey(s), s.text]));

export const storyForUnit = (unitId: string): RuleStory | undefined => RULE_STORIES.find((s) => s.units.includes(unitId));
