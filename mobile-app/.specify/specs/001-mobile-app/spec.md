# Specification — HanziSRS Mobile (001-mobile-app)

Nguồn đối chiếu: `frontend/src/App.tsx`, `pages/`, `components/`, `layouts/`, `lib/`, `api/index.ts`, `docs/api.md`, `docs/frontend-backend-mapping.md`, `docs/integration-changelog.md`, `backend/src/routes|controllers|services`, `backend/prisma/schema.prisma`.
API Base URL: `https://productdevelopment-5xda.onrender.com/api` (cố định, một hằng số trong `src/config.ts`).
Response chuẩn: `{ success: true, data }` hoặc `{ success: false, message, errors? }`.

## 1. Kết quả phân tích website

Website có 33 route. Landing (`/`) là trang marketing. Các route cần đăng nhập nằm dưới `RequireAuth`. Luồng luyện tập dùng chung một engine (`PracticeRunner` + `usePracticeSession`): `POST /practice/sessions` → `POST …/answers` → `PUT …/complete` → trang kết quả `GET /practice/sessions/:id`. 16 trang luyện tập chỉ khác cấu hình (`sessionType`, `exerciseTypes`, `size`, `scope`, `sentenceSource`).

Giao diện: nền `#faf9f7`, card `surface-container-lowest` bo 16 px, nút chính `primary-container` chữ trắng bo 8 px, chip bo tròn, icon Material Symbols, chữ Hán dùng Noto Serif, còn lại Plus Jakarta Sans. Sidebar 9 mục: Dashboard & Tổng Quan · Kho Từ Vựng Cá Nhân · Thư Viện Từ Vựng HSK · Luyện Tập · Luyện Câu · Luyện Phát Âm · Thống Kê & Tiến Độ · Thành Tích & Huân Chương · Cài Đặt. Header: chuỗi ngày, XP, từ cần ôn (+ chuông thông báo), nút "Thêm từ mới", avatar → Cài đặt.

## 2. Điều hướng trên mobile

Website dưới 1024 px dùng ngăn kéo (sidebar) + header cố định. Trên mobile giữ **đúng 9 mục và tên mục của sidebar**, sắp xếp thành:

- **Bottom Tabs (5):** Tổng quan · Kho từ · Luyện tập · Luyện câu · Menu.
- **Menu** liệt kê các mục còn lại theo kiểu sidebar: Thư Viện Từ Vựng HSK · Luyện Phát Âm · Thống Kê & Tiến Độ · Thành Tích & Huân Chương · Thông Báo · Cài Đặt.
- **Header ứng dụng** (trên các tab): chip chuỗi ngày, XP, từ cần ôn + chuông (→ Thông báo), nút thêm từ, avatar (→ Cài đặt) — giống `Header.tsx` ở cỡ `xs`.
- **Stack** (đẩy lên trên tab): chi tiết từ, form thêm/sửa từ, thư viện, phiên luyện tập, kết quả phiên, thống kê, thành tích, thông báo, cài đặt, câu đã lưu.
- **Chưa đăng nhập:** Đăng nhập/Đăng ký · Quên mật khẩu · Đặt lại mật khẩu.

## 3. Yêu cầu chức năng (MoSCoW) và Acceptance Criteria

### A. Authentication — Must
| ID | Chức năng | API | Acceptance Criteria |
|---|---|---|---|
| A1 | Đăng ký (tên, email, mật khẩu, trình độ khởi điểm, mục tiêu ngày) | `POST /auth/register` | Validate email/mật khẩu ≥ 6 ký tự/tên; lỗi 409/400 hiện đúng thông điệp server; thành công lưu JWT ở SecureStore và vào Dashboard. |
| A2 | Đăng nhập | `POST /auth/login` | 401 hiện "sai thông tin" mà không xóa phiên khác; thành công như A1. |
| A3 | Khôi phục phiên khi mở app | `GET /auth/me` | Có token hợp lệ ⇒ vào thẳng app; token sai/hết hạn ⇒ xóa token, về đăng nhập. |
| A4 | Đăng xuất | — | Xóa token SecureStore + state; về đăng nhập. |
| A5 | Quên mật khẩu (có đếm ngược gửi lại 60 s) | `POST /auth/forgot-password` | Luôn hiện thông báo trung lập khi 200; 503/429 hiện đúng thông điệp server. |
| A6 | Đặt lại mật khẩu | `POST /auth/reset-password` | Nhận **liên kết hoặc token dán từ email** (token nằm trong `#token=`); xác nhận khớp, 6–72 ký tự; token sai ⇒ màn hình "liên kết không dùng được". |
| A7 | Xử lý 401 toàn cục | — | Bất kỳ 401 (trừ `/auth/login`) khi đang có token ⇒ xóa phiên. |

