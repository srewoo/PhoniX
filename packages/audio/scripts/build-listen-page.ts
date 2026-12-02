/// <reference types="node" />
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHONEMES } from '@phonix/content';
import { MANIFEST } from '../src/manifest';
import { renderListenPage } from './listen-page';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'listen.html');
writeFileSync(out, renderListenPage(PHONEMES, MANIFEST));
console.log(`Wrote ${out}`);
