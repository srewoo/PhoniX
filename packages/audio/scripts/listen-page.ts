import type { Phoneme } from '@phonix/core';
import { wordAudioKey } from '@phonix/core';
import { clipFile, type Manifest } from '../src/manifest';

const ACCENTS = ['us', 'uk'] as const;

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function audioCell(manifest: Manifest, key: string, accent: (typeof ACCENTS)[number]): string {
  const file = clipFile(manifest, key, accent);
  if (!file) return '<td class="missing">missing</td>';
  const ms = manifest.clips[key]?.[accent]?.durationMs;
  const label = ms ? `<small>${ms} ms</small>` : '';
  return `<td><audio controls preload="none" src="public/audio/${escapeHtml(file)}"></audio>${label}</td>`;
}

function row(manifest: Manifest, p: Phoneme): string {
  const key = `phoneme.${p.id}`;
  const word = wordAudioKey(p.example);
  const ipa = p.ipa.us === p.ipa.uk ? `/${p.ipa.us}/` : `/${p.ipa.us}/ US, /${p.ipa.uk}/ UK`;
  return [
    `<tr><th scope="row">${escapeHtml(p.id)}</th><td>${escapeHtml(ipa)}</td><td>${escapeHtml(p.example)}</td>`,
    ...ACCENTS.map((a) => audioCell(manifest, key, a)),
    ...ACCENTS.map((a) => audioCell(manifest, word, a)),
    '<td><input type="checkbox" aria-label="sounds right"></td></tr>',
  ].join('');
}

/** Self-contained QA page: no scripts from elsewhere, no network, audio from ./public/audio. */
export function renderListenPage(phonemes: readonly Phoneme[], manifest: Manifest): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src 'self'; style-src 'unsafe-inline'">
<title>PhoniX phoneme listening check</title>
<style>
body { font: 15px/1.4 system-ui, sans-serif; margin: 1.5rem; color: #1d1d1f; background: #fff; }
table { border-collapse: collapse; } th, td { border-bottom: 1px solid #ddd; padding: .3rem .5rem; text-align: left; }
audio { height: 2rem; width: 11rem; vertical-align: middle; } small { color: #666; margin-left: .3rem; }
.missing { color: #b00020; }
</style>
</head>
<body>
<h1>Phoneme listening check</h1>
<p>Open this file from <code>packages/audio/</code> (double-click or <code>open packages/audio/listen.html</code>).
For each row, play the US and UK sound, then the example word. A good sound is the pure sound a teacher models:
continuants held ("sss", "mmm"), stops short with almost no "uh". Tick the box when it sounds right; note any row that does not.</p>
<table>
<thead><tr><th>id</th><th>IPA</th><th>example</th><th>US sound</th><th>UK sound</th><th>US word</th><th>UK word</th><th>ok</th></tr></thead>
<tbody>
${phonemes.map((p) => row(manifest, p)).join('\n')}
</tbody>
</table>
</body>
</html>
`;
}
