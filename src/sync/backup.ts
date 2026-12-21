import { format } from 'date-fns';
import { setMeta } from '../db';
import { buildSnapshot, isSnapshot, mergeSnapshot } from './snapshot';

/** Cách E — xuất toàn bộ dữ liệu ra file JSON (sao lưu thủ công). */
export async function exportBackup() {
  const snap = await buildSnapshot();
  const blob = new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sao-luu-cong-viec-${format(new Date(), 'yyyyMMdd-HHmm')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await setMeta('lastBackup', Date.now());
}

/** Nhập file sao lưu: GỘP vào dữ liệu hiện có (bản mới hơn thắng), không xoá gì. */
export async function importBackup(file: File): Promise<number> {
  const snap = JSON.parse(await file.text());
  if (!isSnapshot(snap)) throw new Error('File không phải bản sao lưu của ứng dụng này');
  return (await mergeSnapshot(snap)).changed;
}
