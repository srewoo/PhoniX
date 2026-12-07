import { RichText } from '../../components/GraphemeLabel';
import { scoreText, type WorldSummary } from './progressSummary';

/** Units played in one world: best stars, latest check score, times played, mastered date. */
export function UnitTable({ world }: { readonly world: WorldSummary }) {
  return (
    <table className="parent__table">
      <caption>{world.title}: {world.mastered} of {world.total} units mastered</caption>
      <thead>
        <tr>
          <th scope="col">Unit</th><th scope="col">Best stars</th><th scope="col">Last check</th>
          <th scope="col">Played</th><th scope="col">Mastered</th>
        </tr>
      </thead>
      <tbody>
        {world.rows.map((r) => (
          <tr key={r.id}>
            <th scope="row"><RichText text={r.title} /></th>
            <td>{r.bestStars} of 3</td>
            <td>{scoreText(r.lastScore)}</td>
            <td>{r.attempts}</td>
            <td>{r.masteredOn ?? 'not yet'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
