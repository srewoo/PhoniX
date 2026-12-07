import { describe, expect, it } from 'vitest';
import { toneText, type ToneKey } from './tone';

const KEYS: ToneKey[] = ['mapDone', 'stickersNav', 'stickerBookTitle', 'owlHappy', 'newSticker', 'restOwl', 'restLine', 'playAgainHint'];

describe('toneText', () => {
  it('keeps the playful wording for younger children', () => {
    expect(toneText('playful', 'mapDone')).toBe("Today's adventure is done. Your owl is proud of you.");
    expect(toneText('playful', 'stickersNav')).toBe('Stickers');
  });
  it('uses plainer wording in the calm theme', () => {
    expect(toneText('calm', 'mapDone')).toBe('Done for today. Nice work.');
    expect(toneText('calm', 'stickersNav')).toBe('Progress');
    expect(toneText('calm', 'owlHappy')).toBe('Well done');
  });
  it.each(KEYS)('%s differs between themes, is non-empty and never uses failure wording', (key) => {
    const [a, b] = [toneText('playful', key), toneText('calm', key)];
    expect(a).not.toBe(b);
    for (const t of [a, b]) expect(t).not.toMatch(/fail|wrong|lose|lost|bad/i);
    expect(b.length).toBeGreaterThan(0);
  });
});
