export {};

if (typeof window !== 'undefined') {
  await import('@testing-library/jest-dom/vitest');
  const { cleanup } = await import('@testing-library/react');
  const { afterEach } = await import('vitest');
  afterEach(cleanup);
  // @ts-expect-error fake-indexeddb/auto has no typings in its exports map (side-effect import only)
  await import('fake-indexeddb/auto');
  // jsdom 25 has no PointerEvent; React's onPointer* handlers and the parent gate test need one.
  if (typeof window.PointerEvent === 'undefined') {
    class PointerEventPolyfill extends MouseEvent {}
    Object.defineProperty(window, 'PointerEvent', { value: PointerEventPolyfill, configurable: true });
  }
}
