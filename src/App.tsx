import { useState } from 'react';
import { Categories } from './views/Categories';
import { Habits } from './views/Habits';
import { Settings, syncLabel, useSyncStatus } from './views/Settings';
import { Stats } from './views/Stats';
import { Today } from './views/Today';
import { syncNow } from './sync/folderSync';

const TABS = [
  { id: 'today', label: 'Hôm nay', icon: '☀️', el: <Today /> },
  { id: 'tasks', label: 'Công việc', icon: '📋', el: <Categories /> },
  { id: 'habits', label: 'Thói quen', icon: '⏱️', el: <Habits /> },
  { id: 'stats', label: 'Thống kê', icon: '📊', el: <Stats /> },
  { id: 'settings', label: 'Cài đặt', icon: '⚙️', el: <Settings /> },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function App() {
  const [tab, setTab] = useState<TabId>(() => (localStorage.getItem('tab') as TabId) || 'today');
  const sync = useSyncStatus();
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];
  const dot =
    sync.kind === 'ok' ? 'bg-emerald-500' : sync.kind === 'syncing' ? 'bg-amber-400 animate-pulse' : sync.kind === 'error' || sync.kind === 'need-permission' ? 'bg-red-500' : 'bg-slate-300';

  const go = (id: TabId) => {
    setTab(id);
    localStorage.setItem('tab', id);
    window.scrollTo(0, 0);
  };

  return (
    <div className="mx-auto min-h-screen max-w-2xl pb-24">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold">{current.label}</h1>
        <button
          className="flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs text-slate-600 shadow-sm"
          title={syncLabel(sync)}
          onClick={() => (sync.kind === 'not-configured' || sync.kind === 'unsupported' ? go('settings') : syncNow(true))}
        >
          <span className={`h-2 w-2 rounded-full ${dot}`} />
          {sync.kind === 'ok' ? 'Đã đồng bộ' : sync.kind === 'syncing' ? 'Đang đồng bộ' : sync.kind === 'need-permission' ? 'Bấm để cấp quyền' : sync.kind === 'error' ? 'Lỗi đồng bộ' : 'Chưa đồng bộ'}
        </button>
      </header>

      <main className="px-4 pt-4">{current.el}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => go(t.id)}
              className={`flex flex-1 flex-col items-center py-2 text-xs ${tab === t.id ? 'font-semibold text-indigo-600' : 'text-slate-500'}`}
            >
              <span className="text-xl leading-6">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