### B. Dashboard — Must
`GET /dashboard/summary|weak-words|skills|vocabulary-growth|daily-challenge|review-forecast`, `POST /dashboard/daily-challenge/claim`.
AC: hiển thị lời chào + số từ cần ôn + nút "Bắt Đầu Phiên Học Hôm Nay" (→ ôn SRS); 4 thẻ số liệu (Tổng từ, Mastered, Đang học, Cần ôn); 6 kỹ năng (`—` khi chưa có dữ liệu) + khuyến nghị kỹ năng yếu nhất; thử thách ngày (chạm nhiệm vụ để đi tới bài, nút nhận thưởng khi hoàn thành); 3 từ hay sai; biểu đồ tăng trưởng 7 ngày; khối Thư viện (xem E). Mỗi khối lỗi độc lập có nút thử lại; kéo để làm mới.

### C. Vocabulary (kho cá nhân) — Must
| ID | Chức năng | API | AC |
|---|---|---|---|
| C1 | Danh sách + 6 tab lọc (Tất cả, Từ mới, Đang học, Cần ôn SRS, Đã nhớ, Hay sai) + đếm | `GET /user-vocabularies?filter&search&page&limit` | Tìm kiếm debounce 300 ms; phân trang 20/lần (tải thêm); trạng thái empty rõ ràng. |
| C2 | Nghe phát âm, xóa khỏi danh sách (xác nhận) | `DELETE /user-vocabularies/:vocabularyId` | Xóa xong làm mới danh sách + đếm. |
| C3 | Chi tiết từ + hồ sơ SRS + 6 chiều + câu đã đặt | `GET /vocabularies/:id`, `GET /vocabularies/:id/progress`, `POST /user-vocabularies/:id` | Nút "Thêm vào danh sách học"/"Ôn tập ngay"/"Chỉnh sửa"/"Tạo câu với từ này". |
| C4 | Thêm từ (kèm tra cứu kho, tạo Pinyin tự động, tra cứu AI, ví dụ, tags, giai đoạn khởi điểm) | `POST /vocabularies`, `GET /vocabularies/lookup`, `POST /pinyin/convert`, `POST /vocabularies/ai-lookup`, `POST /user-vocabularies/:id` | Trùng ⇒ 409 hiển thị đúng; gợi ý AI chỉ điền ô còn trống và gắn nhãn "AI gợi ý"; không lưu cho đến khi bấm Lưu. |
| C5 | Sửa từ + ghi chú/mẹo nhớ cá nhân | `PUT /vocabularies/:id`, `PATCH /user-vocabularies/:vocabularyId`, `GET /tags` | Server từ chối khi người khác đang học từ ⇒ hiển thị thông điệp. |
| C6 | Xuất danh sách (CSV) | (dữ liệu đang hiển thị) | Dùng Share sheet hệ điều hành (web dùng tải file). |

### D. Thư viện từ vựng (Library) — Must
`GET /catalog/overview|words|words/:id`, `POST /catalog/enroll`, `POST /user-vocabularies/:id`.
AC: 3 tab (Cấp độ HSK / Chủ đề / Trình độ) + lưới bộ từ + tiến độ đã thêm; danh sách từ phân trang "Xem thêm", tìm kiếm; chi tiết từ (Hán Việt, phồn thể, lượng từ, cách dùng, kết hợp từ, đồng/trái nghĩa, ví dụ) dạng bottom-sheet/modal; nút Thêm / Đã có; "Học bộ này" (enroll 20 + mở thẻ ghi nhớ), "Luyện tập" (enroll + mở luyện theo bộ), "Thêm cả bộ" (enroll 300). 409 khi thêm từ đã có coi như thành công.

### E. Học & Luyện tập — Must
Engine chung gọi `POST /practice/sessions` (`sessionType`, `sessionSize` 1–50, `exerciseTypes`, `sentenceSource`, `scope`), `POST /practice/sessions/:id/answers`, `PUT /practice/sessions/:id/complete`, `GET /practice/sessions/:id`.

