import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './index';

describe('zod configuration', () => {
  it('turns the JIT off once the core barrel is imported (avoids a CSP-violating eval probe)', () => {
    expect(z.config().jitless).toBe(true);
  });
});
