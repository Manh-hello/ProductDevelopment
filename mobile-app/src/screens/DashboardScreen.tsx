import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { dashboardApi, catalogApi } from '../api';
import { errorMessage } from '../api/client';
import Icon from '../components/Icon';
import { SetActions, SetPicker, WordRow } from '../components/library';
import { ErrorBox } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, Eyebrow, ProgressBar, Row, T, Han } from '../components/ui';
import { useAuth } from '../lib/auth';
import { defaultScope, scopeKey, scopeLabel, type SetTab } from '../lib/catalog';
import { PRACTICE_CONFIGS, type PracticeKind } from '../lib/practiceConfigs';
import useApi from '../lib/useApi';
import type { CatalogScope } from '../api/types';
import type { RootStackParamList } from '../navigation/types';
import { colors, type } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const DAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const SKILLS: { key: string; icon: string; label: string }[] = [
  { key: 'recognition', icon: 'visibility', label: 'Nhận diện Hán tự' },
  { key: 'speaking', icon: 'record_voice_over', label: 'Luyện nói Speaking' },
  { key: 'pinyin', icon: 'music_note', label: 'Pinyin & Thanh điệu' },
  { key: 'listening', icon: 'headphones', label: 'Nghe hiểu Audio' },
  { key: 'sentence', icon: 'edit_note', label: 'Đặt câu & Ngữ cảnh' },
  { key: 'writing', icon: 'draw', label: 'Viết & Chính tả' },
];

function StatCard({ label, icon, value, unit, note, noteIcon, pct, color, alert }: {
  label: string; icon: string; value: number; unit: string; note: string; noteIcon: string; pct: number; color: 'primary' | 'secondary' | 'tertiary'; alert?: boolean;
}) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: '46%', gap: 6, borderWidth: alert ? 1 : 0, borderColor: colors['primary-fixed-dim'] }} padding={14}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase', flexShrink: 1 }}>{label}</T>
        <Icon name={icon} size={18} color={color} />
      </Row>
      <Row gap={4} style={{ alignItems: 'baseline' }}>
        <T v="headline-lg">{String(value)}</T>
        <T v="body-sm" color="on-surface-variant">{unit}</T>
      </Row>
      <Row gap={4}><Icon name={noteIcon} size={14} color={color} /><T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', flexShrink: 1 }}>{note}</T></Row>
      <ProgressBar pct={pct} color={color} height={6} />
    </Card>
  );
}

/** Khối "Thư viện từ vựng" nhúng trong Dashboard (website: LibrarySection embedded). */
function LibraryBlock() {
  const nav = useNavigation<Nav>();
  const overview = useApi(() => catalogApi.overview());
  const [tab, setTab] = useState<SetTab>('level');
  const [picked, setPicked] = useState<CatalogScope | null>(null);
  const ov = overview.data;
  const scope = ov ? picked ?? defaultScope(ov, tab) : null;
  const key = scope ? scopeKey(scope) : '';
  const words = useApi(() => (scope ? catalogApi.words({ ...scope, limit: 8 }) : Promise.resolve(null)), [key]);
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Eyebrow>Thư Viện Từ Vựng</Eyebrow>
        <T v="headline-md">Từ vựng theo chủ đề, cấp độ HSK và trình độ</T>
        <T color="on-surface-variant">{ov ? `${ov.totalWords.toLocaleString('vi-VN')} từ` : 'Từ vựng'} có Hán tự, Pinyin và nghĩa tiếng Việt. Chạm vào một từ để xem chi tiết, hoặc chọn một bộ để học và luyện tập.</T>
      </View>
      {overview.error && !ov ? <ErrorBox message={overview.error} onRetry={overview.reload} /> : null}
      {ov && ov.totalWords > 0 && scope ? (
        <>
          <SetPicker overview={ov} tab={tab} onTab={(t) => { setTab(t); setPicked(null); }} scope={scope} onSelect={setPicked} />
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flexShrink: 1 }}>
              <T v="title-sm">{scopeLabel(scope)}</T>
              <T v="body-sm" color="on-surface-variant">{words.data ? `${words.data.pagination.total} từ · hiển thị ${Math.min(8, words.data.items.length)} từ đầu` : 'Đang tải...'}</T>
            </View>
            <T v="label-md" color="primary" onPress={() => nav.navigate('Library', { scope })}>Xem toàn bộ →</T>
          </Row>
          {words.error && !words.data ? <ErrorBox message={words.error} onRetry={words.reload} /> : null}
          <View style={{ gap: 8 }}>{words.data?.items.map((w) => <WordRow key={w.id} word={w} />)}</View>
          <SetActions scope={scope} />
        </>
      ) : null}
    </View>
  );
}

