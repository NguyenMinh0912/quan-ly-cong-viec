/**
 * Đồng bộ qua thư mục (Syncthing).
 *
 * Mỗi thiết bị chỉ GHI file của riêng nó: `qlcv-<deviceId>.json`, và ĐỌC + GỘP file
 * của mọi thiết bị khác trong cùng thư mục. Vì không có 2 thiết bị cùng ghi một file,
 * Syncthing không bao giờ sinh file xung đột.
 */
import { getMeta, onLocalChange, setMeta } from '../db';
import { buildSnapshot, deviceId, isSnapshot, mergeSnapshot } from './snapshot';

type DirHandle = FileSystemDirectoryHandle & {
  queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState>;
  values(): AsyncIterable<FileSystemHandle>;
};

export type SyncStatus =
  | { kind: 'unsupported' }
  | { kind: 'not-configured' }
  | { kind: 'need-permission'; folder: string }
  | { kind: 'syncing'; folder: string }
  | { kind: 'ok'; folder: string; at: number; changed: number; devices: number }
  | { kind: 'error'; folder: string; message: string };

export const folderSyncSupported = () => typeof (window as any).showDirectoryPicker === 'function';

let status: SyncStatus = { kind: 'not-configured' };
const subs = new Set<(s: SyncStatus) => void>();
function setStatus(s: SyncStatus) {
  status = s;
  subs.forEach((f) => f(s));
}
export function subscribeSync(fn: (s: SyncStatus) => void) {
  subs.add(fn);
  fn(status);
  return () => {
    subs.delete(fn);
  };
}

async function getHandle(): Promise<DirHandle | undefined> {
  return getMeta<DirHandle>('syncDir');
}

export async function chooseFolder() {
  const handle = (await (window as any).showDirectoryPicker({ id: 'qlcv-sync', mode: 'readwrite' })) as DirHandle;
  await setMeta('syncDir', handle);
  await syncNow(true);
}

export async function forgetFolder() {
  await setMeta('syncDir', undefined);
  setStatus({ kind: 'not-configured' });
}

let running: Promise<void> | null = null;

/** @param interactive true khi người dùng bấm nút — được phép hiện hộp thoại xin quyền */
export function syncNow(interactive = false): Promise<void> {
  if (running) return running;
  running = doSync(interactive).finally(() => {
    running = null;
  });
  return running;
}

async function doSync(interactive: boolean) {
  if (!folderSyncSupported()) return setStatus({ kind: 'unsupported' });
  const dir = await getHandle();
  if (!dir) return setStatus({ kind: 'not-configured' });
  const folder = dir.name;

  let perm = await dir.queryPermission({ mode: 'readwrite' });
  if (perm !== 'granted' && interactive) perm = await dir.requestPermission({ mode: 'readwrite' });
  if (perm !== 'granted') return setStatus({ kind: 'need-permission', folder });

  setStatus({ kind: 'syncing', folder });
  try {
    const me = `qlcv-${deviceId()}.json`;
    let changed = 0;
    let devices = 1;
    for await (const entry of dir.values()) {
      if (entry.kind !== 'file' || !entry.name.startsWith('qlcv-') || !entry.name.endsWith('.json') || entry.name === me) continue;
      try {
        const text = await (await (entry as FileSystemFileHandle).getFile()).text();
        const snap = JSON.parse(text);
        if (!isSnapshot(snap)) continue;
        devices++;
        changed += (await mergeSnapshot(snap)).changed;
      } catch (e) {
        // File đang được Syncthing ghi dở → bỏ qua, lần sau đọc lại
        console.warn('Bỏ qua file', entry.name, e);
      }
    }
    const snap = await buildSnapshot();
    const fh = await dir.getFileHandle(me, { create: true });
    const w = await fh.createWritable();
    await w.write(JSON.stringify(snap));
    await w.close();
    const at = Date.now();
    await setMeta('lastSync', at);
    setStatus({ kind: 'ok', folder, at, changed, devices });
  } catch (e: any) {
    setStatus({ kind: 'error', folder, message: e?.message ?? String(e) });
  }
}

/** Đồng bộ tự động: khi mở app, khi quay lại app, 5 giây sau mỗi thay đổi, và mỗi phút. */
export function startAutoSync() {
  let timer: number | undefined;
  const schedule = (ms: number) => {
    clearTimeout(timer);
    timer = window.setTimeout(() => syncNow(false), ms);
  };
  onLocalChange(() => schedule(5000));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(300);
    else syncNow(false); // ghi lại trước khi app bị đưa xuống nền
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') syncNow(false);
  }, 60_000);
  syncNow(false);
}
