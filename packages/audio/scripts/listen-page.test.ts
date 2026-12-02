import { describe, expect, it } from 'vitest';
import { PHONEMES } from '@phonix/content';
import { MANIFEST } from '../src/manifest';
import { renderListenPage } from './listen-page';

describe('renderListenPage', () => {
  const html = renderListenPage(PHONEMES, MANIFEST);
  it('lists every phoneme with both accents and its example word', () => {
    expect(html.match(/<tr><th scope="row">/g)).toHaveLength(PHONEMES.length);
    expect(html).toContain('src="public/audio/us/phoneme.sh.m4a"');
    expect(html).toContain('src="public/audio/uk/phoneme.sh.m4a"');
    expect(html).toContain('src="public/audio/us/word.ship.m4a"');
  });
  it('makes no external requests', () => {
    expect(html).not.toMatch(/https?:\/\//);
    expect(html).not.toContain('<script');
  });
});
