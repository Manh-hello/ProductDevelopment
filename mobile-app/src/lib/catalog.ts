import type { CatalogOverview, CatalogScope } from '../api/types';

export type SetTab = 'level' | 'topic' | 'band';
export const TAB_LABELS: Record<SetTab, string> = { level: 'Cấp độ HSK', topic: 'Chủ đề', band: 'Trình độ' };
export const BAND_LABELS: Record<NonNullable<CatalogScope['band']>, string> = {
  beginner: 'Sơ cấp',
  intermediate: 'Trung cấp',
  advanced: 'Cao cấp',
};

export const scopeKey = (s: CatalogScope) => `${s.level ?? ''}|${s.topic ?? ''}|${s.band ?? ''}`;
export const scopeLabel = (s: CatalogScope) => [s.level, s.topic, s.band ? BAND_LABELS[s.band] : undefined].filter(Boolean).join(' · ');
export const tabOfScope = (s: CatalogScope | undefined): SetTab => (s?.topic ? 'topic' : s?.band ? 'band' : 'level');

/** Bộ mặc định cho một tab: mục đầu tiên đã có từ. */
export function defaultScope(overview: CatalogOverview, tab: SetTab): CatalogScope {
  if (tab === 'topic') return { topic: overview.topics[0]?.name };
  if (tab === 'band') return { band: (overview.bands.find((b) => b.total > 0) ?? overview.bands[0]).key };
  return { level: (overview.levels.find((l) => l.total > 0) ?? overview.levels[0]).level };
}
