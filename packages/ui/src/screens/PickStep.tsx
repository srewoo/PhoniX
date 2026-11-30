import { useCallback } from 'react';
import type { PickRound } from '@phonix/core';
import { GRAPHEMES } from '@phonix/content';
import { GameShell } from '../components/GameShell';
import { OptionGrid } from '../components/OptionGrid';
import { useRoundFlow } from '../games/useRoundFlow';
import { useApp, useDeps } from '../state/AppProvider';

const label = (r: PickRound, id: string) => (r.display === 'grapheme' ? GRAPHEMES.get(id)?.display ?? id : id);

export function PickStep({ rounds, instructionKey }: { readonly rounds: readonly PickRound[]; readonly instructionKey: string }) {
  const { audio } = useDeps();
  const level = useApp((s) => s.profile?.level ?? 'basic');
  const answer = useApp((s) => s.answer);
  const advance = useApp((s) => s.advance);
  const onDone = useCallback(() => void advance(), [advance]);
  // Check and warm-up: a wrong answer replays the sound and re-offers the round (spec section 5).
  const replayPrompt = useCallback((r: PickRound) => void audio.play(r.prompt), [audio]);
  const flow = useRoundFlow({ rounds, audio, level, onAnswer: answer, onDone }, { onWrong: replayPrompt });
  const round = flow.round;
  if (!round) return null;
  return (
    <GameShell instructionKey={instructionKey} prompt={round.prompt} index={flow.index} total={flow.total} feedback={flow.feedback} audio={audio} level={level}>
      <button className="big-listen" onClick={() => void audio.play(round.prompt)}>Hear it again</button>
      <OptionGrid options={round.options.map((id) => ({ id, label: label(round, id) }))}
        onPick={(id) => flow.submit(id === round.answer)} disabled={flow.feedback === 'right'} />
    </GameShell>
  );
}
