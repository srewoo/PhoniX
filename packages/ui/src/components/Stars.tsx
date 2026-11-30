export function Stars({ count }: { readonly count: 1 | 2 | 3 }) {
  return (
    <p className="stars" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <span key={n} aria-hidden="true" className={n <= count ? 'star star--on' : 'star'}>★</span>)}
    </p>
  );
}
