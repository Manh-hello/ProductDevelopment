import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { statsApi } from '../api';
import PageState from '../components/PageState';
import Screen from '../components/Screen';
import { Card, Eyebrow, PillTabs, ProgressBar, Row, T } from '../components/ui';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors, type ColorName } from '../theme';

const RANGES = [
  { key: '7d', label: '7 ngày' }, { key: '30d', label: '30 ngày' }, { key: 'quarter', label: 'Quý này (90 ngày)' }, { key: 'all', label: 'Tất cả' },
];

function delta(cur: number | null, prev: number | null, unit = '') {
  if (cur === null || prev === null) return null;
  const d = Math.round((cur - prev) * 10) / 10;
  return { text: `${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}${unit} so với kỳ trước`, good: d >= 0 };
}

function Kpi({ label, value, sub, extra }: { label: string; value: string | number; sub?: { text: string; good: boolean } | null; extra?: string }) {
  return (
    <Card padding={14} style={{ flexGrow: 1, flexBasis: '46%', gap: 2 }}>
      <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{label}</T>
      <T v="headline-lg">{String(value)}</T>
      {sub ? <T v="label-sm" color={sub.good ? 'secondary' : 'error'} style={{ textTransform: 'none' }}>{sub.text}</T> : null}
      {extra ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{extra}</T> : null}
    </Card>
  );
}

export default function StatisticsScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [range, setRange] = useState('7d');
  const state = useApi(() => statsApi.overview(range), [range]);
  return (
    <Screen refreshing={state.refreshing} onRefresh={state.reload}>
      <View><Eyebrow>Phân tích tiến trình</Eyebrow><T v="headline-lg">Thống Kê Học Tập</T></View>
      <PillTabs items={RANGES} value={range} onChange={setRange} />
      <PageState state={state}>
        {(d) => {
          const maxReviewed = Math.max(...d.series.map((s) => s.wordsReviewed), 1);
          const show = range !== 'all';
          return (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <Kpi label="Từ mới đã học" value={d.totals.newWords} sub={show ? delta(d.totals.newWords, d.previous.newWords) : null} />
                <Kpi label="Độ chính xác" value={d.totals.accuracy !== null ? `${d.totals.accuracy}%` : '—'} sub={show ? delta(d.totals.accuracy, d.previous.accuracy, '%') : null} />
                <Kpi label="Thời gian học" value={`${d.totals.studyMinutes} phút`} sub={show ? delta(d.totals.studyMinutes, d.previous.studyMinutes, ' phút') : null} extra={d.totals.activeDays ? `TB ${d.totals.avgMinutesPerActiveDay} phút/ngày học` : undefined} />
                <Kpi label="Chuỗi ngày học" value={`${d.user.currentStreak} ngày`} extra={`Kỷ lục ${d.user.longestStreak} ngày • ${d.user.totalXp.toLocaleString('vi-VN')} XP`} />
              </View>
              <Card style={{ gap: 8 }}>
                <T v="headline-md">Từ đã ôn mỗi ngày</T>
                <Row gap={d.series.length > 14 ? 1 : 4} style={{ alignItems: 'flex-end', height: 140 }}>
                  {d.series.map((s) => (
                    <View key={s.date} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
                      {d.series.length <= 14 ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{s.wordsReviewed}</T> : null}
                      <View style={{ width: '100%', height: `${Math.max((s.wordsReviewed / maxReviewed) * 80, s.wordsReviewed ? 4 : 1)}%`, backgroundColor: colors.primary, borderRadius: 3, opacity: s.wordsReviewed ? 1 : 0.2 }} />
                      {d.series.length <= 14 ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', fontSize: 9 }}>{s.date.slice(8)}/{s.date.slice(5, 7)}</T> : null}
                    </View>
                  ))}
                </Row>
              </Card>
              <Card style={{ gap: 8 }}>
                <T v="headline-md">Điểm kỹ năng</T>
                {d.skills.map((s) => (
                  <View key={s.key} style={{ gap: 3 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T v="label-md">{s.label}</T>
                      <T v="label-md" color="primary">{s.accuracy === null ? '—' : `${s.accuracy}%`} <T v="label-sm" color="on-surface-variant">({s.attempts})</T></T>
                    </Row>
                    <ProgressBar pct={s.accuracy ?? 0} height={6} />
                  </View>
                ))}
              </Card>
              <Card style={{ gap: 8 }}>
                <T v="headline-md">Kho từ vựng ({d.vocabulary.total} từ)</T>
                {([['Mới', d.vocabulary.new, 'secondary-fixed-dim'], ['Đang học', d.vocabulary.learning, 'tertiary'], ['Mastered', d.vocabulary.mastered, 'secondary']] as [string, number, ColorName][]).map(([l, n, c]) => (
                  <View key={l} style={{ gap: 3 }}>
                    <Row style={{ justifyContent: 'space-between' }}><T v="label-md">{l}</T><T v="label-md">{n}</T></Row>
                    <ProgressBar pct={(n / Math.max(d.vocabulary.total, 1)) * 100} color={c} height={6} />
                  </View>
                ))}
                <T v="body-sm">Đang đến hạn ôn: {d.vocabulary.due} từ • Tỷ lệ ghi nhớ: {d.retention ?? '—'}{d.retention !== null ? '%' : ''}</T>
              </Card>
              <Card style={{ gap: 8 }}>
                <T v="headline-md">Từ hay sai nhất</T>
                {d.topErrors.length === 0 ? <T color="on-surface-variant">Chưa có dữ liệu lỗi sai.</T> : null}
                {d.topErrors.map((e) => (
                  <Pressable key={e.vocabularyId} onPress={() => nav.navigate('VocabularyDetail', { id: e.vocabularyId })} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <T v="headline-xl" style={{ minWidth: 56 }}>{e.hanzi}</T>
                    <View style={{ flex: 1 }}>
                      <T v="label-md" color="primary">{e.pinyin}</T>
                      <T v="body-sm" numberOfLines={1}>{e.meaning}</T>
                      <T v="label-sm" color="error" style={{ textTransform: 'none' }}>Sai {e.incorrectCount} lần • đúng {e.accuracy}%</T>
                    </View>
                  </Pressable>
                ))}
              </Card>
            </>
          );
        }}
      </PageState>
    </Screen>
  );
}
