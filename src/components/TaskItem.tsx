import { useState } from 'react';
import { create, db, deleteSubTask, deleteTask, patch, type Category, type SubTask, type Task } from '../db';
import { DUE_LABEL, DUE_STYLE, PRIORITY_DOT, RECURRENCE_LABEL, dueState, formatDue, toggleTask } from '../lib/tasks';
import { confirmAsk } from './ui';

interface Props {
  task: Task;
  subtasks: SubTask[];
  category?: Category;
  onEdit: (t: Task) => void;
}

function Check({ checked, onChange, small }: { checked: boolean; onChange: () => void; small?: boolean }) {
  const size = small ? 'h-5 w-5' : 'h-6 w-6';
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={`${size} flex shrink-0 items-center justify-center rounded-full border-2 transition ${
        checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 hover:border-emerald-400'
      }`}
      aria-label={checked ? 'Bỏ hoàn thành' : 'Hoàn thành'}
    >
      {checked && (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M4 10l4 4 8-8" />
        </svg>
      )}
    </button>
  );
}

export function TaskItem({ task, subtasks, category, onEdit }: Props) {
  const [open, setOpen] = useState(false);
  const [newSub, setNewSub] = useState('');
  const state = dueState(task);
  const subs = subtasks.filter((s) => s.taskId === task.id && !s.deleted).sort((a, b) => a.order - b.order);
  const doneSubs = subs.filter((s) => s.done).length;

  async function addSub(e: React.FormEvent) {
    e.preventDefault();
    if (!newSub.trim()) return;
    await create<SubTask>(db.subtasks, { taskId: task.id, title: newSub.trim(), done: 0, order: Date.now() });
    setNewSub('');
  }

  return (
    <div className={`rounded-xl border bg-white shadow-sm ${state === 'overdue' ? 'border-red-200' : 'border-slate-200'}`}>
      <div className="flex cursor-pointer items-start gap-3 p-3" onClick={() => setOpen(!open)}>
        <Check checked={!!task.done} onChange={() => toggleTask(task)} />
        <div className="min-w-0 flex-1">
          <div className={`flex items-center gap-2 ${task.done ? 'text-slate-400 line-through' : ''}`}>
            <span className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`} title="Mức ưu tiên" />
            <span className="break-words font-medium">{task.title}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            {category && (
              <span className="rounded-full px-2 py-0.5 text-white" style={{ background: category.color }}>
                {category.name}
              </span>
            )}
            {(task.dueDate || task.done) && (
              <span className={`rounded-full px-2 py-0.5 ${DUE_STYLE[state]}`}>
                {state === 'done' ? DUE_LABEL.done : state === 'overdue' ? `${DUE_LABEL.overdue} · ${formatDue(task)}` : formatDue(task)}
              </span>
            )}
            {task.recurrence !== 'none' && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-violet-700">↻ {RECURRENCE_LABEL[task.recurrence]}</span>}
            {subs.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                ☑ {doneSubs}/{subs.length}
              </span>
            )}
          </div>
          {subs.length > 0 && !open && (
            <div className="mt-2 h-1 overflow-hidden rounded bg-slate-100">
              <div className="h-full bg-emerald-400" style={{ width: `${(doneSubs / subs.length) * 100}%` }} />
            </div>
          )}
        </div>
        <span className={`mt-1 text-slate-400 transition ${open ? 'rotate-90' : ''}`}>›</span>
      </div>

      {open && (
        <div className="border-t border-slate-100 px-3 pb-3 pt-2">
          {task.note && <p className="mb-2 whitespace-pre-wrap text-sm text-slate-600">{task.note}</p>}
          <div className="mb-1 text-xs font-semibold uppercase text-slate-400">Công việc chi tiết</div>
          <ul className="space-y-1">
            {subs.map((s) => (
              <li key={s.id} className="group flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-50">
                <Check small checked={!!s.done} onChange={() => patch(db.subtasks, s.id, { done: s.done ? 0 : 1, completedAt: s.done ? undefined : Date.now() })} />
                <span className={`flex-1 text-sm ${s.done ? 'text-slate-400 line-through' : ''}`}>{s.title}</span>
                <button className="px-1 text-slate-300 hover:text-red-500" onClick={() => deleteSubTask(s.id)} aria-label="Xoá">
                  ×
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={addSub} className="mt-1 flex gap-2">
            <input
              className="flex-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
              placeholder="+ Thêm việc chi tiết"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
            />
          </form>
          <div className="mt-3 flex justify-end gap-2 text-sm">
            <button className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100" onClick={() => onEdit(task)}>
              Sửa
            </button>
            <button
              className="rounded-lg px-3 py-1.5 text-red-600 hover:bg-red-50"
              onClick={() => confirmAsk(`Xoá "${task.title}" và các việc chi tiết?`) && deleteTask(task.id)}
            >
              Xoá
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
