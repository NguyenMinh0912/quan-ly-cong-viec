import { addDays, format, parse, subDays } from 'date-fns';
import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { create, db, deleteHabit, deleteHabitLog, patch, type Habit, type HabitLog, type HabitType } from '../db';
import { Card, ColorPicker, Field, Modal, Section, btn, confirmAsk, inputCls } from '../components/ui';
import { HABIT_TYPE_LABEL, fmtMinutes, goalMet, logDay, logMinutes, minutesByDay, streak } from '../lib/habits';
import { useHabitData } from '../lib/useData';

function ManualLogForm({ habits, habitId, onClose }: { habits: Habit[]; habitId?: string; onClose: () => void }) {
  const [hid, setHid] = useState(habitId ?? habits[0]?.id ?? '');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');

  const startAt = start ? parse(`${date} ${start}`, 'yyyy-MM-dd HH:mm', new Date()) : null;
  let endAt = end ? parse(`${date} ${end}`, 'yyyy-MM-dd HH:mm', new Date()) : null;
  if (startAt && endAt && endAt <= startAt) endAt = addDays(endAt, 1); // qua đêm (vd: ngủ 23:00 → 06:30)
  const mins = startAt && endAt ? Math.round((endAt.getTime() - startAt.getTime()) / 60000) : 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!startAt || !endAt || !hid) return;
    await create<HabitLog>(db.habitLogs, { habitId: hid, startAt: startAt.getTime(), endAt: endAt.getTime(), note: note.trim() || undefined });
    onClose();
  }
  return (
    <Modal title="Nhập thời gian" onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Thói quen">
          <select className={inputCls} value={hid} onChange={(e) => setHid(e.target.value)}>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ngày bắt đầu">
          <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Từ">
            <input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Đến">
            <input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        {mins > 0 && <p className="mb-3 text-sm text-slate-600">Thời lượng: <b>{fmtMinutes(mins)}</b>{endAt && startAt && endAt.getDate() !== startAt.getDate() ? ' (qua đêm)' : ''}</p>}
        <Field label="Ghi chú">
          <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn.ghost} onClick={onClose}>
            Huỷ
          </button>
          <button className={btn.primary} disabled={mins <= 0}>
            Lưu
          </button>
        </div>
      </form>
    </Modal>
  );
}

