import { spokenText, type ProfileProgress, type World } from '@phonix/core';
import type { NodeState } from './mapLogic';

function nodeLabel(title: string, state: NodeState, stars: number, waitingForListening: boolean): string {
  const name = spokenText(title);
  const won = `${stars} ${stars === 1 ? 'star' : 'stars'}`;
  switch (state) {
    case 'locked': return waitingForListening ? `${name}, play Listening Land first, or skip to letters` : `${name}, opens after the one before`;
    case 'open': return `${name}, play when you like`;
    case 'next': return `${name}, your next lesson`;
    case 'practise': return `${name}, ${won}, your lesson now`;
    case 'done': return `${name}, ${won}, play again`;
  }
}

interface Props {
  readonly world: World;
  readonly states: ReadonlyMap<string, NodeState>;
  readonly results: ProfileProgress['unitResults'];
  readonly gated: boolean;
  readonly onPlay: (unitId: string) => void;
}

/** One land: its name, how far the child is, and a numbered stone per lesson. */
export function MapWorld({ world, states, results, gated, onPlay }: Props) {
  const played = world.units.filter((u) => results[u.id]).length;
  return (
    <section className={`map__world map__world--${world.id}`} aria-labelledby={`world-${world.id}`}>
      <div className="map__world-top">
        <h2 id={`world-${world.id}`}>{world.title}</h2>
        <p>{played} of {world.units.length}</p>
      </div>
      <ol className="map__path">
        {world.units.map((unit, i) => {
          const state = states.get(unit.id) ?? 'locked';
          const stars = results[unit.id]?.bestStars ?? 0;
          return (
            <li key={unit.id} className={`node node--${state}`}>
              <button className="node__dot" disabled={state === 'locked'} onClick={() => onPlay(unit.id)}
                aria-label={nodeLabel(unit.title, state, stars, gated && unit.id.startsWith('w1-'))}>
                <span className="node__number" aria-hidden="true">{i + 1}</span>
                {stars > 0 && <span className="node__stars" aria-hidden="true">{'★'.repeat(stars)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
