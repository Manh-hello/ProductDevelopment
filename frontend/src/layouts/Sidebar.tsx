import NavLinks, { type NavItem, type NavStyle } from './NavLinks';
import { useActiveNavKey } from './navigation';
import { useAuth } from '../lib/auth';

const NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard & Tổng Quan',
    icon: 'grid_view',
  },
  {
    key: 'vocabulary',
    label: 'Kho Từ Vựng Cá Nhân',
    icon: 'auto_stories',
  },
  {
    key: 'library',
    label: 'Thư Viện Từ Vựng HSK',
    icon: 'library_books',
  },
  {
    key: 'practice',
    label: 'Luyện Tập',
    icon: 'model_training',
  },
  {
    key: 'sentences',
    label: 'Luyện Câu',
    icon: 'edit_note',
  },
  {
    key: 'speaking',
    label: 'Luyện Phát Âm',
    icon: 'record_voice_over',
  },
  {
    key: 'statistics',
    label: 'Thống Kê & Tiến Độ',
    icon: 'insights',
  },
  {
    key: 'achievements',
    label: 'Thành Tích & Huân Chương',
    icon: 'emoji_events',
  },
  {
    key: 'settings',
    label: 'Cài Đặt',
    icon: 'tune',
  },
];
const NAV_STYLE: NavStyle = {
  inactive:
    'flex items-center gap-space-sm px-space-md py-2.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-all font-title-sm text-title-sm',
  active:
    'flex items-center gap-space-sm px-space-md py-2.5 rounded-lg transition-all bg-primary-container text-on-primary font-bold shadow-sm',
  icon: 'material-symbols-outlined text-[20px]',
  label: '',
};

export default function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const { summary } = useAuth();
  const total = Math.max(summary?.totalWords ?? 0, 1);
  const pct = (n: number | undefined) => `${Math.round(((n ?? 0) / total) * 100)}%`;
  const active = useActiveNavKey();
  return (
    <>
      {/* Nền mờ chỉ khi ngăn kéo mở trên màn hình nhỏ */}
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} aria-hidden="true"></div>}
    <aside
      id="app-sidebar"
      aria-label="Menu chính"
      className={`fixed left-0 top-0 h-full w-72 max-w-[85vw] bg-surface-container-low z-50 flex flex-col justify-between overflow-y-auto py-space-lg px-gutter-sm shadow-[0_1px_8px_rgba(0,0,0,0.04)] transition-transform duration-200 lg:translate-x-0 lg:visible lg:shadow-[0_1px_8px_rgba(0,0,0,0.04)] ${open ? 'translate-x-0 visible shadow-2xl' : '-translate-x-full invisible'}`}
    >
      <button type="button" onClick={onClose} aria-label="Đóng menu" className="lg:hidden absolute right-2 top-2 w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container">
        <span className="material-symbols-outlined">close</span>
      </button>
      <div className="flex flex-col gap-space-lg">
        <div className="px-space-xs">
          <div className="flex items-center gap-space-sm">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-on-primary font-headline-xl text-headline-md font-bold shadow-[0_2px_8px_rgba(149,0,42,0.2)]">
              字
            </div>
            <div className="flex flex-col">
              <span className="font-headline-lg text-headline-md font-bold text-on-surface tracking-tight leading-none">
                汉字通
              </span>
              <span className="font-label-sm text-label-sm text-primary tracking-wider uppercase font-bold mt-1">
                HanziSRS
              </span>
            </div>
          </div>
          <div className="mt-space-sm inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant font-label-sm text-label-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>SRS Spaced Repetition
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          <NavLinks items={NAV_ITEMS} style={NAV_STYLE} active={active} />
        </nav>
      </div>
      <div className="px-space-xs">
        <div className="p-space-md rounded-xl bg-surface-container flex flex-col gap-space-xs">
          <div className="flex items-center justify-between">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
              Độ thuần thục SRS
            </span>
            <span className="font-label-sm text-label-sm font-bold text-secondary">{pct(summary?.masteredWords)}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container-highest overflow-hidden flex">
            <div className="h-full bg-secondary-fixed-dim" style={{ width: pct(summary?.newWords) }}></div>
            <div className="h-full bg-secondary" style={{ width: pct(Math.max((summary?.learningWords ?? 0) - (summary?.dueWords ?? 0), 0)) }}></div>
            <div className="h-full bg-tertiary" style={{ width: pct(summary?.dueWords) }}></div>
            <div className="h-full bg-primary" style={{ width: pct(summary?.masteredWords) }}></div>
          </div>
          <div className="flex items-center justify-between text-on-surface-variant font-label-sm text-label-sm mt-1">
            <span>{summary?.totalWords ?? 0} từ trong kho</span>
            <span>{summary?.masteredWords ?? 0} Từ Đã Nhớ</span>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
}