| Bài | exerciseType | inputMode | Chấm |
|---|---|---|---|
| Trắc nghiệm / Trắc nghiệm ngược / Pinyin / Nghe từ vựng | QUIZ, REVERSE_QUIZ, PINYIN, LISTENING | choice | Server |
| Điền chỗ trống / Dịch Trung→Việt | FILL_BLANK, TRANSLATION | choice | Server |
| Sắp xếp câu | SENTENCE_ORDER | order | Server (khớp chuỗi) |
| Dịch Việt→Trung / Chính tả | TRANSLATION_HUB, DICTATION | text | Server (khớp chuỗi) |
| Tự đặt câu | SENTENCE_CREATION | text | Server **chỉ kiểm từ khóa** |
| Flashcard / Ôn SRS / Học bộ từ | FLASHCARD | flashcard | **Tự đánh giá** Again/Hard/Good/Easy → `quality` 1/3/4/5 |
| Luyện viết | WRITING | self | Chấm tự động qua nhận diện (E3) hoặc tự đánh giá |
| Luyện nói | SPEAKING | self | **Tự đánh giá** |
| Luyện tập đa chiều / theo bộ từ / câu đã lưu | mixed | — | như từng loại |

AC chung: loading → câu hỏi → xác nhận → phản hồi (đúng/sai, đáp án, XP, khoảng cách ôn, thuần thục, thẻ từ vựng, thành tích mới) → câu tiếp → hoàn thành ⇒ màn hình kết quả. Chặn bấm đúp. Lỗi "chưa có từ vựng" có nút thêm từ. Đồng hồ, chuỗi đúng liên tiếp, XP phiên, thanh tiến độ, nút thoát. Tự đọc `display.audioText` (TTS `zh-CN`) khi sang câu mới (theo cài đặt `autoplayAudio`).
Kết quả phiên: độ chính xác, số đúng/sai, tốc độ TB, từ cần ôn, từ lên Mastered, phân phối kho từ, dự báo ôn 7 ngày (variant review).

### F. Kỹ năng ngôn ngữ
- F1 Luyện nghe, Chính tả — Must (TTS bản địa `expo-speech`).
- F2 Luyện viết chữ Hán + nhận diện — Must: vẽ bằng ngón tay (SVG), chụp PNG nền trắng, gửi **bytes thô** `POST /handwriting/recognize?vocabularyId=` (`Content-Type: image/png|jpeg|webp`, ≤ `maxImageBytes`), hiển thị top-3, điểm 0–100, gợi ý, chi tiết nét; "Câu tiếp theo" gửi `handwritingAttemptId`; cho phép tự đánh giá; chọn ảnh từ thư viện. Khi `GET /handwriting/status` báo chưa cấu hình/không phản hồi ⇒ hiển thị đúng trạng thái, **không kết quả giả**.
- F3 Luyện nói — Must (TTS + tự đánh giá). **Nhận dạng giọng nói: Not In Scope** (backend không chấm phát âm; web dùng Web Speech API của trình duyệt, không có tương đương trong Expo mà không cần native module bên thứ ba).

### G. Spaced repetition — Must
Danh sách đến hạn qua tab "Cần ôn SRS" + chip header; ôn bằng `daily_review` FLASHCARD; lịch sử ôn/khoảng cách ở chi tiết từ (`progress.history`); dự báo 7 ngày ở kết quả ôn.

### H. AI — Should
Tra cứu từ bằng AI (C4); tạo câu từ vốn từ (5 chế độ: new_word, review_mix, topic, level, selected_words) `POST /user-sentences/generate` → xem trước → `POST /user-sentences` để lưu; viết câu riêng; danh sách câu đã lưu (xóa); luyện từ câu đã lưu (`sentenceSource: "saved"`). Giới hạn 30 lượt AI/10 phút ⇒ hiển thị 429 + `Retry-After`. Khi AI chưa cấu hình ⇒ hiển thị `ai.status`/thông điệp, dùng câu có sẵn nếu server trả.

