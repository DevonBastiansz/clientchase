import type { ReminderDay } from "./reminders";

export const REMINDER_DAYS: ReminderDay[] = [3, 7, 14];

export function ageInDays(createdAt: string, now = new Date()): number {
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return 0;
  const diff = now.getTime() - created.getTime();
  return Math.floor(diff / (24 * 60 * 60 * 1000));
}

export function dueReminderDay(input: {
  createdAt: string;
  sentDays: number[];
  now?: Date;
}): ReminderDay | null {
  const age = ageInDays(input.createdAt, input.now);
  const sent = new Set(input.sentDays);
  for (const day of REMINDER_DAYS) {
    if (age >= day && !sent.has(day)) return day;
  }
  return null;
}
