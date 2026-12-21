import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, Section } from '../components/ui';
import { fmtMinutes, logDay, logMinutes } from '../lib/habits';
import { dueState } from '../lib/tasks';
import { useHabitData, useTaskData } from '../lib/useData';

const PERIODS = [7, 30, 90] as const;

function Kpi({ label, value, tone }: { label: string; value: string | number; tone: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-bold ${tone}`}>{value}</div>
    </div>
  );
}

export function Stats() {
  const { categories, tasks, subtasks } = useTaskData();
  const { habits, logs } = useHabitData();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(7);

  const from = subDays(new Date(), days - 1).setHours(0, 0, 0, 0);
  const open = tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => dueState(t) === 'overdue');
  const doneInPeriod = tasks.filter((t) => t.done && (t.completedAt ?? 0) >= from);
  const rate = doneInPeriod.length + open.length ? Math.round((doneInPeriod.length / (doneInPeriod.length + open.length)) * 100) : 0;
  const taskIds = new Set(tasks.map((t) => t.id));
  const subs = subtasks.filter((s) => taskIds.has(s.taskId));
  const subsDone = subs.filter((s) => s.done).length;

  const perDay = Array.from({ length: days }, (_, i) => {
    const d = subDays(new Date(), days - 1 - i);
    const key = format(d, 'yyyy-MM-dd');
    return {
      day: format(d, 'dd/MM'),
      'Hoàn thành': doneInPeriod.filter((t) => format(t.completedAt!, 'yyyy-MM-dd') === key).length,
    };
  });

  const perCat = categories.map((c) => {
    const ts = tasks.filter((t) => t.categoryId === c.id);
    return {
      name: c.name,
      'Đã xong': ts.filter((t) => t.done).length,
      'Chưa xong': ts.filter((t) => !t.done && dueState(t) !== 'overdue').length,
      'Quá hạn': ts.filter((t) => dueState(t) === 'overdue').length,
    };
  });

  const fromKey = format(from, 'yyyy-MM-dd');
  const habitRows = habits.map((h) => {
    const total = logs.filter((l) => l.habitId === h.id && l.endAt && logDay(l) >= fromKey).reduce((s, l) => s + logMinutes(l), 0);
    return { h, total, avg: Math.round(total / days) };
  });

  const worstOverdue = [...overdue].sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1)).slice(0, 5);

  return (
    <div>
      <div className="mb-4 flex gap-2">
        {PERIODS.map((p) => (
          <button
            key={p}
            onClick={() => setDays(p)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${days === p ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
          >
            {p} ngày
          </button>
        ))}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label={`Hoàn thành (${days} ngày)`} value={doneInPeriod.length} tone="text-emerald-600" />
        <Kpi label="Chưa hoàn thành" value={open.length} tone="text-slate-800" />
        <Kpi label="Quá hạn" value={overdue.length} tone="text-red-600" />
        <Kpi label="Tỉ lệ hoàn thành" value={`${rate}%`} tone="text-indigo-600" />
      </div>
      <p className="-mt-3 mb-5 text-xs text-slate-500">
        Việc chi tiết (cấp 3): {subsDone}/{subs.length} đã xong
      </p>

      <Section title="Số việc hoàn thành theo ngày">
        <Card className="!p-2">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perDay} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" fontSize={11} interval={days > 14 ? Math.ceil(days / 10) : 0} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="Hoàn thành" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </Section>

      <Section title="Theo danh mục">
        <Card className="!p-2">
          <div style={{ height: Math.max(160, perCat.length * 48 + 60) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perCat} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} fontSize={11} />
                <YAxis type="category" dataKey="name" width={90} fontSize={12} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Đã xong" stackId="a" fill="#10b981" />
                <Bar dataKey="Chưa xong" stackId="a" fill="#94a3b8" />
                <Bar dataKey="Quá hạn" stackId="a" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </Section>

      <Section title={`Thói quen (${days} ngày)`}>
        <div className="space-y-2">
          {habitRows.map(({ h, total, avg }) => {
            const ok = h.goalKind === 'max' ? avg <= h.targetMinutes : avg >= h.targetMinutes;
            return (
              <div key={h.id} className="flex items-center gap-3 rounded-xl bg-white p-3 text-sm shadow-sm">
                <span className="h-3 w-3 rounded-full" style={{ background: h.color }} />
                <span className="flex-1 font-medium">{h.name}</span>
                <span className="text-slate-500">Tổng {fmtMinutes(total)}</span>
                <span className={`w-28 text-right font-semibold ${ok ? 'text-emerald-600' : 'text-amber-600'}`}>
                  TB {fmtMinutes(avg)}/ngày
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      {worstOverdue.length > 0 && (
        <Section title="Quá hạn lâu nhất" tone="text-red-600">
          <div className="space-y-1">
            {worstOverdue.map((t) => (
              <div key={t.id} className="flex justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm">
                <span>{t.title}</span>
                <span className="text-red-600">
                  {differenceInCalendarDays(new Date(), parseISO(t.dueDate!)) === 0 ? 'quá giờ hôm nay' : `trễ ${differenceInCalendarDays(new Date(), parseISO(t.dueDate!))} ngày`}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
