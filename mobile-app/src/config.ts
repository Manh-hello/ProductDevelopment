/** Backend đã triển khai (Render). Có thể ghi đè bằng EXPO_PUBLIC_API_URL khi chạy backend cục bộ (không phải secret). */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://productdevelopment-5xda.onrender.com/api').replace(/\/$/, '');

/** Render free tier có thể "ngủ" và mất > 30 s để khởi động lại, nên timeout rộng hơn mặc định. */
export const REQUEST_TIMEOUT_MS = 45_000;
/** Các endpoint gọi AI (tra từ, sinh câu) chậm hơn. */
export const AI_TIMEOUT_MS = 60_000;
