import { describe, expect, it } from 'vitest';
import { fixedClock } from '../util/clock';
import { createDiagnostics } from './diagnostics';
import { MemoryKv } from './memoryKv';
import { clearPractise, notePractise, practiseList, PRACTISE_MAX } from './practise';
import { ProgressRepo } from './repo';
import { emptyProgress } from './schema';

describe('sounds to practise', () => {
  it('counts try-agains per sound and lists the most recent first', () => {
    let p = emptyProgress('a');
    p = notePractise(p, 'sh', 10);
    p = notePractise(p, 'th', 20);
    p = notePractise(p, 'sh', 30);
    expect(practiseList(p)).toEqual([{ graphemeId: 'sh', count: 2, lastAt: 30 }, { graphemeId: 'th', count: 1, lastAt: 20 }]);
  });
  it('is empty for old progress without the field, and clear removes it', () => {
    const p = emptyProgress('a');
    expect(p.practise).toBeUndefined();
    expect(practiseList(p)).toEqual([]);
    expect(clearPractise(notePractise(p, 'sh', 1)).practise).toBeUndefined();
  });
  it('never touches stars, review or anything else', () => {
    const p = { ...emptyProgress('a'), stickers: ['w1-u01'] };
    const { practise: _x, ...rest } = notePractise(p, 'sh', 1);
    expect(rest).toEqual(p);
  });
  it('keeps at most PRACTISE_MAX sounds, dropping the oldest', () => {
    let p = emptyProgress('a');
    for (let i = 0; i < PRACTISE_MAX + 5; i++) p = notePractise(p, `x${i}`, i + 1);
    expect(practiseList(p)).toHaveLength(PRACTISE_MAX);
    expect(p.practise?.x0).toBeUndefined();
  });
  it('persists through the repo; profiles and progress saved before the new fields still load', async () => {
    const kv = new MemoryKv();
    const repo = new ProgressRepo(kv, createDiagnostics(kv, fixedClock('2026-11-30', 1)));
    await kv.set('profiles', [{ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01' }]);
    const { practise: _p, ...oldProgress } = emptyProgress('a');
    await kv.set('progress:a', oldProgress);
    expect((await repo.profiles())[0]?.shortLessons).toBeUndefined();
    expect((await repo.progress('a')).practise).toBeUndefined();
    await repo.updateProgress('a', (p) => notePractise(p, 'sh', 5));
    expect(practiseList(await repo.progress('a'))).toHaveLength(1);
    await repo.saveProfile({ id: 'a', name: 'Ava', owlColour: 'mint', level: 'basic', createdAt: '2026-11-01', shortLessons: false, grownUpListening: true });
    expect((await repo.profiles())[0]).toMatchObject({ shortLessons: false, grownUpListening: true });
  });
});
