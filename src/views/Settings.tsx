import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { getMeta } from '../db';
import { Card, Section, btn, inputCls } from '../components/ui';
import { exportBackup, importBackup } from '../sync/backup';
import { chooseFolder, folderSyncSupported, forgetFolder, subscribeSync, syncNow, type SyncStatus } from '../sync/folderSync';
import { deviceId, deviceName } from '../sync/snapshot';

export function useSyncStatus() {
  const [s, setS] = useState<SyncStatus>({ kind: 'not-configured' });
  useEffect(() => subscribeSync(setS), []);
  return s;
}

export function syncLabel(s: SyncStatus): string {
  switch (s.kind) {
    case 'unsupported':
      return 'Trình duyệt không hỗ trợ đồng bộ thư mục';
    case 'not-configured':
      return 'Chưa chọn thư mục đồng bộ';
    case 'need-permission':
      return 'Cần cấp lại quyền truy cập thư mục';
    case 'syncing':
      return 'Đang đồng bộ...';
    case 'ok':
      return `Đã đồng bộ lúc ${format(s.at, 'HH:mm:ss')} · ${s.devices} thiết bị${s.changed ? ` · ${s.changed} thay đổi mới` : ''}`;
    case 'error':
      return `Lỗi: ${s.message}`;
  }
}

export function Settings() {
  const status = useSyncStatus();
  const lastBackup = useLiveQuery(() => getMeta<number>('lastBackup'), []);
  const [name, setName] = useState(deviceName());
  const [soon, setSoon] = useState(localStorage.getItem('soonDays') ?? '3');
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const supported = folderSyncSupported();
  const configured = status.kind !== 'not-configured' && status.kind !== 'unsupported';

  async function pick() {
    try {
      await chooseFolder();
    } catch (e: any) {
      if (e?.name !== 'AbortError') setMsg(`Không chọn được thư mục: ${e?.message ?? e}`);
    }
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const n = await importBackup(f);
      setMsg(`Đã nhập: ${n} bản ghi được thêm/cập nhật.`);
      syncNow(false);
    } catch (err: any) {
      setMsg(`Lỗi nhập file: ${err?.message ?? err}`);
    }
  }

  return (
    <div>
      <Section title="Đồng bộ qua Syncthing">
        <Card>
          <p className="mb-3 text-sm text-slate-600">
            Ứng dụng ghi dữ liệu vào một thư mục trên thiết bị. Syncthing sẽ đồng bộ thư mục đó giữa máy tính và điện thoại — không cần máy chủ, không tốn phí.
          </p>
          {!supported ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Trình duyệt này chưa hỗ trợ chọn thư mục. Hãy dùng Chrome (Android/Windows) hoặc Edge (Windows), bản mới nhất. Trong lúc đó bạn vẫn có thể dùng Sao lưu / Khôi phục bên dưới.
            </p>
          ) : (
            <>
              <div
                className={`mb-3 rounded-lg p-3 text-sm ${
                  status.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : status.kind === 'error' || status.kind === 'need-permission' ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-700'
                }`}
              >
                {'folder' in status && (
                  <div className="font-medium">
                    📁 {status.folder}
                  </div>
                )}
                {syncLabel(status)}
              </div>
              <div className="flex flex-wrap gap-2">
                {configured && (
                  <button className={btn.primary} onClick={() => syncNow(true)}>
                    {status.kind === 'need-permission' ? 'Cấp quyền & đồng bộ' : 'Đồng bộ ngay'}
                  </button>
                )}
                <button className={configured ? btn.soft : btn.primary} onClick={pick}>
                  {configured ? 'Đổi thư mục' : 'Chọn thư mục đồng bộ'}
                </button>
                {configured && (
                  <button className={btn.ghost} onClick={forgetFolder}>
                    Ngắt
                  </button>
                )}
              </div>
            </>
          )}
          <details className="mt-4 text-sm text-slate-600">
            <summary className="cursor-pointer font-medium text-indigo-600">Hướng dẫn cài đặt Syncthing</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Máy tính: cài <b>Syncthing</b> (syncthing.net) hoặc <b>SyncTrayzor</b> trên Windows. Tạo thư mục, ví dụ <code>D:\CongViec-Sync</code>, thêm vào Syncthing.
              </li>
              <li>
                Android: cài <b>Syncthing-Fork</b> (F-Droid / Google Play). Quét mã QR để ghép với máy tính, chấp nhận chia sẻ thư mục và đặt nơi lưu, ví dụ <code>Documents/CongViec-Sync</code>.
              </li>
              <li>Trên mỗi thiết bị, mở ứng dụng này bằng Chrome → bấm “Chọn thư mục đồng bộ” → chọn đúng thư mục trên.</li>
              <li>Xong! Mỗi thiết bị ghi file <code>qlcv-&lt;mã-thiết-bị&gt;.json</code> riêng, nên không bao giờ xung đột.</li>
            </ol>
          </details>
        </Card>
      </Section>

      <Section title="Sao lưu / Khôi phục (file JSON)">
        <Card>
          <p className="mb-3 text-sm text-slate-600">
            Xuất toàn bộ dữ liệu ra file để cất giữ hoặc chuyển sang máy khác. Khi nhập, dữ liệu được <b>gộp</b> (bản mới hơn thắng), không xoá dữ liệu hiện có.
          </p>
          <p className="mb-3 text-xs text-slate-500">Lần sao lưu gần nhất trên thiết bị này: {lastBackup ? format(lastBackup, 'dd/MM/yyyy HH:mm') : 'chưa có'}</p>
          <div className="flex flex-wrap gap-2">
            <button className={btn.primary} onClick={exportBackup}>
              ⬇ Xuất file sao lưu
            </button>
            <button className={btn.soft} onClick={() => fileRef.current?.click()}>
              ⬆ Nhập file sao lưu
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
          </div>
          {msg && <p className="mt-3 rounded-lg bg-slate-50 p-2 text-sm">{msg}</p>}
        </Card>
      </Section>

      <Section title="Thiết bị & tuỳ chọn">
        <Card>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-slate-600">Tên thiết bị</span>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                localStorage.setItem('deviceName', e.target.value);
              }}
            />
          </label>
          <label className="mb-3 block text-sm">
            <span className="mb-1 block font-medium text-slate-600">Coi là “sắp đến hạn” khi còn (ngày)</span>
            <input
              type="number"
              min={1}
              max={30}
              className={inputCls}
              value={soon}
              onChange={(e) => {
                setSoon(e.target.value);
                localStorage.setItem('soonDays', e.target.value || '3');
              }}
            />
          </label>
          <p className="text-xs text-slate-400">Mã thiết bị: {deviceId()}</p>
        </Card>
      </Section>
    </div>
  );
}
