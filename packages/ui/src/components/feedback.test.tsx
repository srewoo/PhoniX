import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FakeAudio } from '../audio/fakes';
import { GameShell } from './GameShell';
import { OptionGrid } from './OptionGrid';
import { HOLD_MS, SpeakButton } from './SpeakButton';

const shell = (feedback: 'idle' | 'right' | 'again' | 'reveal') => (
  <GameShell instructionKey="instruction.x" index={0} total={1} feedback={feedback} audio={new FakeAudio()}>x</GameShell>
);

describe('GameShell feedback', () => {
  it('right and try-again look different without relying on colour: a tick and a happy owl vs an ear and a thinking owl', () => {
    const { rerender, container } = render(shell('right'));
    expect(container.querySelector('.shell__mark')?.textContent).toBe('✓');
    expect(container.querySelector('.owl--happy')).not.toBeNull();
    rerender(shell('again'));
    expect(container.querySelector('.shell__mark')?.textContent).toBe('👂');
    expect(container.querySelector('.owl--thinking')).not.toBeNull();
    rerender(shell('reveal'));
    expect(container.querySelector('.shell__mark')?.textContent).toBe('👀');
    expect(screen.getByRole('status')).toHaveTextContent('Here is the answer.');
  });
  it('shows no owl reaction while the child is still thinking', () => {
    const { container } = render(shell('idle'));
    expect(container.querySelector('.shell__feedback .owl')).toBeNull();
  });
});

describe('OptionGrid marks', () => {
  it('marks and disables a wrong pick, and outlines the answer with a tick', () => {
    render(<OptionGrid options={[{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }]} onPick={() => {}} marks={{ a: 'wrong', b: 'answer' }} />);
    const a = screen.getByRole('button', { name: /^a/ });
    expect(a).toBeDisabled();
    expect(a.className).toContain('options__item--wrong');
    const b = screen.getByRole('button', { name: /^b/ });
    expect(b.className).toContain('options__item--answer');
    expect(b).toHaveTextContent('✓');
  });
});

describe('SpeakButton (voice-first Basic)', () => {
  it('shows an icon and says its label on keyboard focus in Basic', () => {
    const audio = new FakeAudio();
    render(<SpeakButton audio={audio} level="basic" icon="↩" speak="instruction.label-undo" onClick={() => {}}>Undo</SpeakButton>);
    const button = screen.getByRole('button', { name: 'Undo' });
    expect(button).toHaveTextContent('↩');
    act(() => { button.focus(); });
    expect(audio.played).toEqual(['instruction.label-undo']);
  });
  it('says its label on press-and-hold without acting, and acts on a plain tap', async () => {
    vi.useFakeTimers();
    const audio = new FakeAudio();
    const onClick = vi.fn();
    render(<SpeakButton audio={audio} level="basic" icon="↩" speak="instruction.label-undo" onClick={onClick}>Undo</SpeakButton>);
    const button = screen.getByRole('button', { name: 'Undo' });
    fireEvent.pointerDown(button);
    act(() => { vi.advanceTimersByTime(HOLD_MS); });
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    expect(audio.played).toEqual(['instruction.label-undo']);
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
  it('stays silent above Basic (readers keep the text behaviour)', async () => {
    const audio = new FakeAudio();
    render(<SpeakButton audio={audio} level="advanced" icon="↩" speak="instruction.label-undo" onClick={() => {}}>Undo</SpeakButton>);
    await userEvent.tab();
    expect(audio.played).toEqual([]);
  });
});