export default function DashboardScreen() {
  const nav = useNavigation<Nav>();
  const { user, summary, refreshSummary } = useAuth();
  const weakState = useApi(() => dashboardApi.weakWords());
  const skillsState = useApi(() => dashboardApi.skills());
  const challengeState = useApi(() => dashboardApi.challenge());
  const growthState = useApi(() => dashboardApi.growth());
  const [claimError, setClaimError] = useState<string | null>(null);

  const weak = (weakState.data ?? []).slice(0, 3);
  const challenge = challengeState.data;
  const growth = growthState.data;
  const nextTask = challenge?.tasks.find((t) => !t.done);
  const pct = (n: number | undefined) => Math.round(((n ?? 0) / Math.max(summary?.totalWords ?? 0, 1)) * 100);
  const acc = (key: string) => skillsState.data?.find((x) => x.key === key)?.accuracy ?? null;
  const weakest = [...(skillsState.data ?? [])].filter((x) => x.accuracy !== null).sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0))[0];
  const pace = growth ? Math.round((growth.addedInRange / 7) * 10) / 10 : 0;
  const paceLabel = summary && summary.dailyGoal > 0 ? (pace >= summary.dailyGoal ? 'Đạt mục tiêu ngày' : `Mục tiêu ${summary.dailyGoal} từ/ngày`) : '';

  const chart = (() => {
    if (!growth || growth.series.length === 0) return null;
    const totals = growth.series.map((g) => g.total);
    const min = Math.min(...totals);
    const max = Math.max(...totals);
    const pts = growth.series.map((g, i) => ({ x: 10 + (i * 470) / Math.max(growth.series.length - 1, 1), y: max === min ? 80 : 135 - ((g.total - min) / (max - min)) * 115 }));
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    return { pts, line, area: `${line} L ${pts[pts.length - 1].x} 150 L ${pts[0].x} 150 Z` };
  })();

  const refreshing = weakState.refreshing || skillsState.refreshing || challengeState.refreshing || growthState.refreshing;
  const reloadAll = () => { weakState.reload(); skillsState.reload(); challengeState.reload(); growthState.reload(); void refreshSummary(); };

  const claim = async () => {
    setClaimError(null);
    try {
      await dashboardApi.claimChallenge();
      challengeState.reload();
      void refreshSummary();
    } catch (e) {
      setClaimError(errorMessage(e, 'Không nhận được thưởng.'));
    }
  };

  return (
    <Screen header refreshing={refreshing} onRefresh={reloadAll}>
      {/* Hero */}
      <Card tone="surface-container-lowest" padding={20} style={{ gap: 12 }}>
        <Chip icon="bolt" label="SRS Dynamic Session Active" bg="secondary-container" fg="on-secondary-container" small />
        <T v="headline-lg">Chào mừng trở lại, {user?.displayName}!</T>
        <T color="on-surface-variant">
          {(summary?.dueWords ?? 0) > 0
            ? <>Hôm nay còn <T color="primary" style={{ fontFamily: type['title-sm'].fontFamily }}>{summary?.dueWords} từ cần ôn</T> để duy trì chuỗi học {summary?.currentStreak ?? 0} ngày liên tục.</>
            : <>Bạn đã ôn xong các từ đến hạn. Chuỗi học hiện tại: <T color="primary" style={{ fontFamily: type['title-sm'].fontFamily }}>{summary?.currentStreak ?? 0} ngày</T>.</>}
        </T>
        <Row gap={6}><Icon name="tune" size={16} color="on-surface-variant" /><T v="body-sm" color="on-surface-variant" style={{ flexShrink: 1 }}>Mixing Engine: 20% Mới + 50% Ôn + 30% Yếu</T></Row>
        <Button full icon="rocket_launch" label={`Bắt Đầu Phiên Học Hôm Nay (${Math.min(summary?.dueWords ?? 0, 20)} từ)`} onPress={() => nav.navigate('Practice', { kind: 'review' })} />
      </Card>

      {/* 4 thẻ số liệu */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <StatCard label="Tổng Từ Vựng" icon="library_books" value={summary?.totalWords ?? 0} unit="từ vựng" note={`Tuần này +${growth?.addedInRange ?? 0}`} noteIcon="trending_up" pct={Math.min(100, pct(summary?.newWords) + pct(summary?.learningWords) + pct(summary?.masteredWords))} color="primary" />
        <StatCard label="Đã Ghi Nhớ" icon="verified" value={summary?.masteredWords ?? 0} unit="từ" note={`${pct(summary?.masteredWords)}% Tổng kho từ`} noteIcon="check_circle" pct={pct(summary?.masteredWords)} color="secondary" />
        <StatCard label="Đang Học" icon="hourglass_top" value={summary?.learningWords ?? 0} unit="từ" note="Giai đoạn SRS 1-3" noteIcon="timelapse" pct={pct(summary?.learningWords)} color="tertiary" />
        <StatCard label="Cần Ôn Tập Ngay" icon="warning" value={summary?.dueWords ?? 0} unit="từ đến hạn" note="Cần ôn trước 23:59" noteIcon="timer" pct={pct(summary?.dueWords)} color="primary" alert />
      </View>

      {/* 6 kỹ năng + AI */}
      <Card style={{ gap: 12 }}>
        <Row gap={8}><Icon name="radar" size={22} color="primary" /><T v="headline-md" style={{ flexShrink: 1 }}>6 Chiều Kỹ Năng Ngôn Ngữ</T></Row>
        <T v="body-sm" color="on-surface-variant">Đánh giá toàn diện theo tiêu chuẩn HanziSRS Mastery Model</T>
        {skillsState.error && !skillsState.data ? <ErrorBox message={skillsState.error} onRetry={skillsState.reload} /> : null}
        {SKILLS.map((s) => (
          <View key={s.key} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={6} style={{ flexShrink: 1 }}>
                <Icon name={s.icon} size={16} color="on-surface-variant" />
                <T v="label-md" style={{ flexShrink: 1 }}>{s.label}{weakest?.key === s.key && s.key === 'writing' ? ' (Yếu nhất)' : ''}</T>
              </Row>
              <T v="label-md" color="primary">{acc(s.key) === null ? '—' : `${acc(s.key)}%`}</T>
            </Row>
            <ProgressBar pct={acc(s.key) ?? 0} color="primary" height={6} />
          </View>
        ))}
        <Row gap={10} style={{ alignItems: 'flex-start', backgroundColor: colors['surface-container-low'], borderRadius: 12, padding: 12 }}>
          <Icon name="smart_toy" size={22} color="primary" />
          <View style={{ flex: 1 }}>
            <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Khuyến nghị từ AI Tutor</T>
            <T v="body-sm">
              {weakest ? `Kỹ năng ${weakest.label} đang thấp nhất (${weakest.accuracy}%). Hãy dành thêm thời gian luyện dạng bài này hôm nay.` : 'Hãy hoàn thành vài bài luyện tập để hệ thống đánh giá điểm mạnh/yếu của bạn.'}
            </T>
          </View>
        </Row>
      </Card>

      {/* Thử thách hôm nay */}
      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}><Icon name="emoji_events" size={22} color="tertiary" /><T v="headline-md">Thử Thách Hôm Nay</T></Row>
          <Chip small icon="timer" label={`Còn ${challenge?.hoursLeft ?? 0} giờ`} />
        </Row>
        <T v="body-sm" color="on-surface-variant">Hoàn thành để nhận thưởng bổ sung: +{challenge?.bonusXp ?? 150} XP</T>
        {challengeState.error && !challenge ? <ErrorBox message={challengeState.error} onRetry={challengeState.reload} /> : null}
        {challenge?.tasks.map((t) => (
          <Pressable key={t.key} onPress={() => navigateLink(nav, t.link)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8 }}>
            <Row gap={8} style={{ flexShrink: 1 }}>
              <Icon name={t.done ? 'check_circle' : t.current > 0 ? 'pending' : 'radio_button_unchecked'} size={22} color={t.done ? 'secondary' : 'outline'} />
              <T style={{ flexShrink: 1 }}>{t.label} ({t.target})</T>
            </Row>
            <T v="label-md" color={t.done ? 'secondary' : 'on-surface-variant'}>{t.current}/{t.target}{t.done ? ' ✓' : ''}</T>
          </Pressable>
        ))}
        {challenge?.allDone && !challenge.claimed ? <Button full label={`Nhận thưởng +${challenge.bonusXp} XP`} onPress={() => void claim()} /> : null}
        {challenge?.claimed ? <T color="secondary">Đã nhận thưởng hôm nay 🎉</T> : null}
        {claimError ? <T v="body-sm" color="error">{claimError}</T> : null}
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="label-md" color="on-surface-variant">Tiến độ ngày</T>
          <T v="label-md">{challenge ? `${challenge.completedItems} / ${challenge.totalItems} Mục` : '—'}</T>
        </Row>
        <Button full variant="tonal" iconRight="arrow_forward" label="Tiếp tục thử thách" onPress={() => navigateLink(nav, nextTask?.link ?? '/practice')} />
      </Card>

      {/* Từ hay sai */}
      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8} style={{ flexShrink: 1 }}><Icon name="history_edu" size={22} color="primary" /><T v="headline-md" style={{ flexShrink: 1 }}>Từ Cần Củng Cố - Hay Sai</T></Row>
          <T v="label-md" color="primary" onPress={() => nav.navigate('Main', { screen: 'Vocabulary' })}>Xem tất cả ({weak.length})</T>
        </Row>
        <T v="body-sm" color="on-surface-variant">Xếp hạng theo tần suất nhầm lẫn trong các phiên SRS gần đây</T>
        {weakState.error && !weakState.data ? <ErrorBox message={weakState.error} onRetry={weakState.reload} /> : null}
        {weakState.data && weak.length === 0 ? <T color="on-surface-variant">Chưa có từ nào hay sai. Hãy luyện tập để hệ thống phát hiện điểm yếu!</T> : null}
        {weak.map((w) => (
          <Row key={w.id} gap={10} style={{ justifyContent: 'space-between' }}>
            <Pressable onPress={() => nav.navigate('VocabularyDetail', { id: w.vocabulary.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <Han size={32} style={{ minWidth: 48 }}>{w.vocabulary.hanzi}</Han>
              <View style={{ flex: 1 }}>
                <Row gap={6} wrap><T v="label-md" color="primary">{w.vocabulary.pinyin}</T><Chip small label={`Sai ${w.incorrectCount} lần`} bg="error-container" fg="on-error-container" /></Row>
                <T v="body-sm" color="on-surface-variant" numberOfLines={1}>{w.vocabulary.meaning}{w.vocabulary.level ? ` • ${w.vocabulary.level}` : ''}</T>
              </View>
            </Pressable>
            <Button small variant="tonal" icon="replay" label="Ôn ngay" onPress={() => nav.navigate('Practice', { kind: 'review' })} />
          </Row>
        ))}
      </Card>

      {/* Tăng trưởng từ vựng */}
      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}><Icon name="show_chart" size={22} color="secondary" /><T v="headline-md" style={{ flexShrink: 1 }}>Tăng Trưởng Từ Vựng Tích Lũy</T></Row>
        </Row>
        <T v="body-sm" color="on-surface-variant">+{growth?.addedInRange ?? 0} từ tuần này · Biểu đồ 7 ngày gần nhất</T>
        {growthState.error && !growth ? <ErrorBox message={growthState.error} onRetry={growthState.reload} /> : null}
        {chart ? (
          <>
            <Svg width="100%" height={150} viewBox="0 0 500 160" preserveAspectRatio="none">
              {[30, 80, 130].map((y) => <Line key={y} x1={0} x2={500} y1={y} y2={y} stroke={colors['surface-container-highest']} strokeDasharray="3 3" strokeWidth={1} />)}
              <Defs>
                <LinearGradient id="vocabGrowthGrad" x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0%" stopColor={colors.secondary} stopOpacity={0.25} />
                  <Stop offset="100%" stopColor={colors.secondary} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Path d={chart.area} fill="url(#vocabGrowthGrad)" />
              <Path d={chart.line} fill="none" stroke={colors.secondary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              {chart.pts.map((p, i) => {
                const last = i === chart.pts.length - 1;
                return <Circle key={i} cx={p.x} cy={p.y} r={last ? 5 : 4} fill={last ? colors['primary-container'] : '#ffffff'} stroke={last ? '#ffffff' : colors.secondary} strokeWidth={2.5} />;
              })}
            </Svg>
            <Row style={{ justifyContent: 'space-between' }}>
              {growth?.series.map((g) => <T key={g.date} v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{DAY[new Date(g.date).getUTCDay()]} ({g.total})</T>)}
            </Row>
          </>
        ) : null}
        <Row gap={6}><Icon name="workspace_premium" size={18} color="secondary" /><T v="body-sm">Tốc độ ghi nhớ: ~{pace} từ/ngày</T></Row>
        {paceLabel ? <T v="label-md" color="secondary">{paceLabel}</T> : null}
      </Card>

      <LibraryBlock />
    </Screen>
  );
}

/** `link` của thử thách là route của website (vd `/practice/quiz`) ⇒ đổi sang màn hình tương ứng. */
function navigateLink(nav: Nav, link: string) {
  const path = link.split('?')[0].replace(/\/$/, '');
  const kind = path.replace(/^\/(practice\/)?/, '');
  if (path === '/review') return nav.navigate('Practice', { kind: 'review' });
  if (path === '/vocabulary') return nav.navigate('Main', { screen: 'Vocabulary' });
  if (path === '/sentences') return nav.navigate('Main', { screen: 'Sentences' });
  if (path === '/practice' || path === '') return nav.navigate('Main', { screen: 'PracticeHub' });
  if (path === '/vocabulary/new') return nav.navigate('VocabularyForm');
  if (kind in PRACTICE_CONFIGS) return nav.navigate('Practice', { kind: kind as PracticeKind });
  return nav.navigate('Main', { screen: 'PracticeHub' });
}
