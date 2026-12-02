import { expect, test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { passParentGate, skipSpeedSounds } from './helpers';
import { gamesSeen, hearClicked, log, note, playLesson } from './lessonBot';

// Slow, exhaustive pass for the antislop Delivery Gate (R-35). Run with: CLICKTHROUGH=1 npx playwright test clickthrough --project=desktop
test.skip(!process.env['CLICKTHROUGH'], 'set CLICKTHROUGH=1 to run the exhaustive click-through');

const ORIGIN = 'http://localhost:4173';

async function playUnits(page: Page, level: RegExp, count: number, label: string): Promise<void> {
  for (let i = 0; i < count; i++) {
    await page.getByRole('tab', { name: level }).click();
    await expect(page.getByRole('tab', { name: level })).toHaveAttribute('aria-selected', 'true');
    const play = page.getByRole('button', { name: /^play (?!owl)/i }).first();
    const title = (await play.getAttribute('aria-label')) ?? 'unit';
    await play.click();
    await playLesson(page);
    await page.getByRole('button', { name: /back to the map/i }).click();
    note(`${label}: ${title} -> played whole lesson (meet card buttons, games, check), reward screen, back to map`);
  }
}

test('click through every control of the built web app', async ({ page }) => {
  test.setTimeout(45 * 60_000);
  page.setDefaultTimeout(15_000);
  const width = Number(process.env['CLICK_WIDTH'] ?? 1280);
  await page.setViewportSize({ width, height: 900 });
  // R-03 evidence: record any moment the page is wider than the viewport, on whichever screen it happens.
  await page.addInitScript(() => {
    const w = window as unknown as { __overflows: string[] };
    w.__overflows = [];
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const px = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        if (px > 0) w.__overflows.push(`${document.querySelector('h1')?.textContent ?? 'screen'}: +${px}px`);
      });
    }).observe(document, { childList: true, subtree: true });
  });
  // Harness pacing only: drafted phoneme clips run about 3 s each, so play every clip 8x faster to keep the pass short.
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function patched(this: AudioBufferSourceNode, ...args: [number?, number?, number?]) {
      this.playbackRate.value = 8;
      return start.apply(this, args);
    };
  });
  const external: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Welcome to PhoniX' })).toBeVisible();
  await page.getByRole('button', { name: /read it to me/i }).click();
  for (const title of ['How to use it', 'How it helps your child']) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Set up my child' }).click();
  note('Welcome pages: "Read it to me", "Next" x2, "Set up my child" -> owl setup');
  for (const colour of ['Peach', 'Butter', 'Mint', 'Coral']) {
    await page.getByRole('radio', { name: new RegExp(`${colour} owl`, 'i') }).check({ force: true });
    note(`Onboarding owl radio "${colour} Owl" -> selected`);
  }
  for (const level of ['Intermediate', 'Advanced', 'Basic']) {
    await page.getByRole('radio', { name: new RegExp(`^${level}`, 'i') }).check({ force: true });
    note(`Onboarding level radio "${level}" -> selected`);
  }
  await page.getByRole('button', { name: /two minute sound check/i }).click();
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: /^use /i }).isVisible()); i++) {
    await page.getByRole('button', { name: /hear the sound/i }).click();
    await page.locator('.options__item').first().click();
    await page.waitForTimeout(500);
  }
  await page.getByRole('button', { name: /^use /i }).click();
  note('Onboarding "Not sure? Try a two minute sound check" -> placement; "Hear the sound" and answer buttons work; "Use <level>" -> back to onboarding with level suggested');
  await page.getByLabel(/your name/i).fill('Tester');
  note('Onboarding name field -> accepts text (max 20)');
  await page.getByRole('button', { name: /start my adventure/i }).click();
  note('Start my adventure -> creates profile, shows map');
  await expect(page.getByRole('tab', { name: /^basic/i })).toBeVisible();

  for (const [name, re] of [['Intermediate', /^intermediate/i], ['Advanced', /^advanced/i], ['Basic', /^basic/i]] as const) {
    await page.getByRole('tab', { name: re }).click();
    await expect(page.getByRole('tab', { name: re })).toHaveAttribute('aria-selected', 'true');
    note(`Map tab "${name}" -> selected, shows that level's worlds`);
  }

  await playUnits(page, /^basic/i, 1, 'Basic');
  const dot = page.getByRole('button', { name: /s a t p, \d stars?, play again/i });
  await dot.click();
  await page.getByRole('button', { name: /back to the map/i }).click();
  note('Map finished-unit dot "s a t p, N stars, play again" -> reopens the unit; "Back to the map (lesson)" -> map');
  await expect(page.getByRole('button', { name: /^play i n/i })).toBeVisible();
  await page.getByRole('button', { name: /^play i n/i }).click();
  await skipSpeedSounds(page);
  await page.getByRole('button', { name: /i am ready to play/i }).click();
  await page.getByRole('button', { name: /back to the map/i }).click();
  await page.getByRole('button', { name: /^play i n/i }).click();
  // "I am ready to play" moved the lesson from the meet card to game 1 (step 4 of 7: speed sounds first, the sound hunt after the meet card); reopening must resume there.
  await expect(page.getByRole('list', { name: 'Step 4 of 7' })).toBeVisible();
  await expect(page.getByRole('button', { name: /i am ready to play/i })).toHaveCount(0);
  note('Back to the map (mid-lesson, after the meet card) then reopening the unit -> resumes at the saved step (step 4 of 7, the sound hunt), not the meet card');
  await page.getByRole('button', { name: /back to the map/i }).click();

  await playUnits(page, /^basic/i, 12, 'Basic');
  note('Basic world 1 complete');
  await page.getByRole('button', { name: /^stickers$/i }).click();
  await page.getByRole('button', { name: /^read /i }).first().click();
  const next = page.getByRole('button', { name: /next page/i });
  const hearPage = page.getByRole('button', { name: /read this page to me/i });
  await hearPage.click();
  await page.locator('.story__word').first().click();
  note('Storybook: "Read this page to me" and tapping a word -> play audio, no error');
  await next.click();
  await page.getByRole('button', { name: /previous page/i }).click();
  note('Storybook "Previous page" (after Next page) -> goes back one page');
  while (await next.isVisible()) { await next.click(); }
  await page.getByRole('button', { name: /the end/i }).click();
  note('Storybook Next page (to last page) and "The end" -> back to sticker book');
  await page.getByRole('button', { name: /back to the map/i }).click();
  note('Sticker book "Back to the map" -> map');

  await page.getByRole('button', { name: /^garden/i }).click();
  await page.getByRole('button', { name: /dress your owl/i }).click();
  for (const box of await page.getByRole('checkbox').all()) {
    await box.click(); await expect(box).toBeChecked();
    await box.click(); await expect(box).not.toBeChecked();
  }
  note('Wardrobe checkboxes -> toggle on and off');
  await page.getByRole('button', { name: /back to the map/i }).click();
  note('Wardrobe "Back to the map" -> map');
  await page.getByRole('button', { name: /^garden/i }).click();
  await page.getByRole('button', { name: /back to the map/i }).click();
  note('Map "Garden" -> garden screen; "Back to the map" -> map');

  await page.getByRole('button', { name: /play owl's memory garden/i }).click();
  await page.getByRole('button', { name: /play on my own/i }).click();
  const cards = page.locator('.memory__card');
  const n = await cards.count();
  const names = new Map<number, string>();
  for (let i = 0; i + 1 < n; i += 2) {
    await cards.nth(i).click(); await cards.nth(i + 1).click();
    names.set(i, (await cards.nth(i).getAttribute('aria-label')) ?? '');
    names.set(i + 1, (await cards.nth(i + 1).getAttribute('aria-label')) ?? '');
    await page.waitForTimeout(1100);
  }
  const key = (s: string): string => s.replace(/^Word: |^Picture of /, '');
  for (const [i, nm] of names) {
    for (const [j, other] of names) {
      if (j > i && key(nm) === key(other) && nm !== other) {
        if (await cards.nth(i).isEnabled() && await cards.nth(j).isEnabled()) { await cards.nth(i).click(); await cards.nth(j).click(); await page.waitForTimeout(1100); }
      }
    }
  }
  note(`Memory garden "Play on my own" and card taps -> cards flip; matched pairs: ${await page.locator('.is-matched').count()} of ${n} cards (status: ${await page.getByRole('status').count() ? 'finished message shown' : 'not finished'})`);
  await page.getByRole('button', { name: /back to the map/i }).click();

  await playUnits(page, /^intermediate/i, 8, 'Intermediate');
  await playUnits(page, /^advanced/i, 11, 'Advanced');
  note(`Games exercised in the real browser: ${[...gamesSeen].sort().join(', ')}`);
  note(`Audio helper controls (Hear what to do, Hear the word or sound, Hear it again, Read it to me, word cards, rhyme pond Hear) clicked: ${hearClicked.size} distinct controls across ${gamesSeen.size} game kinds, no error`);

  await page.getByRole('button', { name: /switch explorer/i }).click();
  await page.getByRole('button', { name: /add an explorer/i }).click();
  await page.getByLabel(/your name/i).fill('Second');
  await page.getByRole('button', { name: /start my adventure/i }).click();
  await page.getByRole('button', { name: /switch explorer/i }).click();
  note('Map "Switch explorer" -> profile picker; "Add an explorer" -> onboarding; start -> second profile map');
  await page.getByRole('button', { name: /tester/i }).click();
  await page.getByRole('button', { name: /switch explorer/i }).click();
  note('Profile picker card "Tester" -> selects that explorer (map)');

  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  note('Picker "Grown-ups" -> parent gate; Escape closes it');
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^back$/i }).click();
  note('Parent gate "Back" -> closes it');
  await page.getByRole('button', { name: /^grown-ups$/i }).click();
  const hold = page.getByRole('button', { name: /hold for grown-ups/i });
  const hb = await hold.boundingBox();
  await page.mouse.move((hb?.x ?? 0) + 5, (hb?.y ?? 0) + 5); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up();
  await expect(hold).toBeVisible();
  note('Parent gate short press on hold button -> does nothing (needs 2 seconds)');
  await passParentGate(page);

  await expect(page.getByRole('heading', { name: /for grown-ups/i })).toBeVisible();
  note('Parent gate hold 2 seconds then correct answer typed on the keypad -> parent area');
  await parentArea(page);

  const overflows = await page.evaluate(() => (window as unknown as { __overflows: string[] }).__overflows);
  note(`Horizontal overflow check at ${width}px viewport, every DOM change of the whole pass: ${overflows.length === 0 ? 'none' : [...new Set(overflows)].join('; ')}`);
  writeFileSync(`docs/clickthrough-log-${width}.txt`, `${log.join('\n')}\n\nExternal requests: ${external.length}\n${external.join('\n')}\nConsole errors: ${errors.length}\n${errors.join('\n')}\n`);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
  expect(overflows).toEqual([]);
});

