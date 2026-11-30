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
