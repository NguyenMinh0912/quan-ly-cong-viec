import { format, subDays } from 'date-fns';
import type { Habit, HabitLog } from '../db';

/** Thời lượng (phút) của một lần ghi; đang chạy thì tính tới hiện tại. */
export function logMinutes(log: HabitLog, now = Date.now()): number {
  return Math.max(0, Math.round(((log.endAt ?? now) - log.startAt) / 60000));
}

/** Ngày được tính cho một lần ghi = ngày kết thúc (giấc ngủ 23h→6h tính cho ngày thức dậy). */
export function logDay(log: HabitLog): string {
  return format(new Date(log.endAt ?? Date.now()), 'yyyy-MM-dd');
}

export function minutesByDay(logs: HabitLog[], habitId: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of logs) {
    if (l.habitId !== habitId) continue;
    const d = logDay(l);
    m.set(d, (m.get(d) ?? 0) + logMinutes(l));
  }
  return m;
}

export function goalMet(habit: Habit, minutes: number): boolean {
  return habit.goalKind === 'max' ? minutes <= habit.targetMinutes : minutes >= habit.targetMinutes;
}

/** Chuỗi ngày đạt mục tiêu liên tiếp (tính đến hôm qua, cộng hôm nay nếu đã đạt). */
export function streak(habit: Habit, logs: HabitLog[]): number {
  const m = minutesByDay(logs, habit.id);
  if (m.size === 0) return 0;
  const first = [...m.keys()].sort()[0];
  let count = 0;
  const today = new Date();
  const todayKey = format(today, 'yyyy-MM-dd');
  if (goalMet(habit, m.get(todayKey) ?? 0) && (habit.goalKind === 'min' || m.has(todayKey))) count++;
  for (let i = 1; i < 366; i++) {
    const key = format(subDays(today, i), 'yyyy-MM-dd');
    if (key < first) break;
    if (!goalMet(habit, m.get(key) ?? 0)) break;
    count++;
  }
  return count;
}

export function fmtMinutes(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}p`;
  return m === 0 ? `${h}g` : `${h}g${String(m).padStart(2, '0')}`;
}

export const HABIT_TYPE_LABEL = {
  sleep: 'Ngủ',
  reading: 'Đọc sách',
  entertainment: 'Giải trí',
  sport: 'Thể thao',
  other: 'Khác',
} as const;
