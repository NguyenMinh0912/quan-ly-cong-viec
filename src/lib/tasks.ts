import { addDays, addMonths, addWeeks, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { db, newId, patch, type Task } from '../db';

export type DueState = 'done' | 'overdue' | 'today' | 'soon' | 'later' | 'none';

export const todayStr = () => format(new Date(), 'yyyy-MM-dd');

export function soonDays(): number {
  return Number(localStorage.getItem('soonDays') ?? 3);
}

export function dueState(task: Task, now = new Date()): DueState {
  if (task.done) return 'done';
  if (!task.dueDate) return 'none';
  const diff = differenceInCalendarDays(parseISO(task.dueDate), now);
  if (diff < 0) return 'overdue';
  if (diff === 0) {
    if (task.dueTime && format(now, 'HH:mm') > task.dueTime) return 'overdue';
    return 'today';
  }
  if (diff <= soonDays()) return 'soon';
  return 'later';
}

export const DUE_LABEL: Record<DueState, string> = {
  done: 'Đã xong',
  overdue: 'Quá hạn',
  today: 'Hôm nay',
  soon: 'Sắp đến hạn',
  later: 'Còn hạn',
  none: 'Không hạn',
};

export const DUE_STYLE: Record<DueState, string> = {
  done: 'bg-emerald-100 text-emerald-700',
  overdue: 'bg-red-100 text-red-700',
  today: 'bg-amber-100 text-amber-800',
  soon: 'bg-sky-100 text-sky-700',
  later: 'bg-slate-100 text-slate-600',
  none: 'bg-slate-100 text-slate-500',
};

export const PRIORITY_LABEL = { 1: 'Thấp', 2: 'Trung bình', 3: 'Cao' } as const;
export const PRIORITY_DOT = { 1: 'bg-slate-300', 2: 'bg-amber-400', 3: 'bg-red-500' } as const;

export const RECURRENCE_LABEL = { none: 'Không lặp', daily: 'Hằng ngày', weekly: 'Hằng tuần', monthly: 'Hằng tháng' } as const;

export function formatDue(task: Task): string {
  if (!task.dueDate) return '';
  const d = parseISO(task.dueDate);
  const diff = differenceInCalendarDays(d, new Date());
  let s: string;
  if (diff === 0) s = 'Hôm nay';
  else if (diff === 1) s = 'Ngày mai';
  else if (diff === -1) s = 'Hôm qua';
  else s = format(d, 'dd/MM/yyyy');
  return task.dueTime ? `${s} ${task.dueTime}` : s;
}

function nextDue(task: Task): string {
  const base = task.dueDate ? parseISO(task.dueDate) : new Date();
  const today = new Date();
  let d = base;
  const step = (x: Date) =>
    task.recurrence === 'daily' ? addDays(x, 1) : task.recurrence === 'weekly' ? addWeeks(x, 1) : addMonths(x, 1);
  // Nhảy tới kỳ kế tiếp sau hôm nay (bỏ qua các kỳ đã lỡ)
  do d = step(d);
  while (differenceInCalendarDays(d, today) < 0);
  return format(d, 'yyyy-MM-dd');
}

/**
 * Đánh dấu hoàn thành / bỏ hoàn thành.
 * Việc lặp lại: lưu một bản lịch sử "đã xong" (để thống kê), rồi dời hạn sang kỳ sau
 * và đặt lại các việc chi tiết về chưa xong.
 */
export async function toggleTask(task: Task) {
  if (task.done) {
    await patch(db.tasks, task.id, { done: 0, completedAt: undefined });
    return;
  }
  const now = Date.now();
  if (task.recurrence === 'none') {
    await patch(db.tasks, task.id, { done: 1, completedAt: now });
    return;
  }
  await db.transaction('rw', db.tasks, db.subtasks, async () => {
    await db.tasks.put({
      ...task,
      id: newId(),
      recurrence: 'none',
      done: 1,
      completedAt: now,
      createdAt: now,
      updatedAt: now,
      fromRecurringId: task.id,
    });
    const subs = await db.subtasks.where('taskId').equals(task.id).toArray();
    for (const s of subs) if (s.done) await db.subtasks.update(s.id, { done: 0, completedAt: undefined, updatedAt: now });
  });
  await patch(db.tasks, task.id, { dueDate: nextDue(task) });
}

export function sortTasks(a: Task, b: Task): number {
  if (a.done !== b.done) return a.done - b.done;
  const ad = a.dueDate ? a.dueDate + (a.dueTime ?? '99') : '9999';
  const bd = b.dueDate ? b.dueDate + (b.dueTime ?? '99') : '9999';
  if (ad !== bd) return ad < bd ? -1 : 1;
  if (a.priority !== b.priority) return b.priority - a.priority;
  return a.order - b.order;
}
