import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { dashboardApi, practiceApi } from '../api';
import PageState from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, IconButton, Han, Row, T } from '../components/ui';
import { PRACTICE_CONFIGS } from '../lib/practiceConfigs';
import { speak } from '../lib/speak';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors } from '../theme';

const fmtDuration = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function SessionResultScreen() {
  const { sessionId, variant, navFrom } = useRoute<RouteProp<RootStackParamList, 'SessionResult'>>().params;
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const state = useApi(() => practiceApi.summary(sessionId), [sessionId]);
  const forecast = useApi(() => (variant === 'review' ? dashboardApi.forecast() : Promise.resolve(null)), [variant]);
  const toDashboard = () => nav.popTo('Main', { screen: 'Dashboard' });

  return (
    <Screen>
      <PageState state={state}>
        {(d) => {
          const accuracy = d.stats.accuracy ?? 0;
          const great = accuracy >= 80;
          return (
            <>
              <Card padding={20} style={{ alignItems: 'center', gap: 8 }}>
                <T v="headline-xl" color="primary" style={{ fontSize: 56, lineHeight: 64 }}>{great ? '成' : '继'}</T>
                <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{variant === 'review' ? 'Ôn tập SRS' : 'Luyện tập'} • Phiên #{d.session.sessionNumber}</T>
                <T v="headline-lg" style={{ textAlign: 'center' }}>{d.stats.answered === 0 ? 'Phiên chưa có câu trả lời nào' : great ? 'Hoàn thành xuất sắc phiên luyện tập!' : 'Đã hoàn thành phiên — cố gắng hơn ở lần sau!'}</T>
                <T color="on-surface-variant" style={{ textAlign: 'center' }}>Kết quả đã được thuật toán SM-2 ghi nhận và cập nhật lịch ôn cho từng từ.</T>
                <Row wrap style={{ justifyContent: 'center' }}>
                  <Chip icon="timer" label={`${fmtDuration(d.stats.durationSeconds)} tổng thời gian`} />
                  <Chip icon="local_fire_department" label={`${d.user.currentStreak} ngày streak`} bg="tertiary-fixed" fg="on-tertiary-fixed" />
                  <Chip icon="bolt" label={`+${d.session.xpEarned} XP`} bg="secondary-container" fg="on-secondary-container" />
                </Row>
              </Card>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {[
                  { l: 'Độ chính xác', v: d.stats.accuracy !== null ? `${d.stats.accuracy}%` : '—', s: `${d.stats.correct} / ${d.stats.answered} câu đúng`, c: 'on-surface' as const },
                  { l: 'Câu đúng', v: `${d.stats.correct}`, s: 'Được cộng vào trí nhớ ổn định', c: 'secondary' as const },
                  { l: 'Câu sai', v: `${d.stats.incorrect}`, s: 'Đã lưu vào danh sách từ yếu', c: 'error' as const },
                  { l: 'Tốc độ trung bình', v: d.stats.avgResponseMs ? `${(d.stats.avgResponseMs / 1000).toFixed(1)}s` : '—', s: 'mỗi câu', c: 'on-surface' as const },
                ].map((x) => (
                  <Card key={x.l} padding={12} style={{ flexGrow: 1, flexBasis: '46%' }}>
                    <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{x.l}</T>
                    <T v="headline-lg" color={x.c}>{x.v}</T>
                    <T v="body-sm" color="on-surface-variant">{x.s}</T>
                  </Card>
                ))}
              </View>
              {d.wrongWords.length > 0 ? (
                <Card style={{ gap: 8 }}>
                  <T v="headline-md">Từ cần ôn tập ngay ({d.wrongWords.length} từ)</T>
                  {d.wrongWords.map((w) => (
                    <Row key={w.vocabularyId} gap={10} style={{ justifyContent: 'space-between' }}>
                      <Row gap={10} style={{ flex: 1 }}>
                        <Han size={30} style={{ minWidth: 44 }}>{w.hanzi}</Han>
                        <View style={{ flex: 1 }}>
                          <T v="label-md" color="primary">{w.pinyin}</T>
                          <T v="body-sm" numberOfLines={1}>{w.meaning}</T>
                          <T v="label-sm" color="error" style={{ textTransform: 'none' }}>Sai {w.incorrectCount} lần</T>
                        </View>
                      </Row>
                      <IconButton icon="volume_up" label="Nghe" onPress={() => speak(w.hanzi)} />
                      <T v="label-md" color="primary" onPress={() => nav.navigate('VocabularyDetail', { id: w.vocabularyId })}>Chi tiết →</T>
                    </Row>
                  ))}
                </Card>
              ) : null}
              {d.promoted.length > 0 ? (
                <Card style={{ gap: 8 }}>
                  <T v="headline-md">{d.promoted.length} từ đạt mức Mastered</T>
                  <Row wrap>{d.promoted.map((p) => <Chip key={p.vocabularyId} label={`${p.hanzi} ${p.pinyin}`} bg="secondary-container" fg="on-secondary-container" />)}</Row>
                </Card>
              ) : null}
              <Card style={{ gap: 8 }}>
                <Row style={{ justifyContent: 'space-between' }}><T v="headline-md">Phân phối toàn kho từ</T><T v="label-md">{d.distribution.total} từ</T></Row>
                <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors['surface-container'] }}>
                  {(['new', 'learning', 'mastered'] as const).map((k) => (
                    <View key={k} style={{ width: `${(d.distribution[k] / Math.max(d.distribution.total, 1)) * 100}%`, backgroundColor: k === 'new' ? colors['secondary-fixed-dim'] : k === 'learning' ? colors.tertiary : colors.secondary }} />
                  ))}
                </View>
                <T v="body-sm" color="on-surface-variant">Mới: {d.distribution.new} · Đang học: {d.distribution.learning} · Mastered: {d.distribution.mastered}</T>
              </Card>
              {variant === 'review' && forecast.data ? (
                <Card style={{ gap: 8 }}>
                  <T v="headline-md">Dự báo ôn tập 7 ngày tới</T>
                  <T v="body-sm" color="on-surface-variant">{forecast.data.nextReviewAt ? `Từ kế tiếp đến hạn lúc ${new Date(forecast.data.nextReviewAt).toLocaleString('vi-VN')}.` : 'Hiện chưa có từ nào được lên lịch.'}</T>
                  <Row gap={6} style={{ alignItems: 'flex-end', height: 90 }}>
                    {forecast.data.days.map((day, i) => {
                      const max = Math.max(...forecast.data!.days.map((x) => x.count), 1);
                      return (
                        <View key={day.date} style={{ flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: 2 }}>
                          <T v="label-sm" color="on-surface-variant">{day.count}</T>
                          <View style={{ width: '100%', height: `${Math.max((day.count / max) * 60, 4)}%`, backgroundColor: colors.primary, borderRadius: 4 }} />
                          <T v="label-sm" color="on-surface-variant">{i === 0 ? 'Nay' : WEEKDAY[new Date(day.date).getUTCDay()]}</T>
                        </View>
                      );
                    })}
                  </Row>
                  <T v="body-sm" color="on-surface-variant">Tập sự ({forecast.data.buckets.apprentice}) · Thuần thục ({forecast.data.buckets.proficient}) · Cao thủ ({forecast.data.buckets.expert}) · Khắc cốt ({forecast.data.buckets.mastered})</T>
                </Card>
              ) : null}
              <Button full label={variant === 'review' ? 'Ôn tiếp thẻ đến hạn' : 'Luyện tiếp phiên mới'} onPress={() => nav.replace('Practice', { kind: variant === 'review' ? 'review' : (navFrom && navFrom in PRACTICE_CONFIGS ? navFrom : 'multi') })} />
              <Button full variant="tonal" label="Về Dashboard" onPress={toDashboard} />
              <Button full variant="tonal" icon="add_circle" label="Thêm từ mới" onPress={() => nav.navigate('VocabularyForm')} />
            </>
          );
        }}
      </PageState>
    </Screen>
  );
}
