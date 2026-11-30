import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './manifest';

describe('audio manifest zod configuration', () => {
  it('has zod jitless on before the manifest is parsed', () => {
    expect(z.config().jitless).toBe(true);
  });
});
