/** Cache names carry a version, so a new build (or re-rendered clips) never serves an old file. */
export const shellCache = (version: string): string => `phonix-shell-${version}`;
export const clipCache = (version: string): string => `phonix-clips-${version}`;

/** PhoniX caches of other versions; caches of anything else on this origin are left alone. */
export const staleCaches = (names: readonly string[], keep: readonly string[]): string[] =>
  names.filter((n) => n.startsWith('phonix-') && !keep.includes(n));

export type Route = 'page' | 'media' | 'shell' | 'ignore';

/** What the service worker does with a request: only GETs for this site are ever touched. */
export function routeFor(request: { readonly method: string; readonly url: string; readonly mode: string }, scope: string): Route {
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return 'ignore';
  if (request.mode === 'navigate') return 'page';
  return /\/(audio|pictures)\//.test(request.url) ? 'media' : 'shell';
}

/** Splits the clip list so a phone downloads a few files at a time. */
export function batches<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
