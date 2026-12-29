import { openOrFocusApp, type ChromeLike } from './openOrFocusApp';

const report = (e: unknown) => console.error('PhoniX: could not open the app', e);

/** Toolbar click: focus the open PhoniX tab, or open one. */
export function onActionClicked(api: ChromeLike): void {
  openOrFocusApp(api).catch(report);
}

/** First install only: show the app right away so a parent sees it. */
export function onInstalled(api: ChromeLike, details: { readonly reason: string }): void {
  if (details.reason === 'install') openOrFocusApp(api).catch(report);
}

const WORD = /^[a-z][a-z']{0,29}$/;

/** "phonix ship" in the address bar: opens the word ready to sound out. Anything that is not one plain word just opens the app. */
export function onOmniboxEntered(api: ChromeLike, text: string): void {
  const word = text.trim().toLowerCase();
  openOrFocusApp(api, WORD.test(word) ? `#word=${encodeURIComponent(word)}` : '').catch(report);
}
