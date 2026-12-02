// Renders the Chrome Web Store images from compose.html.
// Run from the repo root after `STORE_ASSETS=1 npx playwright test apps/web/e2e/store-assets.spec.ts --project=desktop`:
//   node release/chrome-web-store/src/render.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '..');
const owl = readFileSync(join(here, 'owl.svg'), 'utf8');
const page = pathToFileURL(join(here, 'compose.html')).href;

const jobs = [
  ...[1, 2, 3, 4, 5].map((n) => ({ hash: `shot-${n}`, w: 1280, h: 800, file: `screenshot-${n}.png` })),
  { hash: 'tile', w: 440, h: 280, file: 'promo-small-440x280.png' },
  { hash: 'marquee', w: 1400, h: 560, file: 'promo-marquee-1400x560.png' },
  ...[16, 32, 48, 128].map((s) => ({ hash: 'icon', w: s, h: s, file: `icon-${s}.png`, icon: s, transparent: true })),
];

const browser = await chromium.launch();
mkdirSync(join(out, 'store'), { recursive: true });
for (const job of jobs) {
  const ctx = await browser.newContext({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.addInitScript(([svg, icon]) => { window.OWL = svg; window.ICON = icon; }, [owl, job.icon ?? 0]);
  await p.goto(`${page}#${job.hash}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  await p.screenshot({ path: join(out, 'store', job.file), omitBackground: job.transparent === true });
  await ctx.close();
  console.log('wrote', job.file);
}
await browser.close();
