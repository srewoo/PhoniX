import { clipFile, MANIFEST } from '@phonix/audio';
import type { Accent } from '@phonix/core';

/** Every sound for one accent, as paths the service worker can fetch. */
export const clipUrls = (accent: Accent): string[] =>
  Object.keys(MANIFEST.clips).flatMap((key) => { const file = clipFile(MANIFEST, key, accent); return file ? [`./audio/${file}`] : []; });

/**
 * Registers the service worker. The app itself is saved for offline use at once; the sounds (about 18 MB) are downloaded ahead only
 * when PhoniX was added to the home screen, and never against the phone's data-saver setting. Otherwise each is kept after its first play.
 */
export async function startOffline(accent: Accent): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  await navigator.serviceWorker.register('./sw.js');
  const { active } = await navigator.serviceWorker.ready;
  const installed = window.matchMedia('(display-mode: standalone)').matches;
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  if (installed && !saveData) active?.postMessage({ type: 'keep-offline', urls: clipUrls(accent) });
}
