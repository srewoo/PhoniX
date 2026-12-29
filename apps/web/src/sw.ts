/// <reference lib="webworker" />
import { batches, clipCache, routeFor, shellCache, staleCaches } from './swCache';

/** Filled in at build time by the `offline` plugin in vite.config.ts. */
declare const __PHONIX_BUILD__: { readonly version: string; readonly clips: string; readonly files: readonly string[] };
declare const self: ServiceWorkerGlobalScope;

const SHELL = shellCache(__PHONIX_BUILD__.version);
const CLIPS = clipCache(__PHONIX_BUILD__.clips);
const AT_ONCE = 8;
/** Files here are the same for every request, but a server's `Vary: Origin` would hide a saved script from the page that needs it. */
const ANY: CacheQueryOptions = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(['./', ...__PHONIX_BUILD__.files])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all(staleCaches(await caches.keys(), [SHELL, CLIPS]).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

/** Newest page when there is a network, the saved one when there is not. */
async function page(request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch (error) {
    const saved = await (await caches.open(SHELL)).match('./', ANY);
    if (saved) return saved;
    throw error;
  }
}

async function cacheFirst(request: Request, name: string, keep: boolean): Promise<Response> {
  const cache = await caches.open(name);
  const saved = await cache.match(request, ANY);
  if (saved) return saved;
  const response = await fetch(request);
  if (keep && response.status === 200) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const route = routeFor(event.request, self.registration.scope);
  if (route === 'page') event.respondWith(page(event.request));
  else if (route === 'media') event.respondWith(cacheFirst(event.request, CLIPS, true));
  else if (route === 'shell') event.respondWith(cacheFirst(event.request, SHELL, false));
});

/** Downloads the clips the page asks for, a few at a time. One that fails is fetched again when it is needed. */
async function keepOffline(urls: readonly string[]): Promise<void> {
  const cache = await caches.open(CLIPS);
  for (const batch of batches(urls, AT_ONCE)) {
    await Promise.all(batch.map(async (url) => {
      if (await cache.match(url, ANY)) return;
      await cache.add(url).catch(() => undefined);
    }));
  }
}

self.addEventListener('message', (event) => {
  const data: unknown = event.data;
  if (typeof data !== 'object' || data === null || (data as { type?: unknown }).type !== 'keep-offline') return;
  const urls = (data as { urls?: unknown }).urls;
  if (Array.isArray(urls)) event.waitUntil(keepOffline(urls.filter((u): u is string => typeof u === 'string' && u.startsWith('./'))));
});
