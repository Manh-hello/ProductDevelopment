/** Client HTTP duy nhất cho backend: gắn JWT, bóc `{ success, data }`, timeout, chuẩn hoá lỗi. */
import * as SecureStore from 'expo-secure-store';
import { AI_TIMEOUT_MS, API_BASE_URL, REQUEST_TIMEOUT_MS } from '../config';

const TOKEN_KEY = 'hanzisrs.jwt';

/** JWT chỉ nằm trong SecureStore (Keychain/Keystore). Bản sao trong bộ nhớ để request không phải đọc đĩa mỗi lần. */
let cachedToken: string | null = null;
export const tokenStore = {
  async load(): Promise<string | null> {
    try {
      cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      cachedToken = null;
    }
    return cachedToken;
  },
  async set(token: string): Promise<void> {
    cachedToken = token;
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  async clear(): Promise<void> {
    cachedToken = null;
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch {
      /* không còn gì để xoá */
    }
  },
  has: () => cachedToken !== null,
};

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string[]>;
  /** Số giây chờ (header Retry-After) khi bị 429. */
  retryAfter?: number;
  constructor(message: string, status: number, fieldErrors?: Record<string, string[]>, retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.retryAfter = retryAfter;
  }
}

/** Thông điệp tiếng Việt khi server không trả `message` (hoặc trả HTML của proxy). */
const FALLBACK: Record<number, string> = {
  400: 'Dữ liệu gửi lên không hợp lệ.',
  401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu yêu cầu.',
  409: 'Dữ liệu bị trùng hoặc xung đột.',
  429: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  500: 'Máy chủ gặp lỗi. Vui lòng thử lại sau.',
  502: 'Máy chủ tạm thời không phản hồi. Vui lòng thử lại sau.',
  503: 'Dịch vụ hiện chưa khả dụng.',
  504: 'Máy chủ phản hồi quá chậm. Vui lòng thử lại.',
};

type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Gửi nguyên bytes ảnh thay vì JSON (nhận diện chữ viết). */
  raw?: { blob: Blob; mime: string };
  query?: Query;
  signal?: AbortSignal;
  /** Dùng timeout dài cho endpoint AI. */
  slow?: boolean;
}

/** Được AuthProvider đăng ký: gọi khi server trả 401 hợp lệ (đang có token). */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

function buildQuery(query?: Query): string {
  if (!query) return '';
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export async function request<T>(path: string, { method = 'GET', body, raw, query, signal, slow }: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, slow ? AI_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  // Hủy từ bên ngoài (rời màn hình) cũng hủy request đang chạy.
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  const hadToken = tokenStore.has();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (raw) headers['Content-Type'] = raw.mime;
  else if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cachedAuthHeader()) headers.Authorization = cachedAuthHeader()!;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: raw ? raw.blob : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new ApiError('Máy chủ phản hồi quá chậm (có thể đang khởi động lại). Vui lòng thử lại sau ít giây.', 0);
    }
    if ((err as Error).name === 'AbortError') throw err; // bị hủy chủ động: để nơi gọi bỏ qua
    throw new ApiError('Không kết nối được máy chủ. Hãy kiểm tra kết nối mạng.', 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  const json = (await res.json().catch(() => null)) as
    | { success: boolean; data?: T; message?: string; errors?: Record<string, string[]> }
    | null;

  if (!res.ok || !json?.success) {
    if (res.status === 401 && hadToken && !path.startsWith('/auth/login')) onUnauthorized?.();
    const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
    const message = json?.message ?? FALLBACK[res.status] ?? `Lỗi ${res.status}`;
    throw new ApiError(
      res.status === 429 && retryAfter ? `${message} (thử lại sau ${retryAfter} giây)` : message,
      res.status,
      json?.errors,
      retryAfter
    );
  }
  return json.data as T;
}

function cachedAuthHeader(): string | null {
  return cachedToken ? `Bearer ${cachedToken}` : null;
}

export const get = <T,>(path: string, query?: Query, signal?: AbortSignal) => request<T>(path, { query, signal });
export const post = <T,>(path: string, body?: unknown, slow = false) => request<T>(path, { method: 'POST', body: body ?? {}, slow });
export const put = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: body ?? {} });
export const patch = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: body ?? {} });
export const del = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'DELETE', body });
export const postImage = <T,>(path: string, blob: Blob, mime: string, query?: Query) => request<T>(path, { method: 'POST', raw: { blob, mime }, query });

/** Chuẩn hoá lỗi bất kỳ thành chuỗi hiển thị cho người dùng. */
export const errorMessage = (e: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string =>
  e instanceof ApiError ? e.message : fallback;

/** Lỗi theo field đầu tiên (Zod) nếu có, nếu không thì thông điệp chung. */
export const firstFieldError = (e: unknown, fallback?: string): string =>
  e instanceof ApiError ? (Object.values(e.fieldErrors ?? {})[0]?.[0] ?? e.message) : (fallback ?? 'Đã xảy ra lỗi. Vui lòng thử lại.');
