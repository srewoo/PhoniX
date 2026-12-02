import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allUnits, INSTRUCTIONS, RULE_STORIES, SOUND_TIPS, storyForUnit, storyKey } from './index';

const clips = (JSON.parse(readFileSync(resolve(__dirname, '../../audio/public/audio/manifest.json'), 'utf8')) as { clips: Record<string, unknown> }).clips;

describe('rule stories', () => {
  it('cover magic e, soft c and g, ck, tch/dge, le, qu, y, wr/kn and double letters', () => {
    for (const unit of ['w4-u01', 'w4-u02', 'w4-u03', 'w4-u04', 'w4-u05', 'w6-u01', 'w6-u02', 'w6-u04', 'w6-u05', 'w6-u07', 'w1-u06', 'w1-u09', 'w2-u07', 'w5-u04']) {
      expect(storyForUnit(unit), unit).toBeDefined();
    }
  });
  it('each story points at real units, is short, and is an instruction line with a clip', () => {
    const ids = new Set(allUnits().map((r) => r.unit.id));
    const keys = new Set<string>();
    for (const s of RULE_STORIES) {
      expect(s.units.every((u) => ids.has(u)), s.id).toBe(true);
      const words = s.text.split(/\s+/).length;
      expect(words, `${s.id} is ${words} words`).toBeLessThanOrEqual(40);
      expect(s.text.split(/[.!?]+\s/).length, s.id).toBeLessThanOrEqual(4);
      expect(INSTRUCTIONS[storyKey(s)]).toBe(s.text);
      expect(keys.has(s.id), `duplicate ${s.id}`).toBe(false);
      keys.add(s.id);
      expect(clips[storyKey(s)], `${storyKey(s)} clip`).toBeDefined();
    }
  });
  it('every demo word has a word clip and each pair is a real before/after', () => {
    for (const s of RULE_STORIES) {
      expect(s.demo.length, s.id).toBeGreaterThan(0);
      for (const d of s.demo) {
        expect(clips[`word.${d.to}`], `${s.id} ${d.to}`).toBeDefined();
        if (d.from) { expect(clips[`word.${d.from}`], `${s.id} ${d.from}`).toBeDefined(); expect(d.from).not.toBe(d.to); }
      }
    }
  });
  it('a unit is in at most one story', () => {
    const all = RULE_STORIES.flatMap((s) => s.units);
    expect(new Set(all).size).toBe(all.length);
  });
  it('never uses a bare letter or a spelled-out hiss for a sound (a voice would say the letter name)', () => {
    for (const s of RULE_STORIES) {
      expect(s.text, s.id).not.toMatch(/\b(says?|makes?|sounds? like|goes) [a-z]\b(?! sound)/i); // "says j", "say k"
      expect(s.text, s.id).not.toMatch(/\b(s{3,}|ul|ch|sh|th)\b/i); // "sss", "ul", a digraph written as a sound
      expect(s.text, s.id).not.toMatch(/\bsay k, w\b/i);
    }
  });
  it('uses one name for the magic e rule everywhere: the unit rule line and the story agree', () => {
    for (const ref of allUnits().filter((r) => /^magic e/i.test(r.unit.rule ?? ''))) {
      const story = storyForUnit(ref.unit.id);
      if (!story) continue;
      expect(story.text, story.id).toMatch(/Magic e/);
      expect(story.label, story.id).toBe('Magic e story');
    }
    for (const s of RULE_STORIES) expect(`${s.label} ${s.text}`, s.id).not.toMatch(/silent e/i);
  });
  it('rules with exceptions say usually or often (soft c, soft g, ck, tch and dge, double letters, qu)', () => {
    for (const id of ['soft-c', 'soft-g', 'ck-end', 'tch-dge', 'double-end', 'qu']) {
      const s = RULE_STORIES.find((x) => x.id === id)!;
      expect(s.text, id).toMatch(/usually|often|nearly always/i);
    }
  });
  it('the short o tip is right for both accents: no claim about rounding the lips', () => {
    const tip = SOUND_TIPS.find((t) => t.phoneme === 'o')!;
    expect(tip.text).not.toMatch(/round/i);
    expect(SOUND_TIPS.map((t) => t.text).join(' ')).not.toMatch(/\b(british|american|uk|us)\b/i);
  });
});
