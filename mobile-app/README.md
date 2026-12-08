# HanziSRS Mobile (汉字通) — React Native / Expo

Ứng dụng di động (Android + iOS) cho website học tiếng Trung trong repo này. Dùng **chung backend** đã triển khai
(`https://productdevelopment-5xda.onrender.com/api`); không có backend/database riêng.

## Chạy bằng VS Code
```bash
cd mobile-app
npm install
npx expo start          # quét QR bằng Expo Go (SDK 58), hoặc nhấn a (Android) / i (iOS)
npm run typecheck       # tsc --noEmit
```
- Máy chủ Render có thể "ngủ": lần gọi đầu có thể chậm 30–50 s.
- Chạy backend cục bộ: tạo `.env` (không commit) với `EXPO_PUBLIC_API_URL=http://<IP-máy>:4000/api`.
- Luyện viết/nhận diện chữ cần backend cấu hình `HANDWRITING_SERVICE_URL`; quên mật khẩu cần `MAIL_*`; AI cần `AI_*`.

## Tài liệu Spec Kit
`.specify/memory/constitution.md` · `.specify/specs/001-mobile-app/{spec,plan,tasks,research}.md`
(trạng thái triển khai và giới hạn nằm ở `tasks.md` mục "Converge").
