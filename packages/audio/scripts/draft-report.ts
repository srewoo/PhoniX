/// <reference types="node" />
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ManifestSchema } from '../src/manifest';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = ManifestSchema.parse(JSON.parse(readFileSync(join(here, '..', 'public', 'audio', 'manifest.json'), 'utf8')));

const drafts = Object.entries(manifest.clips).flatMap(([key, clip]) =>
  (['us', 'uk'] as const).filter((a) => clip[a]?.status === 'draft').map((a) => ({ key, accent: a })));
const phonemes = drafts.filter((d) => d.key.startsWith('phoneme.'));

const lines = [
  '# Draft audio report',
  '',
  `Phoneme clips still draft: ${phonemes.length} (record these first; they matter most for teaching).`,
  '',
  ...phonemes.map((d) => `- [ ] ${d.key} (${d.accent}) -> replace public/audio/${d.accent}/${d.key}.m4a, set status "studio"`),
  '',
  `Other draft clips: ${drafts.length - phonemes.length}`,
];
writeFileSync(join(here, '..', 'DRAFT_AUDIO.md'), `${lines.join('\n')}\n`);
console.log(lines.slice(0, 3).join('\n'));
