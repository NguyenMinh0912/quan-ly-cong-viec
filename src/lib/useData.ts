import { useLiveQuery } from 'dexie-react-hooks';
import { alive, db } from '../db';

export function useTaskData() {
  const categories = useLiveQuery(async () => (await db.categories.toArray()).filter(alive).sort((a, b) => a.order - b.order), []) ?? [];
  const tasks = useLiveQuery(async () => (await db.tasks.toArray()).filter(alive), []) ?? [];
  const subtasks = useLiveQuery(async () => (await db.subtasks.toArray()).filter(alive), []) ?? [];
  const catMap = new Map(categories.map((c) => [c.id, c]));
  // Ẩn việc thuộc danh mục đã bị xoá (phòng khi dữ liệu đồng bộ về chưa đủ)
  const visibleTasks = tasks.filter((t) => catMap.has(t.categoryId));
  return { categories, tasks: visibleTasks, subtasks, catMap };
}

export function useHabitData() {
  const habits = useLiveQuery(async () => (await db.habits.toArray()).filter(alive).sort((a, b) => a.order - b.order), []) ?? [];
  const logs = useLiveQuery(async () => (await db.habitLogs.toArray()).filter(alive), []) ?? [];
  return { habits, logs };
}
