import { useState } from 'react';
import { create, db, patch, type Category, type Priority, type Recurrence, type Task } from '../db';
import { PRIORITY_LABEL, RECURRENCE_LABEL, todayStr } from '../lib/tasks';
import { Field, Modal, btn, inputCls } from './ui';

interface Props {
  categories: Category[];
  task?: Task; // có = sửa
  defaultCategoryId?: string;
  defaultDue?: string;
  onClose: () => void;
}

export function TaskForm({ categories, task, defaultCategoryId, defaultDue, onClose }: Props) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? defaultDue ?? '');
  const [dueTime, setDueTime] = useState(task?.dueTime ?? '');
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 2);
  const [recurrence, setRecurrence] = useState<Recurrence>(task?.recurrence ?? 'none');
  const [note, setNote] = useState(task?.note ?? '');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !categoryId) return;
    // Việc lặp lại cần có hạn — mặc định bắt đầu từ hôm nay
    const due = dueDate || (recurrence !== 'none' ? todayStr() : '');
    const data = {
      title: title.trim(),
      categoryId,
      dueDate: due || undefined,
      dueTime: due && dueTime ? dueTime : undefined,
      priority,
      recurrence,
      note: note.trim() || undefined,
    };
    if (task) await patch(db.tasks, task.id, data);
    else await create<Task>(db.tasks, { ...data, done: 0, order: Date.now() });
    onClose();
  }

  return (
    <Modal title={task ? 'Sửa công việc' : 'Thêm công việc'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Tên công việc">
          <input autoFocus className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Viết báo cáo tuần" />
        </Field>
        <Field label="Danh mục">
          <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hạn chót">
            <input type="date" className={inputCls} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Giờ">
            <input type="time" className={inputCls} value={dueTime} disabled={!dueDate} onChange={(e) => setDueTime(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ưu tiên">
            <select className={inputCls} value={priority} onChange={(e) => setPriority(Number(e.target.value) as Priority)}>
              {([3, 2, 1] as const).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lặp lại">
            <select className={inputCls} value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)}>
              {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map((r) => (
                <option key={r} value={r}>
                  {RECURRENCE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Ghi chú">
          <textarea className={inputCls} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} onClick={onClose}>
            Huỷ
          </button>
          <button className={btn.primary} disabled={!title.trim()}>
            Lưu
          </button>
        </div>
      </form>
    </Modal>
  );
}
