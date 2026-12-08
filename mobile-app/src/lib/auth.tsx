import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi, dashboardApi } from '../api';
import { setUnauthorizedHandler, tokenStore } from '../api/client';
import type { DashboardSummary, User } from '../api/types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: User | null;
  /** Số liệu hiển thị ở header (streak, XP, từ cần ôn...) — làm mới bằng refreshSummary(). */
  summary: DashboardSummary | null;
  login: (email: string, password: string) => Promise<void>;
  register: (body: { name: string; email: string; password: string; dailyGoal?: number; level?: string }) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
  refreshSummary: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  const logout = useCallback(async () => {
    await tokenStore.clear();
    setUser(null);
    setSummary(null);
    setStatus('signedOut');
  }, []);

  const refreshSummary = useCallback(async () => {
    try {
      setSummary(await dashboardApi.summary());
    } catch {
      /* header chỉ là phụ trợ, bỏ qua lỗi */
    }
  }, []);

  // 401 hợp lệ từ bất kỳ request nào ⇒ xoá phiên.
  useEffect(() => {
    setUnauthorizedHandler(() => void logout());
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Khôi phục phiên khi mở app.
  useEffect(() => {
    let alive = true;
    (async () => {
      const token = await tokenStore.load();
      if (!token) return alive && setStatus('signedOut');
      try {
        const me = await authApi.me();
        if (!alive) return;
        setUser(me);
        setStatus('signedIn');
        void refreshSummary();
      } catch (e) {
        // 401 đã được xử lý (xoá token). Lỗi mạng: giữ token nhưng báo chưa đăng nhập để người dùng thử lại.
        if (alive) setStatus('signedOut');
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshSummary]);

  const afterAuth = useCallback(
    async (res: { user: User; token: string }) => {
      await tokenStore.set(res.token);
      setUser(res.user);
      setStatus('signedIn');
      void refreshSummary();
    },
    [refreshSummary]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      summary,
      login: async (email, password) => afterAuth(await authApi.login(email, password)),
      register: async (body) => afterAuth(await authApi.register(body)),
      logout,
      setUser,
      refreshSummary,
    }),
    [status, user, summary, afterAuth, logout, refreshSummary]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>');
  return ctx;
}