async function parentArea(page: Page): Promise<void> {
  for (const t of ['Progress', 'Settings', 'Explorers', 'How to help', 'Privacy', 'Diagnostics']) {
    await page.getByRole('tab', { name: t }).click();
    note(`Parent tab "${t}" -> opens its panel`);
    if (t === 'Settings') {
      // The radios are controlled and update after an async save, so click then assert instead of check().
      for (const l of ['UK English', 'US English', '2 per day']) { await page.getByLabel(l).click(); await expect(page.getByLabel(l)).toBeChecked(); }
      await page.getByLabel(/session time limit/i).selectOption('15'); await page.getByLabel(/session time limit/i).selectOption('');
      await page.getByLabel(/music volume/i).fill('0.5'); await page.getByLabel(/sound effects volume/i).fill('0.5');
      note('Settings: accent radios, daily goal radio, session limit select, music and effects sliders -> all accept changes, no error shown');
    }
    if (t === 'Explorers') {
      await page.getByRole('button', { name: /^delete second/i }).click();
      await page.getByRole('button', { name: /^keep$/i }).click();
      note('Explorers "Delete Second" then "Keep" -> keeps the explorer');
      await page.getByRole('button', { name: /^delete second/i }).click();
      await page.getByRole('button', { name: /yes, delete/i }).click();
      await expect(page.getByRole('button', { name: /^delete second/i })).toHaveCount(0);
      note('Explorers "Delete Second" then "Yes, delete" -> explorer removed');
    }
    if (t === 'Privacy') {
      await page.getByRole('button', { name: /^delete all data/i }).click();
      await page.getByRole('button', { name: /keep my data/i }).click();
      note('Privacy "Delete all data" then "Keep my data" -> nothing deleted');
    }
    if (t === 'Diagnostics') {
      const clear = page.getByRole('button', { name: /clear this list/i });
      if (await clear.count() === 0) {
        await expect(page.getByText(/no problems recorded/i)).toBeVisible();
        note('Diagnostics -> empty state "No problems recorded" (no sound or storage failure during the whole pass); "Clear this list" is only rendered when there are entries, so it was NOT clicked');
      } else {
        await clear.click();
        note('Diagnostics "Clear this list" -> list cleared');
      }
    }
  }
  await page.getByRole('tab', { name: 'Privacy' }).click();
  await page.getByRole('button', { name: /^delete all data/i }).click();
  await page.getByRole('button', { name: /yes, delete everything/i }).click();
  note('Privacy "Delete all data" then "Yes, delete everything" -> all data removed');
  await expect(page.getByRole('heading', { name: 'Welcome to PhoniX' })).toBeVisible();
  note('After delete-all the app returns to the first-run welcome');
}
