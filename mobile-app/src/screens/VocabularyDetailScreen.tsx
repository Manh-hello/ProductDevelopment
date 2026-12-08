import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { myWordsApi, vocabularyApi } from '../api';
import { errorMessage } from '../api/client';
import PageState from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, Han, IconButton, ProgressBar, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import { speak } from '../lib/speak';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { type } from '../theme';

const STATE_LABEL = { new: 'Từ mới', learning: 'Đang học', due: 'Cần ôn', mastered: 'Mastered' } as const;
const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleString('vi-VN') : '—');

export default function VocabularyDetailScreen() {
  const { id } = useRoute<RouteProp<RootStackParamList, 'VocabularyDetail'>>().params;
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { refreshSummary } = useAuth();
  const state = useApi(async () => {
    const [vocab, progress] = await Promise.all([vocabularyApi.get(id), vocabularyApi.progress(id)]);
    return { vocab, progress };
  }, [id]);
  const [error, setError] = useState<string | null>(null);

  const add = useCallback(async () => {
    setError(null);
    try {
      await myWordsApi.add(id);
      state.reload();
      void refreshSummary();
    } catch (e) {
      setError(errorMessage(e, 'Không thêm được từ.'));
    }
  }, [id, state, refreshSummary]);

  return (
    <Screen refreshing={state.refreshing} onRefresh={state.reload}>
      <PageState state={state}>
        {({ vocab: v, progress: p }) => {
          const uv = p.userVocabulary;
          return (
            <>
              <Card style={{ gap: 8 }}>
                <Row wrap>
                  {v.level ? <Chip small label={v.level} bg="primary-fixed" fg="on-primary-fixed" /> : null}
                  {v.partOfSpeech ? <Chip small label={v.partOfSpeech} /> : null}
                  {uv ? <Chip small label={STATE_LABEL[uv.state]} bg="secondary-container" fg="on-secondary-container" /> : null}
                </Row>
                <Han size={64}>{v.hanzi}</Han>
                <Row>
                  <T v="headline-md" color="primary">{v.pinyin}</T>
                  <IconButton icon="volume_up" label="Phát âm" onPress={() => speak(v.hanzi)} />
                </Row>
                <T v="body-lg">{v.meaning}</T>
                {v.tags.length > 0 ? <Row wrap>{v.tags.map((t) => <Chip key={t} small label={`#${t}`} bg="tertiary-fixed" fg="on-tertiary-fixed" />)}</Row> : null}
                <Row wrap>
                  {!p.inMyList ? <Button label="Thêm vào danh sách học" onPress={() => void add()} /> : <Button label="Ôn tập ngay" onPress={() => nav.navigate('Practice', { kind: 'review' })} />}
                  <Button variant="tonal" label="Chỉnh sửa" onPress={() => nav.navigate('VocabularyForm', { id: v.id })} />
                  {p.inMyList ? <Button variant="tonal" label="Tạo câu với từ này" onPress={() => nav.navigate('Main', { screen: 'Sentences', params: { word: v.id } })} /> : null}
                </Row>
                {error ? <T v="body-sm" color="error">{error}</T> : null}
              </Card>
              {v.notes ? <Card style={{ gap: 4 }}><T v="headline-md">Ghi chú</T><T>{v.notes}</T></Card> : null}
              <Card style={{ gap: 10 }}>
                <T v="headline-md">Câu ví dụ</T>
                {v.examples.length === 0 ? <T color="on-surface-variant">Chưa có câu ví dụ.</T> : null}
                {v.examples.map((ex, i) => (
                  <Row key={ex.id ?? i} gap={8} style={{ alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Han size={20}>{ex.sentenceHanzi}</Han>
                      <T v="body-sm" color="primary">{ex.sentencePinyin}</T>
                      <T v="body-sm">{ex.sentenceMeaning}</T>
                    </View>
                    <IconButton icon="volume_up" label="Nghe câu" onPress={() => speak(ex.sentenceHanzi)} />
                  </Row>
                ))}
              </Card>
              {uv ? (
                <>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {[['Số lần ôn', uv.reviewCount], ['Độ chính xác', uv.accuracy !== null ? `${uv.accuracy}%` : '—'], ['Khoảng cách ôn', uv.intervalDays !== null ? `${uv.intervalDays} ngày` : '—'], ['Mức thuần thục', `${uv.masteryLevel}/5`]].map(([l, val]) => (
                      <Card key={String(l)} padding={12} style={{ flexGrow: 1, flexBasis: '46%' }}>
                        <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{String(l)}</T>
                        <T v="headline-md">{String(val)}</T>
                      </Card>
                    ))}
                  </View>
                  <Card style={{ gap: 8 }}>
                    <T v="headline-md">Hồ sơ trí nhớ (SRS)</T>
                    <ProgressBar pct={uv.retention} color="secondary" />
                    <T v="body-sm" color="on-surface-variant">Ôn gần nhất: {fmtDate(uv.lastReviewedAt)} • Ôn tiếp theo: {fmtDate(uv.nextReviewAt)}</T>
                    {p.history.length > 0 ? <Row wrap>{p.history.map((h) => <Chip key={h.id} small label={`q${h.quality} → ${h.newInterval}d`} />)}</Row> : null}
                  </Card>
                  <Card style={{ gap: 8 }}>
                    <T v="headline-md">Mức độ 6 chiều</T>
                    {p.skills.map((s) => (
                      <View key={s.key} style={{ gap: 3 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <T v="label-md" style={{ fontFamily: type['label-md'].fontFamily }}>{s.label}</T>
                          <T v="label-md" color="primary">{s.accuracy === null ? '—' : `${s.accuracy}%`}</T>
                        </Row>
                        <ProgressBar pct={s.accuracy ?? 0} height={6} />
                      </View>
                    ))}
                  </Card>
                  {uv.note || uv.mnemonic ? (
                    <Card style={{ gap: 4 }}>
                      <T v="headline-md">Ghi chú riêng của bạn</T>
                      {uv.mnemonic ? <T><T style={{ fontFamily: type['title-sm'].fontFamily }}>Mẹo nhớ: </T>{uv.mnemonic}</T> : null}
                      {uv.note ? <T>{uv.note}</T> : null}
                    </Card>
                  ) : null}
                  {p.sentences.length > 0 ? (
                    <Card style={{ gap: 4 }}>
                      <T v="headline-md">Câu bạn đã đặt</T>
                      {p.sentences.map((s) => <T key={s.id}>{s.sentence}</T>)}
                    </Card>
                  ) : null}
                </>
              ) : null}
            </>
          );
        }}
      </PageState>
    </Screen>
  );
}
