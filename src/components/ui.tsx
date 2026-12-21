import { useEffect, type ReactNode } from 'react';

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="rounded-full px-2 text-2xl leading-none text-slate-400 hover:text-slate-700" onClick={onClose} aria-label="Đóng">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-sm font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100';

export const btn = {
  primary: 'rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50',
  ghost: 'rounded-lg px-3 py-2 font-medium text-slate-600 hover:bg-slate-100',
  danger: 'rounded-lg px-3 py-2 font-medium text-red-600 hover:bg-red-50',
  soft: 'rounded-lg bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200',
};

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

export function Section({ title, count, tone, children }: { title: string; count?: number; tone?: string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <h3 className={`mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide ${tone ?? 'text-slate-500'}`}>
        {title}
        {count !== undefined && <span className="rounded-full bg-slate-200 px-2 text-xs text-slate-700">{count}</span>}
      </h3>
      {children}
    </section>
  );
}

export const COLORS = ['#4f46e5', '#0891b2', '#db2777', '#16a34a', '#ea580c', '#7c3aed', '#ca8a04', '#64748b'];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLORS.map((c) => (
        <button
          type="button"
          key={c}
          onClick={() => onChange(c)}
          className={`h-8 w-8 rounded-full ${value === c ? 'ring-2 ring-offset-2 ring-slate-800' : ''}`}
          style={{ background: c }}
          aria-label={c}
        />
      ))}
    </div>
  );
}

export function confirmAsk(msg: string) {
  return window.confirm(msg);
}
