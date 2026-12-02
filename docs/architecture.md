# Architecture

`Frontend (React) → REST API → Express → Route → Controller → Service → Prisma → MySQL`

| Layer | Trách nhiệm |
|---|---|
| routes/ | Khai báo endpoint + middleware (`authenticateToken`) |
| controllers/ | Đọc request, validate (Zod), gọi service, trả response chuẩn |
| services/ | Business logic: `auth`, `vocabulary`, `userVocabulary`, `mixing` (Mixing Engine), `exercise` (sinh câu hỏi), `srs` (SM-2), `practice` (điều phối phiên học), `achievement`, `dashboard`, `tag`, `userSentence` |
| middlewares/ | `authenticateToken`, `errorHandler` (tập trung), `notFound` |
| validators/ | Schema Zod cho input |
| config/ | `env.ts` (validate biến môi trường), `prisma.ts` (singleton) |

Lỗi nghiệp vụ `throw AppError(message, status)`; `asyncHandler` chuyển lỗi async về `errorHandler`. Frontend không truy cập DB trực tiếp: `DATABASE_URL` là bí mật phía server và mọi rule phải chạy ở nơi tin cậy.

**Luồng học:** `POST /practice/sessions` (Mixing → sinh câu hỏi) → `POST .../answers` (chấm, SM-2, XP, streak, thành tích) → `PUT .../complete`.

## Thành phần bổ sung
- `services/mail.service.ts` (nodemailer/SMTP) + `services/passwordReset.service.ts`: luồng quên mật khẩu. Email cấu hình hoàn toàn bằng biến môi trường `MAIL_*`.
- `services/handwriting/` (adapter) + `services/handwriting.service.ts`: nhận diện chữ viết. Route/controller chỉ biết interface `HandwritingRecognizer`; đổi model = viết adapter mới và đổi `getRecognizer()`.
- `handwriting-service/` (Python, FastAPI): tiến trình riêng bọc `Recognizer` của model đã train; backend gọi qua HTTP (`HANDWRITING_SERVICE_URL`). Frontend **không** gọi trực tiếp dịch vụ này.

`Frontend → Express /api/handwriting/recognize → adapter HTTP → handwriting-service (PyTorch) → kết quả → Express → Frontend`

## Responsive (giao diện nhiều cỡ màn hình)
- Breakpoint Tailwind: `xs` 420, `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536 px (`xs` được thêm trong `tailwind.config.js`).
- **Từ `lg` (1024 px) trở lên:** sidebar cố định bên trái, nội dung `lg:pl-72`. **Dưới `lg`:** sidebar là ngăn kéo (`Sidebar` nhận `open`/`onClose`), mở bằng nút menu trong `Header`; đóng khi bấm nền mờ, nhấn Esc hoặc chọn trang; khoá cuộn trang phía sau khi đang mở.
- Header thu gọn theo cỡ màn hình: dưới `sm` chỉ còn biểu tượng + số (chuỗi ngày, từ cần ôn), nút "Thêm từ mới" thành nút biểu tượng; XP chỉ hiện từ `xs`.
- Quy ước khi thêm trang: dùng lưới `grid-cols-1` rồi tăng dần theo breakpoint; hàng có nhiều thành phần dùng `flex-wrap` và `min-w-0`; bảng/biểu đồ rộng đặt trong khối `overflow-x-auto`; không dùng chiều rộng cố định bằng px cho khối nội dung.
- Kiểm tra bằng trình duyệt thật: mọi trang đã đăng nhập được đo ở 320, 360, 390, 414, 768, 1024, 1280 và 1920 px (đo phần tràn ngang `scrollWidth > clientWidth`); nên đo lại khi thêm trang mới.

