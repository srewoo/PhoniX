import type { CSSProperties } from 'react';

/** The earned stars pop in one after another (CSS `star--pop`, delayed by `--i`; nothing here waits on input). */
export function Stars({ count }: { readonly count: 1 | 2 | 3 }) {
  return (
    <p className="stars" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} aria-hidden="true" className={n <= count ? 'star star--on star--pop' : 'star'} style={{ '--i': n - 1 } as CSSProperties}>★</span>
      ))}
    </p>
  );
}
