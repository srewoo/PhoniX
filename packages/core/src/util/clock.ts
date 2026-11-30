export interface Clock {
  today(): string;
  now(): number;
}

export const systemClock: Clock = {
  today: () => new Date().toLocaleDateString('en-CA'),
  now: () => Date.now(),
};

export function fixedClock(day: string, now = 0): Clock {
  return { today: () => day, now: () => now };
}
