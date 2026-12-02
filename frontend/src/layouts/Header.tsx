import { Link, useNavigate } from 'react-router-dom';
import useSearchKeyDown from './useSearchKeyDown';
import { useAuth } from '../lib/auth';

export default function Header({ onMenu }: { onMenu?: () => void }) {
  const { user, summary } = useAuth();
  const navigate = useNavigate();
  const onSearchKeyDown = useSearchKeyDown();
  return (
    <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 sm:h-20 bg-surface/85 backdrop-blur-xl z-30 px-2 xs:px-3 sm:px-gutter flex items-center justify-between gap-2 shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="flex items-center gap-space-md shrink-0">
        <button type="button" onClick={onMenu} aria-label="Mở menu" aria-controls="app-sidebar" className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-on-surface hover:bg-surface-container">
          <span className="material-symbols-outlined">menu</span>
        </button>
        <div className="relative hidden xl:block">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
            search
          </span>
          <input
            className="w-72 pl-10 pr-space-md py-2 rounded-lg bg-surface-container border-none text-on-surface placeholder:text-on-surface-variant font-body-sm text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            placeholder="Tra cứu Hán tự, Pinyin, nghĩa..."
            type="text"
            onKeyDown={onSearchKeyDown}
          />
        </div>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-space-md min-w-0">
        <div className="flex items-center gap-1 sm:gap-space-sm min-w-0">
          <div className="h-8 sm:h-9 px-2 sm:px-3 rounded-full bg-tertiary-fixed text-on-tertiary-fixed flex items-center gap-1.5 font-label-md text-label-md shadow-[0_2px_8px_rgba(217,119,6,0.18)]">
            <span className="material-symbols-outlined text-[18px] text-tertiary">local_fire_department</span>
            <span>{summary?.currentStreak ?? user?.currentStreak ?? 0}<span className="hidden sm:inline"> Ngày</span></span>
          </div>
          <div className="hidden xs:flex h-8 sm:h-9 px-2 sm:px-3 rounded-full bg-surface-container-high text-on-surface items-center gap-1.5 font-label-md text-label-md">
            <span className="material-symbols-outlined text-[18px] text-secondary">bolt</span>
            <span>{(summary?.xp ?? user?.totalXp ?? 0).toLocaleString('vi-VN')}<span className="hidden sm:inline"> XP</span></span>
          </div>
          <div
            className="h-8 sm:h-9 px-2 sm:px-3 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center gap-1.5 cursor-pointer font-label-md text-label-md"
            onClick={() => navigate('/review')}
            role="button"
          >
            <span
              className="material-symbols-outlined text-[18px] text-primary relative"
              title="Thông báo"
              onClick={(e) => {
                e.stopPropagation();
                navigate('/notifications');
              }}
            >
              notifications
              {(summary?.unreadNotifications ?? 0) > 0 && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-error"></span>}
            </span>
            <span>{summary?.dueWords ?? 0}<span className="hidden md:inline"> Từ cần ôn</span></span>
          </div>
        </div>
        <button
          aria-label="Thêm từ mới"
          className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-space-md h-8 sm:h-auto sm:py-2.5 shrink-0 rounded-lg bg-primary-container text-on-primary font-title-sm text-title-sm hover:opacity-95 shadow-[0_4px_12px_rgba(190,18,60,0.25)] transition-all"
          type="button"
          onClick={() => navigate('/vocabulary/new')}
        >
          <span className="material-symbols-outlined text-[20px]">add_circle</span>
          <span className="hidden sm:inline">Thêm từ mới</span>
        </button>
        <div
          className="flex items-center gap-space-sm sm:pl-space-xs sm:border-l border-surface-container-highest shrink-0 cursor-pointer"
          onClick={() => navigate('/settings')}
          role="button"
        >
          <div className="flex flex-col text-right hidden sm:flex">
            <span className="font-title-sm text-title-sm font-bold text-on-surface leading-snug">{user?.displayName ?? ''}</span>
            <span className="font-label-sm text-label-sm text-primary font-bold">Lv.{summary?.level ?? 1} {summary?.levelTitle ?? ''}</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shadow-sm shrink-0">
            <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
          </div>
        </div>
      </div>
    </header>
  );
}
