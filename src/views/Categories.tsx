import { useState } from 'react';
import { create, db, deleteCategory, patch, type Category, type Task } from '../db';
import { TaskForm } from '../components/TaskForm';
import { TaskItem } from '../components/TaskItem';
import { ColorPicker, Field, Modal, btn, confirmAsk, inputCls } from '../components/ui';
import { dueState, sortTasks } from '../lib/tasks';
import { useTaskData } from '../lib/useData';

type Filter = 'open' | 'overdue' | 'done' | 'all';
const FILTERS: [Filter, string][] = [
  ['open', 'Chưa xong'],
  ['overdue', 'Quá hạn'],
  ['done', 'Đã xong'],
  ['all', 'Tất cả'],
];

function CategoryForm({ cat, count, onClose }: { cat?: Category; count: number; onClose: () => void }) {
  const [name, setName] = useState(cat?.name ?? '');
  const [color, setColor] = useState(cat?.color ?? '#4f46e5');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (cat) await patch(db.categories, cat.id, { name: name.trim(), color });
    else await create<Category>(db.categories, { name: name.trim(), color, order: count });
    onClose();
  }
  return (
    <Modal title={cat ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Tên danh mục">
          <input autoFocus className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Màu">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        <div className="mt-4 flex justify-between">
          {cat ? (
            <button
              type="button"
              className={btn.danger}
              onClick={async () => {
                if (confirmAsk(`Xoá danh mục "${cat.name}" cùng toàn bộ công việc bên trong?`)) {
                  await deleteCategory(cat.id);
                  onClose();
                }
              }}
            >
              Xoá danh mục
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btn.ghost} onClick={onClose}>
              Huỷ
            </button>
            <button className={btn.primary}>Lưu</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

export function Categories() {
  const { categories, tasks, subtasks } = useTaskData();
  const [filter, setFilter] = useState<Filter>('open');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [taskForm, setTaskForm] = useState<{ task?: Task; categoryId?: string } | null>(null);
  const [catForm, setCatForm] = useState<{ cat?: Category } | null>(null);
  const [query, setQuery] = useState('');

  const match = (t: Task) => {
    if (query && !t.title.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === 'open') return !t.done;
    if (filter === 'done') return !!t.done;
    if (filter === 'overdue') return dueState(t) === 'overdue';
    return true;
  };

  async function move(cat: Category, dir: -1 | 1) {
    const i = categories.findIndex((c) => c.id === cat.id);
    const other = categories[i + dir];
    if (!other) return;
    await patch(db.categories, cat.id, { order: other.order });
    await patch(db.categories, other.id, { order: cat.order === other.order ? cat.order + dir : cat.order });
  }

  return (
    <div>
      <input className={`${inputCls} mb-3`} placeholder="🔍 Tìm công việc..." value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {FILTERS.map(([f, label]) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${filter === f ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {categories.map((cat, idx) => {
          const all = tasks.filter((t) => t.categoryId === cat.id);
          const items = all.filter(match).sort(sortTasks);
          const done = all.filter((t) => t.done).length;
          const isCol = collapsed[cat.id];
          return (
            <div key={cat.id} className="rounded-2xl bg-slate-100/70 p-2">
              <div className="flex items-center gap-2 px-1 py-1">
                <button className="flex flex-1 items-center gap-2 text-left" onClick={() => setCollapsed({ ...collapsed, [cat.id]: !isCol })}>
                  <span className={`text-slate-400 transition ${isCol ? '' : 'rotate-90'}`}>›</span>
                  <span className="h-3 w-3 rounded-full" style={{ background: cat.color }} />
                  <span className="font-semibold">{cat.name}</span>
                  <span className="text-xs text-slate-500">
                    {done}/{all.length} xong
                  </span>
                </button>
                <button className="px-1 text-slate-400 disabled:opacity-30" disabled={idx === 0} onClick={() => move(cat, -1)} aria-label="Lên">
                  ↑
                </button>
                <button className="px-1 text-slate-400 disabled:opacity-30" disabled={idx === categories.length - 1} onClick={() => move(cat, 1)} aria-label="Xuống">
                  ↓
                </button>
                <button className="px-1 text-slate-500" onClick={() => setCatForm({ cat })} aria-label="Sửa danh mục">
                  ✎
                </button>
                <button className="rounded-lg bg-white px-2 py-0.5 text-indigo-600 shadow-sm" onClick={() => setTaskForm({ categoryId: cat.id })}>
                  + Việc
                </button>
              </div>
              {!isCol && (
                <div className="mt-1 space-y-2">
                  {items.length ? (
                    items.map((t) => <TaskItem key={t.id} task={t} subtasks={subtasks} onEdit={(task) => setTaskForm({ task })} />)
                  ) : (
                    <p className="px-2 py-2 text-sm text-slate-400">Không có công việc</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button className={`${btn.soft} mt-4 w-full`} onClick={() => setCatForm({})}>
        + Thêm danh mục
      </button>

      {taskForm && <TaskForm categories={categories} task={taskForm.task} defaultCategoryId={taskForm.categoryId} onClose={() => setTaskForm(null)} />}
      {catForm && <CategoryForm cat={catForm.cat} count={categories.length} onClose={() => setCatForm(null)} />}
    </div>
  );
}
