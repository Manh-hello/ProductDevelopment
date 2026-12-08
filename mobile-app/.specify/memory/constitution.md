# Constitution — HanziSRS Mobile (汉字通)

> Phiên bản 1.0.0 · Ratified: 2026-12-06 · Phạm vi: thư mục `mobile-app/`
> Tài liệu này **append-only**: không xóa/viết lại nguyên tắc đã duyệt; mọi thay đổi ghi thêm ở mục "Amendments" kèm lý do.

## Bối cảnh (đọc từ source thực tế)
Website hiện tại gồm `frontend/` (React 18 + Vite + Tailwind), `backend/` (Express + Prisma + MySQL 8, JWT), `handwriting-service/` (Python, chỉ backend gọi) và `docs/`. Backend triển khai tại `https://productdevelopment-5xda.onrender.com`, API gốc `https://productdevelopment-5xda.onrender.com/api`. Ứng dụng mobile là **một client mới** của backend đó; không thay thế website.

## Nguyên tắc

1. **Mobile-first.** Mọi màn hình thiết kế cho điện thoại trước: cuộn được, hỗ trợ Safe Area, bàn phím không che ô nhập, vùng chạm ≥ 44 px, không tràn ngang ở 320–430 px.
2. **Preserve existing business logic.** Nghiệp vụ (SRS SM-2, Mixing 20/50/30, XP/streak, cách chấm từng dạng bài) nằm ở backend. Mobile không tự tính lại, không đổi cách chấm.
3. **Preserve website design identity.** Giữ nguyên bảng màu (`primary #95002a`, `primary-container #be123c`, `secondary #006c4a`, `tertiary #703a00`, nền `#faf9f7`…), font (Plus Jakarta Sans + Noto Serif), thang chữ, bo góc, kiểu card, tên mục điều hướng và thứ tự nội dung từng màn hình theo website. Không thêm tính năng/thành phần trang trí không có trên website.
4. **Backend API is the single source of truth.** Mọi dữ liệu nghiệp vụ lấy từ API; không dữ liệu giả, không mock, không hardcode dữ liệu người dùng. Endpoint/JSON chỉ lấy từ `docs/api.md`, `frontend/src/api/index.ts` và code backend — không suy đoán. Không sửa backend.
5. **Type-safe development.** TypeScript `strict`; kiểu response khớp contract của backend; `tsc --noEmit` phải sạch trước khi đóng gói.
6. **Secure authentication.** JWT chỉ lưu trong `expo-secure-store` (không AsyncStorage). Gắn `Authorization: Bearer` tự động; 401 hợp lệ ⇒ xóa phiên và về màn hình đăng nhập. Không log token/mật khẩu; không có secret trong source.
7. **Reusable components.** Một bộ primitive UI dùng chung (Text, Button, Card, Chip, ProgressBar, Icon, trạng thái loading/error/empty). Không tạo component chỉ để bọc component khác.
8. **Minimal project structure.** Một API client, một theme, một file cấu hình cho mỗi mục đích. Không tạo file/thư mục/dữ liệu mẫu/code không dùng.
9. **Maintainable code.** Hàm nhỏ, tên rõ, comment giải thích "vì sao" (ví dụ: ràng buộc của backend). Cấu hình các dạng bài tập trung một nơi (`practiceConfigs.ts`).
10. **Cross-platform compatibility.** Chạy trên Android và iOS bằng Expo/React Native; chỉ dùng API có trên cả hai; không dùng React DOM, HTML, Tailwind web hay API chỉ có ở trình duyệt (`window`, `localStorage`, Web Speech…).
11. **Error handling and performance.** Mọi màn hình có đủ trạng thái loading/empty/error/success; API client có timeout, xử lý 400/401/403/404/409/429/5xx và mất mạng; danh sách lớn phân trang; không gọi API trùng; hủy request khi rời màn hình.
12. **No unnecessary dependencies.** Chỉ thêm thư viện khi có nhu cầu thực tế và đã kiểm tra tương thích Expo SDK đang dùng (xem `research.md`). Không Redux/axios/UI kit lớn.

## Quy tắc trung thực (kế thừa `AGENTS.md` của dự án)
- Không giả lập chức năng backend chưa hỗ trợ; hiển thị trạng thái "chưa khả dụng" rõ ràng và ghi vào spec.
- Không tuyên bố đã chạy/kiểm thử thứ chưa chạy. Kết quả kiểm tra ghi đúng thực tế môi trường.

## Governance
Spec-Driven Development theo 5 giai đoạn: Constitution → Specify → Plan + Tasks → Implement → Converge. Không sang giai đoạn sau khi Quality Gate chưa đạt. Xung đột giữa tài liệu: **source code backend/Prisma là nguồn đúng nhất**, sau đó `docs/api.md`.

## Amendments
_(chưa có)_
