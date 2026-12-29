import type { PosLookup } from '@phonix/core';

const nouns = `apple baby balloon band banner bee bucket campsite carpet chicken coat comet cornfield countdown crater crowd
  drummer duckling flashlight game garden goat helmet hen insect lady lantern lily market minnow newt panda pebble poodle
  price puppet puzzle rabbit rainbow rover scarecrow seagull seal seaweed snail sofa splash tadpole thunder tide token
  towel turtle twig brother creature mother picture school station swamp vulture wasp`;
// Past-tense and base verbs used as answers or distractors ("roasting" is the verb in "We like roasting corn").
const verbs = `agree came clap cooked drew filled flew gave grew hopped jumped looked played reach roasting rode sell shook spoke
  stood took zoom brought caught fought taught thought`;
const adjectives = 'alone early enormous famous gloomy helpful high nervous purple shiny snug sunny tiny';
const adverbs = 'away badly gladly kindly loudly quickly sadly slowly';
const functionWords = 'into than that them then with';

const tag = (words: string, cls: PosLookup[string]) => Object.fromEntries(words.trim().split(/\s+/).map((w) => [w, cls]));

/**
 * Word class of every Sentence Train answer and distractor. The validator uses it to require that each distractor is
 * of a different class from the answer, so it can never fit the gap grammatically ("The jumped sat in the garden").
 * Add any new answer or distractor here: the validator reports words with no class.
 */
export const SENTENCE_POS: PosLookup = {
  ...tag(nouns, 'noun'), ...tag(verbs, 'verb'), ...tag(adjectives, 'adjective'), ...tag(adverbs, 'adverb'),
  ...tag(functionWords, 'function'),
};