### I. Tiến độ & Tài khoản — Must/Should
- Thống kê (Must): `GET /statistics/overview?range=7d|30d|quarter|all`, 4 KPI + delta, biểu đồ cột, kỹ năng, kho từ, từ hay sai.
- Thành tích (Must): `GET /achievements`, nhóm vocabulary/streak/practice/skills, tiến độ.
- Thông báo (Must): `GET /notifications`, `PATCH /:id/read`, `POST /read-all`, `DELETE /:id`; tab Tất cả/Nhắc ôn SRS/Thành tích/Hệ thống; chuông có chấm chưa đọc.
- Cài đặt (Must): `PUT /auth/me` (tên, mục tiêu ngày, `settings{sessionSize, autoplayAudio, level}`), `PUT /auth/password`, `GET /auth/export` (chia sẻ JSON), `DELETE /auth/me` (xác nhận mật khẩu), đăng xuất.

## 4. Not In Scope
Landing/marketing page; đăng nhập Google/Apple (website cũng đang vô hiệu "sắp có"); nhận dạng giọng nói trên thiết bị; thông báo đẩy (backend không có push token); chế độ offline/đồng bộ; tìm kiếm toàn cục trên header (chỉ có ở màn ≥ xl); phím tắt; mọi thay đổi backend; Could Have: haptic, chế độ tối (website có `darkMode: class` nhưng không có công tắc).

## 5. Giới hạn kỹ thuật & chức năng chưa được backend hỗ trợ đầy đủ
1. Backend chạy Render (cold start có thể > 30 s) ⇒ timeout 45 s (AI 60 s), thông báo thân thiện.
2. Email quên mật khẩu trỏ tới `FRONTEND_URL/reset-password#token=…` (website) ⇒ app nhận token qua dán liên kết, không deep-link.
3. Nhận diện chữ viết phụ thuộc `handwriting-service` + `HANDWRITING_SERVICE_URL`; model chỉ phân loại **một chữ mỗi ảnh**.
4. Luyện nói/flashcard là tự đánh giá; SENTENCE_CREATION chỉ kiểm từ khóa (không chấm ngữ pháp) — theo `docs/api.md`.
5. Quên mật khẩu trả 503 nếu server chưa cấu hình `MAIL_*`; AI trả `unavailable` nếu thiếu `AI_*`.
6. `GET /user-vocabularies/:id` tồn tại nhưng website dùng `GET /vocabularies/:id/progress` ⇒ mobile theo website.
7. `docs/api.md` phần đầu còn mô tả cũ; theo `AGENTS.md`, code + `integration-changelog.md` là nguồn đúng (ví dụ shape `GET /user-vocabularies`, `display` của câu hỏi).

## 6. Clarifications (tự giải quyết từ source — không còn câu hỏi mở chặn việc triển khai)
| # | Câu hỏi | Quyết định & căn cứ |
|---|---|---|
| 1 | Điều hướng thay sidebar? | Bottom Tabs 5 + Menu (prompt cho phép); giữ nguyên tên mục. |
| 2 | Chọn ảnh chữ viết? | `expo-image-picker` (tương đương "Tải ảnh lên"); vẽ bằng `react-native-svg` + `react-native-view-shot`. |
| 3 | Export CSV/JSON? | `Share.share` của React Native (không thêm thư viện). |
| 4 | Đồng bộ ngôn ngữ UI? | Toàn bộ tiếng Việt như website. |
| 5 | Có cần Redux? | Không: Context cho auth + hook `useApi` (giống website). |
| 6 | Tên miền backend cấu hình thế nào? | Hằng số trong `src/config.ts`; có thể ghi đè bằng `EXPO_PUBLIC_API_URL` (không bắt buộc, không chứa secret). |

## 7. Requirements Checklist (kiểm tra độ đầy đủ — `/speckit.checklist` mô phỏng bằng tay)
- [x] Mỗi chức năng có API nguồn hoặc được ghi Not In Scope. 
- [x] Mọi endpoint trong `backend/src/routes` được web dùng đều có trong phạm vi hoặc lý do loại (`/handwriting/attempts`, `/practice/sessions` list, `/user-vocabularies/:id`: web không dùng ⇒ không làm).
- [x] Có AC cho Auth, Dashboard, Vocabulary, Library, Practice, Handwriting, AI, Stats, Achievements, Notifications, Settings.
- [x] Trạng thái loading/empty/error/success được yêu cầu ở mục 3 (AC chung) và Constitution #11.
- [x] Rủi ro backend/hạ tầng nêu ở mục 5.
- [x] Không có tính năng ngoài website.
