/**
 * Other names a child could give a word's picture, each with the grapheme id of its first sound ("name:first"). The sound
 * hunt asks "does <word> start with <sound>?" about a picture; if a child who names the picture differently would answer
 * the other way (the 🐔 for hen is also a chicken, which starts with ch), the word is left out of the hunt for that sound.
 * Audited over every pictured word in the curriculum; a word that is not listed has no plausible rival name that starts
 * with a different sound (cat/kitten, sun/sunshine and the like start the same). A test checks every key is a pictured
 * word and every first-sound id is real.
 */
const ALTERNATIVES: Readonly<Record<string, readonly string[]>> = {
  // The picture is just as often called something else, with a different first sound.
  hen: ['chicken:ch'], chicken: ['hen:h'], rooster: ['chicken:ch'], dog: ['puppy:p'], poodle: ['dog:d'], rabbit: ['bunny:b'],
  panda: ['bear:b'], rat: ['mouse:m'], bug: ['caterpillar:c', 'worm:w'], man: ['dad:d'], kid: ['child:ch', 'boy:b', 'girl:g'],
  cap: ['hat:h'], pot: ['soup:s'], can: ['tin:t'], pan: ['egg:e'], bag: ['purse:p'], milk: ['glass:g'], coat: ['jacket:j'],
  box: ['parcel:p'], nut: ['peanut:p'], lip: ['mouth:m'], clap: ['hands:h'], log: ['wood:w'], brush: ['toothbrush:t'], bath: ['tub:t'],
  song: ['music:m', 'note:n'], dish: ['plate:p'],
  // UK and US name the same thing differently.
  truck: ['lorry:l', 'van:v'], van: ['bus:b'], cookie: ['biscuit:b'], phone: ['mobile:m'], chip: ['fries:f'],
  // The picture shows a bigger idea.
  jet: ['plane:p', 'airplane:a'], airplane: ['plane:p', 'jet:j'], globe: ['world:w', 'planet:p'], map: ['world:w'],
  camp: ['tent:t'], tent: ['camp:c'], rain: ['cloud:c'], gem: ['diamond:d', 'jewel:j'], third: ['bronze:b', 'medal:m'], thunder: ['storm:s', 'lightning:l'],
};

/** Word to the first-sound grapheme ids of its other names (see ALTERNATIVES). */
export function pictureAlternatives(): ReadonlyMap<string, readonly string[]> {
  return new Map(Object.entries(ALTERNATIVES).map(([word, alts]) => [word, alts.map((a) => a.split(':')[1] as string)]));
}

/** The raw "name:first" entries, for the content tests. */
export const PICTURE_ALTERNATIVES: Readonly<Record<string, readonly string[]>> = ALTERNATIVES;
