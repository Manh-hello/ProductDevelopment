# Tasks — 001-mobile-app

Ký hiệu: `[x]` đã làm và đã kiểm tra bằng **tsc + Metro bundle** (Android & iOS); `[~]` đã làm nhưng **chưa kiểm thử trên thiết bị/với backend thật**. Không có task nào được đánh dấu "đã chạy trên thiết bị".

## P0–P1 Nền tảng
- [x] T01 Khởi tạo Expo SDK 58 + TS strict — `package.json app.json tsconfig.json index.ts App.tsx` (AC: `tsc` sạch, bundle được).
- [x] T02 Assets thương hiệu (logo 字) — `assets/*.png`.
- [x] T03 Theme + primitives — `src/theme.ts src/components/{ui,Icon,Screen,PageState}.tsx` (AC: token khớp tailwind.config.js).
- [x] T04 Kiểm tra tên icon so với glyph map MaterialIcons (đã sửa 2 tên thiếu).
## P2 API & Auth
- [x] T05 API client (timeout, 400/401/403/404/409/429/5xx, mất mạng, Bearer) — `src/api/client.ts`.
- [x] T06 Endpoint + types khớp website — `src/api/{index,types}.ts`.
- [~] T07 AuthProvider + SecureStore + xử lý 401 — `src/lib/auth.tsx`.
## P3–P4 Điều hướng & xác thực
- [x] T08 Root stack + Bottom Tabs + Menu — `src/navigation/*`, `MenuScreen`.
- [~] T09 Đăng nhập/Đăng ký, Quên MK (cooldown 60 s), Đặt lại MK (dán liên kết/token).
## P5–P7 Dữ liệu
- [~] T10 Dashboard (hero, 4 KPI, 6 kỹ năng, thử thách ngày, từ hay sai, biểu đồ, thư viện nhúng).
- [~] T11 Kho từ (6 tab, tìm kiếm debounce, phân trang, xóa, xuất CSV qua Share).
- [~] T12 Chi tiết từ + hồ sơ SRS; Form thêm/sửa (tra kho, AI, Pinyin tự động, ví dụ, tags, giai đoạn).
- [~] T13 Thư viện HSK (3 tab, enroll, chi tiết từ dạng modal).
## P8–P10 Học & luyện
- [~] T14 Engine luyện tập + 16 cấu hình + kết quả phiên (choice/text/order/flashcard).
- [~] T15 Luyện viết: DrawPad (SVG) + view-shot PNG + `POST /handwriting/recognize` + chọn ảnh.
- [~] T16 Luyện nói (TTS + tự đánh giá).
- [~] T17 Luyện câu: tạo câu AI, viết câu, danh sách, luyện từ câu đã lưu.
## P11–P12
- [~] T18 Thống kê, Thành tích, Thông báo, Cài đặt (hồ sơ, mật khẩu, xuất JSON, xóa tài khoản).
- [x] T19 Dọn code thừa (`noUnusedLocals` sạch), quét secret, xác nhận web gốc không đổi.

---
## Converge (append-only) — 2026-12-07

### Phân tích nhất quán (`/speckit.analyze` mô phỏng bằng tay)
Constitution ↔ Spec ↔ Plan khớp. Lệch so với Plan, có lý do: không tạo `lib/format.ts` và `lib/catalog.ts` chỉ chứa helper thư viện (không cần file riêng cho định dạng); `components/library.tsx` gom SetPicker/SetActions/WordRow/WordDetailModal; không có màn hình `SavedSentences` riêng (nằm trong tab Luyện câu như website).
Quyết định nhỏ khác website: tự đọc audio theo cài đặt `autoplayAudio` (website luôn đọc).

### Bằng chứng kiểm tra đã chạy
- `tsc --noEmit` (strict, `--noUnusedLocals`): **0 lỗi**.
- `expo export --platform android` và `--platform ios`: **thành công** (Metro bundle).
- `expo-doctor`: 18/20; 2 mục không chạy được vì sandbox không ra internet (exp.host) — chưa xác minh.
- Web gốc (`frontend/ backend/ docs/ handwriting-service/`) so checksum với ZIP gốc: **không đổi**.
- Quét secret trong `src/`: không phát hiện.

### Chưa kiểm tra được (cần bạn chạy)
- **Chưa chạy trên thiết bị/giả lập Android hay iOS**: cảm ứng, vẽ chữ, TTS, bàn phím, Safe Area, giao diện nhiều kích thước màn hình chưa được xác nhận.
- **Chưa gọi backend thật** (sandbox không truy cập được `onrender.com`): mọi endpoint viết theo `docs/api.md` + code backend/website nhưng chưa xác nhận bằng phản hồi thực.
- Render cold start, gửi bytes ảnh bằng `fetch(Blob)`, email quên mật khẩu, AI, handwriting-service phụ thuộc cấu hình server.

### Chức năng chưa có / khác website
Landing; đăng nhập Google/Apple; nhận dạng giọng nói (luyện nói chỉ nghe mẫu + tự đánh giá); push notification; offline; tìm kiếm trên header; phím tắt; deep link đặt lại mật khẩu (dán liên kết thay thế).
