let counter = 0;

/** randomUUID needs a secure context; fall back to getRandomValues v4, then time + counter. */
export function newId(c: Partial<Crypto> | null = globalThis.crypto ?? null, now: () => number = Date.now): string {
  if (c?.randomUUID) return c.randomUUID();
  if (c?.getRandomValues) {
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] ?? 0) & 0x0f | 0x40;
    b[8] = (b[8] ?? 0) & 0x3f | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  counter += 1;
  return `id-${now().toString(36)}-${counter.toString(36)}`;
}
