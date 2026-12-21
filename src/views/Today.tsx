import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { useState } from 'react';
import { create, db, type Task } from '../db';
import { TaskForm } from '../components/TaskForm';
import { TaskItem } from '../components/TaskItem';
import { Section } from '../components/ui';
import { dueState, sortTasks, todayStr } from '../lib/tasks';
import { useTaskData } from '../lib/useData';

export function Today() {
  const { categories, tasks, subtasks, catMap } = useTaskData();
  const [quick, setQuick] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);

  const open = tasks.filter((t) => !t.done).sort(sortTasks);
  const overdue = open.filter((t) => dueState(t) === 'overdue');
  const today = open.filter((t) => dueState(t) === 'today');
  const soon = open.filter((t) => dueState(t) === 'soon');
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const doneToday = tasks.filter((t) => t.done && (t.completedAt ?? 0) >= startOfToday).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));

  const totalToday = overdue.length + today.length + doneToday.length;
  const pct = totalToday ? Math.round((doneToday.length / totalToday) * 100) : 0;

  async function addQuick(e: React.FormEvent) {
    e.preventDefault();
    if (!quick.trim() || !categories[0]) return;
    await create<Task>(db.tasks, {
      title: quick.trim(),
      categoryId: categories[0].id,
      dueDate: todayStr(),
      priority: 2,
      recurrence: 'none',
      done: 0,
      order: Date.now(),
    });
    setQuick('');
  }

  const list = (items: Task[]) => (
    <div className="space-y-2">
      {items.map((t) => (
        <TaskItem key={t.id} task={t} subtasks={subtasks} category={catMap.get(t.categoryId)} onEdit={setEditing} />
      ))}
    </div>
  );

  return (
    <div>
      <div className="mb-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-4 text-white shadow">
        <div className="text-sm capitalize opacity-80">{format(new Date(), 'EEEE, dd/MM/yyyy', { locale: vi })}</div>
        <div className="mt-1 text-2xl font-bold">
          {doneToday.length}/{totalToday} việc hôm nay
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex gap-4 text-sm">
          <span>🔴 Quá hạn: {overdue.length}</span>
          <span>🟡 Hôm nay: {today.length}</span>
          <span>🔵 Sắp tới: {soon.length}</span>
        </div>
      </div>

      <form onSubmit={addQuick} className="mb-5 flex gap-2">
        <input
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
          placeholder={`Thêm nhanh việc hôm nay (vào "${categories[0]?.name ?? ''}")`}
          value={quick}
          onChange={(e) => setQuick(e.target.value)}
        />
        <button className="rounded-xl bg-indigo-600 px-4 text-2xl text-white" aria-label="Thêm">
          +
        </button>
      </form>

      {overdue.length > 0 && (
        <Section title="Quá hạn" count={overdue.length} tone="text-red-600">
          {list(overdue)}
        </Section>
      )}
      <Section title="Hôm nay" count={today.length} tone="text-amber-700">
        {today.length ? list(today) : <p className="text-sm text-slate-400">Không còn việc nào hạn hôm nay 🎉</p>}
      </Section>
      {soon.length > 0 && (
        <Section title="Sắp đến hạn" count={soon.length} tone="text-sky-700">
          {list(soon)}
        </Section>
      )}
      {doneToday.length > 0 && (
        <Section title="Đã xong hôm nay" count={doneToday.length} tone="text-emerald-700">
          {list(doneToday)}
        </Section>
      )}

      {editing && <TaskForm categories={categories} task={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