function HabitForm({ habit, count, onClose }: { habit?: Habit; count: number; onClose: () => void }) {
  const [name, setName] = useState(habit?.name ?? '');
  const [type, setType] = useState<HabitType>(habit?.type ?? 'other');
  const [color, setColor] = useState(habit?.color ?? '#16a34a');
  const [target, setTarget] = useState(habit?.targetMinutes ?? 30);
  const [goalKind, setGoalKind] = useState<'min' | 'max'>(habit?.goalKind ?? 'min');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const data = { name: name.trim(), type, color, targetMinutes: Math.max(1, target), goalKind };
    if (habit) await patch(db.habits, habit.id, data);
    else await create<Habit>(db.habits, { ...data, order: count });
    onClose();
  }
  return (
    <Modal title={habit ? 'Sửa thói quen' : 'Thêm thói quen'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Tên">
          <input autoFocus className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Loại">
          <select className={inputCls} value={type} onChange={(e) => setType(e.target.value as HabitType)}>
            {(Object.keys(HABIT_TYPE_LABEL) as HabitType[]).map((t) => (
              <option key={t} value={t}>
                {HABIT_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mục tiêu mỗi ngày (phút)">
            <input type="number" min={1} className={inputCls} value={target} onChange={(e) => setTarget(Number(e.target.value))} />
          </Field>
          <Field label="Kiểu mục tiêu">
            <select className={inputCls} value={goalKind} onChange={(e) => setGoalKind(e.target.value as 'min' | 'max')}>
              <option value="min">Ít nhất</option>
              <option value="max">Không quá</option>
            </select>
          </Field>
        </div>
        <Field label="Màu">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        <div className="mt-4 flex justify-between">
          {habit ? (
            <button
              type="button"
              className={btn.danger}
              onClick={async () => {
                if (confirmAsk(`Xoá thói quen "${habit.name}" và toàn bộ nhật ký?`)) {
                  await deleteHabit(habit.id);
                  onClose();
                }
              }}
            >
              Xoá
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

export function Habits() {
  const { habits, logs } = useHabitData();
  const [, setTick] = useState(0);
  const [manual, setManual] = useState<{ habitId?: string } | null>(null);
  const [habitForm, setHabitForm] = useState<{ habit?: Habit } | null>(null);
  const running = logs.filter((l) => !l.endAt);

  useEffect(() => {
    if (!running.length) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [running.length]);

  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const days = Array.from({ length: 7 }, (_, i) => subDays(new Date(), 6 - i));
  const byHabit = new Map(habits.map((h) => [h.id, minutesByDay(logs, h.id)]));
  const chartData = days.map((d) => {
    const key = format(d, 'yyyy-MM-dd');
    const row: Record<string, number | string> = { day: format(d, 'dd/MM') };
    for (const h of habits) row[h.name] = +(((byHabit.get(h.id)?.get(key) ?? 0) / 60).toFixed(2));
    return row;
  });
  const recent = [...logs].sort((a, b) => b.startAt - a.startAt).slice(0, 15);

  async function toggleTimer(h: Habit) {
    const r = running.find((l) => l.habitId === h.id);
    if (r) await patch(db.habitLogs, r.id, { endAt: Date.now() });
    else await create<HabitLog>(db.habitLogs, { habitId: h.id, startAt: Date.now() });
  }

  return (
    <div>
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {habits.map((h) => {
          const r = running.find((l) => l.habitId === h.id);
          const mins = byHabit.get(h.id)?.get(todayKey) ?? 0;
          const pct = Math.min(100, (mins / h.targetMinutes) * 100);
          const over = h.goalKind === 'max' && mins > h.targetMinutes;
          const st = streak(h, logs);
          return (
            <Card key={h.id} className="!p-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: h.color }} />
                <button className="flex-1 text-left font-semibold" onClick={() => setHabitForm({ habit: h })}>
                  {h.name}
                </button>
                {st > 0 && <span className="text-xs text-orange-600">🔥 {st} ngày</span>}
              </div>
              <div className="mt-2 flex items-baseline justify-between text-sm">
                <span className={`text-xl font-bold ${over ? 'text-red-600' : ''}`}>{fmtMinutes(mins)}</span>
                <span className="text-slate-500">
                  {h.goalKind === 'max' ? 'tối đa' : 'mục tiêu'} {fmtMinutes(h.targetMinutes)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? '#dc2626' : h.color }} />
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => toggleTimer(h)}
                  className={`flex-1 rounded-lg py-2 text-sm font-medium text-white ${r ? 'bg-red-500 hover:bg-red-600' : 'bg-emerald-600 hover:bg-emerald-700'}`}
                >
                  {r ? `■ Dừng · ${fmtMinutes(logMinutes(r))}` : '▶ Bắt đầu'}
                </button>
                <button className={`${btn.soft} text-sm`} onClick={() => setManual({ habitId: h.id })}>
                  + Nhập tay
                </button>
              </div>
              <div className="mt-2 text-xs text-slate-400">{goalMet(h, mins) ? '✓ Đạt mục tiêu hôm nay' : ' '}</div>
            </Card>
          );
        })}
      </div>
      <button className={`${btn.soft} mb-6 w-full`} onClick={() => setHabitForm({})}>
        + Thêm thói quen
      </button>

      <Section title="7 ngày gần đây (giờ)">
        <Card className="!p-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => `${v} giờ`} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {habits.map((h) => (
                  <Bar key={h.id} dataKey={h.name} stackId="a" fill={h.color} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </Section>

      <Section title="Nhật ký gần đây">
        <div className="space-y-1">
          {recent.map((l) => {
            const h = habits.find((x) => x.id === l.habitId);
            if (!h) return null;
            return (
              <div key={l.id} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm shadow-sm">
                <span className="h-2 w-2 rounded-full" style={{ background: h.color }} />
                <span className="w-20 font-medium">{h.name}</span>
                <span className="flex-1 text-slate-500">
                  {format(l.startAt, 'dd/MM HH:mm')} → {l.endAt ? format(l.endAt, logDay(l) !== format(l.startAt, 'yyyy-MM-dd') ? 'dd/MM HH:mm' : 'HH:mm') : 'đang chạy'}
                </span>
                <span className="font-medium">{fmtMinutes(logMinutes(l))}</span>
                <button className="px-1 text-slate-300 hover:text-red-500" onClick={() => confirmAsk('Xoá bản ghi này?') && deleteHabitLog(l.id)} aria-label="Xoá">
                  ×
                </button>
              </div>
            );
          })}
          {!recent.length && <p className="text-sm text-slate-400">Chưa có bản ghi nào</p>}
        </div>
      </Section>

      {manual && <ManualLogForm habits={habits} habitId={manual.habitId} onClose={() => setManual(null)} />}
      {habitForm && <HabitForm habit={habitForm.habit} count={habits.length} onClose={() => setHabitForm(null)} />}
    </div>
  );
}
