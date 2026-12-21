import { db, SYNC_TABLES, type Base, type SyncTableName } from '../db';

export interface Snapshot {
  app: 'quan-ly-cong-viec';
  version: 1;
  deviceId: string;
  deviceName: string;
  exportedAt: number;
  data: Record<SyncTableName, Base[]>;
}

export function deviceId(): string {
  let id = localStorage.getItem('deviceId');
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem('deviceId', id);
  }
  return id;
}

export function deviceName(): string {
  return localStorage.getItem('deviceName') || (/android/i.test(navigator.userAgent) ? 'Android' : 'May-tinh');
}

export async function buildSnapshot(): Promise<Snapshot> {
  const data = {} as Record<SyncTableName, Base[]>;
  for (const t of SYNC_TABLES) data[t] = await db.table(t).toArray();
  return {
    app: 'quan-ly-cong-viec',
    version: 1,
    deviceId: deviceId(),
    deviceName: deviceName(),
    exportedAt: Date.now(),
    data,
  };
}

export function isSnapshot(x: any): x is Snapshot {
  return x && x.app === 'quan-ly-cong-viec' && x.data && typeof x.data === 'object';
}

export interface MergeResult {
  changed: number;
}

/**
 * Gộp snapshot vào DB cục bộ: với từng bản ghi, bản có updatedAt mới hơn sẽ thắng
 * (kể cả bản ghi đã bị xoá mềm). Không bao giờ ghi đè cả cơ sở dữ liệu.
 */
export async function mergeSnapshot(snap: Snapshot): Promise<MergeResult> {
  let changed = 0;
  await db.transaction('rw', SYNC_TABLES.map((t) => db.table(t)), async () => {
    for (const t of SYNC_TABLES) {
      const incoming = (snap.data[t] ?? []).filter((r) => r && typeof r.id === 'string' && typeof r.updatedAt === 'number');
      if (incoming.length === 0) continue;
      const table = db.table<Base, string>(t);
      const locals = await table.bulkGet(incoming.map((r) => r.id));
      const winners = incoming.filter((r, i) => !locals[i] || r.updatedAt > locals[i]!.updatedAt);
      if (winners.length) {
        await table.bulkPut(winners);
        changed += winners.length;
      }
    }
  });
  return { changed };
}
