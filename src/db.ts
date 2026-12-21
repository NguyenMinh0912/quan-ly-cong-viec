import Dexie, { type Table } from 'dexie';

/** Trường chung cho mọi bản ghi — phục vụ đồng bộ (gộp theo updatedAt, xoá mềm). */
export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deleted?: 0 | 1;
}

export type Priority = 1 | 2 | 3; // 1 thấp, 2 trung bình, 3 cao
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';

/** Cấp 1 — Danh mục */
export interface Category extends Base {
  name: string;
  color: string;
  order: number;
}

/** Cấp 2 — Công việc con thuộc danh mục */
export interface Task extends Base {
  categoryId: string;
  title: string;
  note?: string;
  priority: Priority;
  dueDate?: string; // yyyy-MM-dd
  dueTime?: string; // HH:mm
  recurrence: Recurrence;
  done: 0 | 1;
  completedAt?: number;
  order: number;
  /** Bản lưu lịch sử của một lần hoàn thành việc lặp lại */
  fromRecurringId?: string;
}

/** Cấp 3 — Công việc chi tiết */
export interface SubTask extends Base {
  taskId: string;
  title: string;
  done: 0 | 1;
  completedAt?: number;
  order: number;
}

export type HabitType = 'sleep' | 'reading' | 'entertainment' | 'sport' | 'other';

export interface Habit extends Base {
  name: string;
  type: HabitType;
  color: string;
  targetMinutes: number; // mục tiêu mỗi ngày
  /** 'min' = cần đạt tối thiểu, 'max' = không nên vượt quá (vd: giải trí) */
  goalKind: 'min' | 'max';
  order: number;
}

export interface HabitLog extends Base {
  habitId: string;
  startAt: number;
  endAt?: number; // chưa có = đang bấm giờ
  note?: string;
}

export interface Meta {
  key: string;
  value: unknown;
}

export const SYNC_TABLES = ['categories', 'tasks', 'subtasks', 'habits', 'habitLogs'] as const;
export type SyncTableName = (typeof SYNC_TABLES)[number];

class AppDB extends Dexie {
  categories!: Table<Category, string>;
  tasks!: Table<Task, string>;
  subtasks!: Table<SubTask, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  /** Dữ liệu riêng của thiết bị, KHÔNG đồng bộ (thư mục sync, thời điểm sync...) */
  meta!: Table<Meta, string>;

  constructor() {
    super('quan-ly-cong-viec');
    this.version(1).stores({
      categories: 'id, updatedAt',
      tasks: 'id, categoryId, updatedAt, dueDate',
      subtasks: 'id, taskId, updatedAt',
      habits: 'id, updatedAt',
      habitLogs: 'id, habitId, startAt, updatedAt',
      meta: 'key',
    });
  }
}

export const db = new AppDB();

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

// ---- Thông báo thay đổi cục bộ (để kích hoạt đồng bộ tự động) ----
type Listener = () => void;
const listeners = new Set<Listener>();
export function onLocalChange(fn: Listener) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emitChange() {
  listeners.forEach((fn) => fn());
}

type AnyTable = Table<any, string>;

export async function create<T extends Base>(table: Table<T, string>, data: Omit<T, keyof Base> & { id?: string }): Promise<T> {
  const t = Date.now();
  const rec = { ...data, id: data.id ?? newId(), createdAt: t, updatedAt: t } as T;
  await table.put(rec);
  emitChange();
  return rec;
}

export async function patch<T extends Base>(table: Table<T, string>, id: string, changes: Partial<T>) {
  await (table as AnyTable).update(id, { ...changes, updatedAt: Date.now() });
  emitChange();
}

/** Xoá mềm — giữ lại "bia mộ" để thiết bị khác biết bản ghi đã bị xoá. */
async function softDeleteMany(table: AnyTable, ids: string[]) {
  const t = Date.now();
  await Promise.all(ids.map((id) => table.update(id, { deleted: 1, updatedAt: t })));
}

export async function deleteSubTask(id: string) {
  await softDeleteMany(db.subtasks, [id]);
  emitChange();
}

export async function deleteTask(id: string) {
  await db.transaction('rw', db.tasks, db.subtasks, async () => {
    const subs = await db.subtasks.where('taskId').equals(id).primaryKeys();
    await softDeleteMany(db.subtasks, subs);
    await softDeleteMany(db.tasks, [id]);
  });
  emitChange();
}

export async function deleteCategory(id: string) {
  await db.transaction('rw', db.tasks, db.subtasks, db.categories, async () => {
    const taskIds = await db.tasks.where('categoryId').equals(id).primaryKeys();
    const subIds = await db.subtasks.where('taskId').anyOf(taskIds).primaryKeys();
    await softDeleteMany(db.subtasks, subIds);
    await softDeleteMany(db.tasks, taskIds);
    await softDeleteMany(db.categories, [id]);
  });
  emitChange();
}

export async function deleteHabit(id: string) {
  await db.transaction('rw', db.habits, db.habitLogs, async () => {
    const logIds = await db.habitLogs.where('habitId').equals(id).primaryKeys();
    await softDeleteMany(db.habitLogs, logIds);
    await softDeleteMany(db.habits, [id]);
  });
  emitChange();
}

export async function deleteHabitLog(id: string) {
  await softDeleteMany(db.habitLogs, [id]);
  emitChange();
}

export const alive = <T extends Base>(r: T) => !r.deleted;

// ---- Meta (cài đặt riêng thiết bị) ----
export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value });
}

// ---- Dữ liệu khởi tạo — id cố định để 2 thiết bị không tạo trùng ----
export async function seedIfEmpty() {
  const t = 1; // updatedAt rất nhỏ: mọi chỉnh sửa thật sẽ thắng khi gộp
  if ((await db.categories.count()) === 0) {
    await db.categories.bulkPut([
      { id: 'seed-cat-chung', name: 'Chung', color: '#4f46e5', order: 0, createdAt: t, updatedAt: t },
      { id: 'seed-cat-congviec', name: 'Công việc', color: '#0891b2', order: 1, createdAt: t, updatedAt: t },
      { id: 'seed-cat-canhan', name: 'Cá nhân', color: '#db2777', order: 2, createdAt: t, updatedAt: t },
    ]);
  }
  if ((await db.habits.count()) === 0) {
    await db.habits.bulkPut([
      { id: 'seed-habit-sleep', name: 'Ngủ', type: 'sleep', color: '#6366f1', targetMinutes: 450, goalKind: 'min', order: 0, createdAt: t, updatedAt: t },
      { id: 'seed-habit-reading', name: 'Đọc sách', type: 'reading', color: '#f59e0b', targetMinutes: 30, goalKind: 'min', order: 1, createdAt: t, updatedAt: t },
      { id: 'seed-habit-fun', name: 'Giải trí', type: 'entertainment', color: '#ec4899', targetMinutes: 90, goalKind: 'max', order: 2, createdAt: t, updatedAt: t },
      { id: 'seed-habit-sport', name: 'Thể thao', type: 'sport', color: '#10b981', targetMinutes: 30, goalKind: 'min', order: 3, createdAt: t, updatedAt: t },
    ]);
  }
}
