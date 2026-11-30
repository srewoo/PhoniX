import { garden } from '@phonix/core';
import type { AppState, Screen } from './appStore';

export const lessonsToday = (s: AppState, today: string): number => s.progress?.lessonsByDay[today] ?? 0;
export const goalMet = (s: AppState, today: string): boolean => lessonsToday(s, today) >= s.household.dailyGoal;
export const gardenOf = (s: AppState, today: string) => garden(s.progress?.playDays ?? [], today);
export const sessionOver = (s: AppState, now: number): boolean =>
  s.household.sessionMinutes !== null && now - s.sessionStartedAt >= s.household.sessionMinutes * 60_000;

export const resetScreen = (s: Pick<AppState, 'profile' | 'profiles'>): Screen =>
  s.profile ? { name: 'map' } : s.profiles.length ? { name: 'profiles' } : { name: 'onboarding' };
