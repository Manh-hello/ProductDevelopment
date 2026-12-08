# Plan — kiến trúc và triển khai (001-mobile-app)

## 1. Cấu trúc thư mục (tối thiểu)
```
mobile-app/
├── app.json  package.json  tsconfig.json  index.ts  App.tsx  README.md
├── assets/                       # icon, splash, adaptive-icon (PNG sinh bằng script, chỉ logo 字)
└── src/
    ├── config.ts                 # API_BASE_URL, timeout
    ├── theme.ts                  # design tokens (màu, chữ, bo góc, bóng)
    ├── navigation/               # types.ts, RootNavigator.tsx, MainTabs.tsx
    ├── api/                      # client.ts (fetch+JWT+lỗi), index.ts (endpoint), types.ts
    ├── lib/                      # auth.tsx, useApi.ts, speak.ts, practiceConfigs.ts, usePracticeSession.ts, catalog.ts, format.ts
    ├── components/               # ui.tsx, Icon.tsx, Screen.tsx, AppHeader.tsx, PageState.tsx, WordRow/WordDetail, SetPicker/SetActions, DrawPad, HandwritingPanel, VocabularyForm, SentenceGenerator
    └── screens/                  # Auth, ForgotPassword, ResetPassword, Dashboard, Vocabulary, VocabularyDetail, VocabularyEdit, Library, PracticeHub, PracticeRunner, SessionResult, Sentences, SavedSentences?, Menu, Statistics, Achievements, Notifications, Settings
```

## 2. Kiến trúc
- **API client** (`api/client.ts`): `request<T>(path, opts)`; bóc `{success,data}`; gắn Bearer từ bộ nhớ (nạp từ SecureStore khi khởi động); timeout bằng `AbortController`; lỗi → `ApiError(status, message, fieldErrors, retryAfter)`; 401 (trừ `/auth/login`) gọi `onUnauthorized`; lỗi mạng/timeout → `status 0` thông điệp tiếng Việt. Không log header/token.
- **Auth** (`lib/auth.tsx`): `AuthProvider` giữ `user`, `summary` (dashboard summary cho header), `status: loading|signedOut|signedIn`. `RootNavigator` render nhánh theo trạng thái.
- **Dữ liệu**: hook `useApi(fetcher, deps)` (loading/error/data/reload, bỏ kết quả khi unmount) — cùng ngữ nghĩa với website; `PageState` cho loading/error/empty. Danh sách lớn dùng "tải thêm" theo `pagination`.
- **Practice**: `practiceConfigs.ts` là bảng 16 cấu hình (khóa → `sessionType/exerciseTypes/defaultSize/badge/title`). `PracticeRunnerScreen` nhận `{kind, scope?, size?}`; `usePracticeSession` là máy trạng thái (loading → question → feedback → finishing).
- **Theme**: `theme.ts` xuất `colors` (toàn bộ token Tailwind), `radius`, `space`, `type` (10 preset chữ), `shadow`. `ui.tsx` có `T` (Text theo preset), `Card`, `Button`, `Chip`, `ProgressBar`, `Field`.
- **Tương thích Android/iOS**: `KeyboardAvoidingView` (iOS padding / Android height) bao form; `SafeAreaView` từ `react-native-safe-area-context`; shadow đổi sang `elevation` trên Android; không dùng API chỉ có một nền tảng.
- **Bảo mật**: SecureStore; không secret trong source; `EXPO_PUBLIC_API_URL` tùy chọn (không bí mật).

## 3. Phase triển khai & phụ thuộc
| Phase | Nội dung | Phụ thuộc |
|---|---|---|
| P0 | Khởi tạo Expo, TS, app.json, assets | — |
| P1 | Theme, ui, Icon, Screen, PageState, config | P0 |
| P2 | API client + types + endpoints, Auth context, SecureStore | P1 |
| P3 | Navigation (Root, Tabs, Menu), AppHeader | P1, P2 |
| P4 | Auth screens (login/register/forgot/reset) | P2, P3 |
| P5 | Dashboard | P2, P3 (+ Library blocks ở P7) |
| P6 | Vocabulary list/detail/form/edit | P2, P3 |
| P7 | Library + WordDetail + SetActions | P2, P6 |
| P8 | Practice engine + hub + result (choice/text/order/flashcard) | P2, P3 |
| P9 | Writing (DrawPad/Handwriting) + Speaking | P8 |
| P10 | Sentences + AI generator + saved sentences | P6, P8 |
| P11 | Statistics, Achievements, Notifications, Settings | P2, P3 |
| P12 | Hoàn thiện: kiểm tra icon, typecheck, bundle, dọn file | tất cả |

## 4. Chiến lược kiểm tra
`npx tsc --noEmit`; `npx expo export --platform android` và `--platform ios` (Metro bundle để bắt lỗi import/cú pháp); script kiểm tra tên icon so với glyph map; quét secret; so sánh checksum `frontend/ backend/ docs/ handwriting-service/` trước/sau; kiểm tra `expo-doctor` nếu chạy được. Kiểm thử trên thiết bị: **chưa thực hiện được** trong môi trường này ⇒ ghi vào báo cáo.
