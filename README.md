# Quản lý Công việc cá nhân

Ứng dụng web cài được (PWA): dữ liệu lưu **trên thiết bị** (IndexedDB), chạy cả khi không có mạng.
Đồng bộ giữa máy tính và Android qua **Syncthing**, sao lưu dự phòng bằng **file JSON**.

## Tính năng
- **3 cấp**: Danh mục → Công việc → Công việc chi tiết (checklist).
- **Hôm nay**: việc quá hạn / đến hạn hôm nay / sắp đến hạn, thêm nhanh.
- Hạn chót có giờ, mức ưu tiên, việc **lặp lại** (ngày/tuần/tháng — mỗi lần xong được lưu lịch sử để thống kê).
- **Thống kê**: hoàn thành / chưa xong / quá hạn, tỉ lệ, biểu đồ theo ngày & theo danh mục.
- **Thói quen**: ngủ, đọc sách, giải trí, thể thao (thêm được loại khác) — bấm giờ hoặc nhập tay
  (hỗ trợ qua đêm), mục tiêu “ít nhất / không quá”, chuỗi ngày, biểu đồ 7 ngày.

## Chạy trên máy
```
npm install
npm run dev        # http://localhost:5173
npm run build      # bản phát hành trong thư mục dist/
```

## Đưa lên mạng miễn phí (GitHub Pages)
Điện thoại cần mở app qua địa chỉ HTTPS. GitHub Pages là trang tĩnh miễn phí — **dữ liệu không đi qua máy chủ**,
nó chỉ phát file giao diện.
1. Tạo repo trên GitHub, push mã nguồn lên nhánh `main`.
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. Sau khi workflow chạy xong, mở `https://<tên-github>.github.io/<tên-repo>/`.
4. Trên Chrome Android: menu ⋮ → **Cài đặt ứng dụng / Thêm vào màn hình chính**.

## Đồng bộ bằng Syncthing
1. Windows: cài Syncthing (hoặc SyncTrayzor), tạo thư mục ví dụ `D:\CongViec-Sync` và thêm vào Syncthing.
2. Android: cài **Syncthing-Fork**, ghép thiết bị với máy tính, nhận thư mục, lưu ở ví dụ `Documents/CongViec-Sync`.
3. Trong app (Chrome/Edge bản mới) → **Cài đặt → Chọn thư mục đồng bộ** → chọn thư mục trên. Làm trên từng thiết bị.

Cơ chế: mỗi thiết bị chỉ ghi file riêng `qlcv-<mã-thiết-bị>.json` và đọc/gộp file của các thiết bị khác,
nên Syncthing không bao giờ tạo xung đột. Gộp theo từng bản ghi — bản sửa sau cùng thắng; xoá là “xoá mềm”
nên việc đã xoá không bị hồi sinh. App tự đồng bộ khi mở, khi quay lại app, 5 giây sau mỗi thay đổi và mỗi phút.

> Sau khi khởi động lại trình duyệt, Chrome có thể hỏi lại quyền truy cập thư mục — bấm chấm trạng thái
> đồng bộ ở góc trên để cấp lại.

## Sao lưu (dự phòng)
Cài đặt → **Xuất file sao lưu** (tải về file `.json`) / **Nhập file sao lưu** (gộp, không xoá dữ liệu hiện có).

## Cấu trúc mã
- `src/db.ts` — mô hình dữ liệu (Dexie/IndexedDB), thêm/sửa/xoá mềm.
- `src/lib/` — logic hạn chót, việc lặp lại, thói quen.
- `src/sync/` — snapshot & gộp, đồng bộ thư mục, sao lưu.
- `src/views/` — các màn hình: Hôm nay, Công việc, Thói quen, Thống kê, Cài đặt.
