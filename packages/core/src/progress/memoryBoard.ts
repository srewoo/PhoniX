import { z } from 'zod';

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The Memory Garden board dealt today, kept so a child who leaves comes back to the same board (spec section 6). */
export const MemoryBoardSchema = z.object({
  day: isoDay,
  players: z.union([z.literal(1), z.literal(2)]),
  cards: z.array(z.object({
    id: z.number().int().min(0),
    pair: z.number().int().min(0),
    face: z.enum(['word', 'picture']),
    label: z.string().max(60),
    word: z.string().max(60),
  }).strict()).max(40),
  finished: z.boolean(),
}).strict();

export type MemoryBoard = z.output<typeof MemoryBoardSchema>;

export function parseMemoryBoard(raw: unknown): MemoryBoard | null {
  const parsed = MemoryBoardSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
