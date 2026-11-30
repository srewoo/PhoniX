export {};

if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest');
  // @ts-expect-error fake-indexeddb/auto has no typings in its exports map (side-effect import only)
  await import('fake-indexeddb/auto');
}
