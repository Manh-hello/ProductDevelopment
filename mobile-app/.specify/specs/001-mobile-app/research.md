# Research — quyết định kỹ thuật (001-mobile-app)

Đã kiểm tra trong môi trường thực thi: `npm view expo dist-tags` → `latest = 58.1.1`; `expo/bundledNativeModules.json` của SDK 58 cho phiên bản tương thích bên dưới. Các phiên bản trong `package.json` lấy từ đó (không đoán).

| Hạng mục | Chọn | Lý do / tương thích |
|---|---|---|
| Runtime | Expo SDK 58, React Native 0.88.1, React 19.3.0 | Bản `latest` của Expo; chạy Expo Go bản mới nhất mà không cần native build. |
| Ngôn ngữ | TypeScript ~5.9 (`strict`) | Ổn định với Expo; TS 7 (native port) chưa cần thiết. |
| Điều hướng | `@react-navigation/native` 7 + `native-stack` + `bottom-tabs`; `react-native-screens`, `react-native-safe-area-context` | Prompt yêu cầu React Navigation. Không dùng Drawer ⇒ không cần Reanimated/Gesture Handler (giảm phụ thuộc native). |
| Mạng | `fetch` + `AbortController` | Prompt yêu cầu Fetch API; không axios. |
| Lưu JWT | `expo-secure-store` | Prompt cấm AsyncStorage cho JWT. Không cần AsyncStorage vì mọi cài đặt đã lưu ở server (`users.settings`). |
| Âm thanh/phát âm | `expo-speech` (TTS `zh-CN`) | Thay `speechSynthesis` của trình duyệt. |
| Vẽ chữ | `react-native-svg` (nét vẽ) + `react-native-view-shot` (xuất PNG) | Backend nhận **bytes ảnh thô** PNG/JPEG/WebP; tái tạo `canvas.toBlob`. Cả hai có trong `bundledNativeModules`. |
| Chọn ảnh | `expo-image-picker` | Tương đương nút "Tải ảnh lên" của `HandwritingPanel`. |
| Font | `expo-font` + `@expo-google-fonts/plus-jakarta-sans`, `@expo-google-fonts/noto-serif` | Cùng font website (`index.html`). |
| Icon | `@expo/vector-icons` (MaterialIcons) | Website dùng Material Symbols; dùng cùng tên glyph (đổi `_` → `-`). Có script kiểm tra tên glyph (xem tasks T-ICON). |
| State | React Context (auth) + hook `useApi` | Giống website; Redux không cần thiết. |
| Chia sẻ file | `Share` của RN | Thay tải file CSV/JSON của trình duyệt. |
| Xác nhận | `Alert.alert` | Thay `window.confirm`. |

## Ánh xạ web → mobile (không dùng được trên mobile)
| Web | Mobile |
|---|---|
| `localStorage` token | `expo-secure-store` |
| `speechSynthesis` | `expo-speech` |
| `SpeechRecognition` | Không có ⇒ luyện nói tự đánh giá (Not In Scope: STT) |
| `<canvas>` + `toBlob` | SVG + `captureRef` → file PNG → `fetch(uri).blob()` |
| `<input type=file>` | `expo-image-picker` |
| `window.confirm` | `Alert.alert` |
| `URL.createObjectURL` tải file | `Share.share` |
| Keyboard shortcuts | Bỏ (không có ý nghĩa trên mobile) |
| Tailwind classes | Design tokens trong `src/theme.ts` (trích từ `frontend/tailwind.config.js`) |

## Rủi ro
- Không có thiết bị/emulator trong môi trường Claude Web ⇒ chỉ kiểm tra được `tsc` và Metro bundle (`expo export`); không thể xác nhận hành vi chạm/vẽ/âm thanh trên máy thật. Ghi rõ ở báo cáo Converge.
- Không truy cập được `productdevelopment-5xda.onrender.com` từ sandbox (mạng chỉ cho phép danh sách domain cố định) ⇒ chưa thể kiểm thử gọi API thật từ đây.
