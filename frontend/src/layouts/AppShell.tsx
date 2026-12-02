import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import Header from './Header';
import Sidebar from './Sidebar';

/**
 * Shell duy nhất của ứng dụng.
 * - Từ 1024 px (lg) trở lên: sidebar cố định bên trái như cũ.
 * - Dưới 1024 px: sidebar là ngăn kéo (drawer) mở bằng nút menu ở header; đóng khi chọn trang, bấm nền mờ hoặc nhấn Esc.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setNavOpen(false), [pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false);
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';                 // không cuộn nội dung phía sau khi ngăn kéo đang mở
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [navOpen]);

  return (
    <>
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="lg:pl-72 min-w-0">
        <Header onMenu={() => setNavOpen(true)} />
        <main className="w-full min-w-0 pt-16 sm:pt-20 bg-background min-h-screen px-3 xs:px-4 sm:px-gutter py-space-md sm:py-space-lg">{children}</main>
      </div>
    </>
  );
}
