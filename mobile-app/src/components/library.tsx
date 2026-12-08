/** Các khối thư viện từ vựng dùng ở Dashboard và màn hình Thư viện (website: components/library/*). */
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { catalogApi, myWordsApi } from '../api';
import { ApiError, errorMessage } from '../api/client';
import type { CatalogOverview, CatalogScope, CatalogWord } from '../api/types';
import { BAND_LABELS, TAB_LABELS, type SetTab } from '../lib/catalog';
import { useAuth } from '../lib/auth';
import { speak } from '../lib/speak';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, shadow, type } from '../theme';
import Icon from './Icon';
import { ErrorBox, Loading } from './PageState';
import { Button, Chip, Han, IconButton, PillTabs, ProgressBar, Row, T } from './ui';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function Progress({ learned, total }: { learned: number | null; total: number }) {
  if (learned === null || total === 0) return null;
  return (
    <View style={{ gap: 4, marginTop: 4 }}>
      <ProgressBar pct={Math.round((learned / total) * 100)} color="secondary" height={6} />
      <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', fontFamily: type['body-sm'].fontFamily }}>{learned}/{total} đã thêm</T>
    </View>
  );
}

/** Tab chọn cách duyệt (cấp độ HSK / chủ đề / trình độ) + lưới thẻ bộ từ. */
export function SetPicker({ overview, tab, onTab, scope, onSelect }: {
  overview: CatalogOverview; tab: SetTab; onTab: (t: SetTab) => void; scope: CatalogScope; onSelect: (s: CatalogScope) => void;
}) {
  const card = (on: boolean, disabled?: boolean) => [
    { flexGrow: 1, flexBasis: '46%' as const, borderRadius: radius['2xl'], padding: 12, gap: 2, opacity: disabled ? 0.5 : 1 },
    on ? { backgroundColor: colors['primary-fixed'], borderWidth: 2, borderColor: colors.primary } : [{ backgroundColor: colors['surface-container-lowest'], borderWidth: 2, borderColor: 'transparent' }, shadow.card],
  ];
  return (
    <View style={{ gap: 12 }}>
      <PillTabs<SetTab> value={tab} onChange={onTab} items={(Object.keys(TAB_LABELS) as SetTab[]).map((k) => ({ key: k, label: TAB_LABELS[k] }))} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tab === 'level' && overview.levels.map((l) => (
          <Pressable key={l.level} disabled={l.total === 0} onPress={() => onSelect({ level: l.level })} style={card(scope.level === l.level, l.total === 0)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="title-sm">{l.level}</T>
              {l.band ? <Chip small label={BAND_LABELS[l.band]} /> : null}
            </Row>
            <T v="body-sm" color="on-surface-variant">{l.total === 0 ? 'Sắp có — bạn có thể tự thêm từ' : `${l.total} từ`}</T>
            <Progress learned={l.learned} total={l.total} />
          </Pressable>
        ))}
        {tab === 'topic' && overview.topics.map((t) => (
          <Pressable key={t.name} onPress={() => onSelect({ topic: t.name })} style={card(scope.topic === t.name)}>
            <Row><Icon name={t.icon} size={20} color="primary" /><T v="title-sm" numberOfLines={1} style={{ flexShrink: 1 }}>{t.name}</T></Row>
            <T v="body-sm" color="on-surface-variant">{t.total} từ</T>
            <Progress learned={t.learned} total={t.total} />
          </Pressable>
        ))}
        {tab === 'band' && overview.bands.map((b) => (
          <Pressable key={b.key} disabled={b.total === 0} onPress={() => onSelect({ band: b.key })} style={card(scope.band === b.key, b.total === 0)}>
            <T v="title-sm">{b.label}</T>
            <T v="label-md" color="primary">{b.levels.join(' – ')}</T>
            <T v="body-sm" color="on-surface-variant">{b.description}</T>
            <T v="body-sm" color="on-surface-variant">{b.total === 0 ? 'Sắp có' : `${b.total} từ`}</T>
            <Progress learned={b.learned} total={b.total} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Nút hành động cho một bộ từ: Học bộ này · Luyện tập · (Thêm cả bộ). */
export function SetActions({ scope, showAddAll, onChanged }: { scope: CatalogScope; showAddAll?: boolean; onChanged?: () => void }) {
  const nav = useNavigation<Nav>();
  const { refreshSummary } = useAuth();
  const [busy, setBusy] = useState<'learn' | 'practice' | 'all' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  /** "Học bộ này" / "Luyện tập": thêm 20 từ chưa có của bộ vào danh sách học rồi mở phiên theo bộ. */
  const start = async (mode: 'learn' | 'practice') => {
    setBusy(mode);
    setError(null);
    try {
      await catalogApi.enroll({ ...scope, limit: 20 });
      void refreshSummary();
      nav.navigate('Practice', { kind: mode === 'learn' ? 'learn' : 'set', scope });
    } catch (e) {
      setError(errorMessage(e, 'Không bắt đầu được bộ từ này.'));
    } finally {
      setBusy(null);
    }
  };
  const addAll = async () => {
    setBusy('all');
    setError(null);
    try {
      const r = await catalogApi.enroll({ ...scope, limit: 300 });
      void refreshSummary();
      setNote(r.added > 0 ? `Đã thêm ${r.added} từ vào danh sách học của bạn.` : 'Bạn đã có tất cả từ của bộ này trong danh sách học.');
      onChanged?.();
    } catch (e) {
      setError(errorMessage(e, 'Không thêm được bộ từ.'));
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <Row wrap>
        <Button icon="school" label={busy === 'learn' ? 'Đang chuẩn bị...' : 'Học bộ này'} disabled={busy !== null} onPress={() => void start('learn')} />
        <Button variant="tonal" icon="model_training" label={busy === 'practice' ? 'Đang chuẩn bị...' : 'Luyện tập'} disabled={busy !== null} onPress={() => void start('practice')} />
        {showAddAll ? <Button variant="tonal" icon="playlist_add" label={busy === 'all' ? 'Đang thêm...' : 'Thêm cả bộ vào danh sách'} disabled={busy !== null} onPress={() => void addAll()} /> : null}
      </Row>
      <T v="body-sm" color="on-surface-variant">"Học bộ này" thêm 20 từ mới tiếp theo của bộ vào danh sách học của bạn rồi mở thẻ ghi nhớ.</T>
      {note ? <T v="body-sm" color="secondary" accessibilityRole="alert">{note}</T> : null}
      {error ? <T v="body-sm" color="error" accessibilityRole="alert">{error}</T> : null}
    </View>
  );
}

/** Một dòng từ vựng: Hán tự · Pinyin · nghĩa · từ loại · nghe · (nút hành động). Chạm vào để xem chi tiết. */
export function WordRow({ word, action, onAdded }: { word: CatalogWord; action?: ReactNode; onAdded?: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors['surface-container-lowest'], borderRadius: radius.xl, padding: 12 }, shadow.card]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Xem chi tiết ${word.hanzi}`} onPress={() => setOpen(true)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Han size={30} style={{ minWidth: 48 }}>{word.hanzi}</Han>
        <View style={{ flex: 1 }}>
          <T v="label-md" color="primary" style={{ fontFamily: type['label-md'].fontFamily }}>{word.pinyin}</T>
          <T v="body-sm" color="on-surface" numberOfLines={2}>{word.meaning}</T>
          {word.partOfSpeech ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{word.partOfSpeech}</T> : null}
        </View>
      </Pressable>
      <IconButton icon="volume_up" label={`Nghe ${word.hanzi}`} onPress={() => speak(word.hanzi)} />
      {action}
      {open ? <WordDetailModal wordId={word.id} onClose={() => setOpen(false)} onAdded={onAdded} /> : null}
    </View>
  );
}

/** Chi tiết một từ trong kho chung (hộp thoại toàn màn hình). */
export function WordDetailModal({ wordId, onClose, onAdded }: { wordId: string; onClose: () => void; onAdded?: (id: string) => void }) {
  const nav = useNavigation<Nav>();
  const { refreshSummary } = useAuth();
  const state = useApi(() => catalogApi.word(wordId), [wordId]);
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const w = state.data;
  const inList = added || w?.inMyList === true;

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      await myWordsApi.add(wordId);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) {
        setError(errorMessage(e, 'Không thêm được từ.'));
        setBusy(false);
        return;
      }
    }
    setAdded(true);
    setBusy(false);
    onAdded?.(wordId);
    void refreshSummary();
  };

  const section = (title: string, body: ReactNode) => (
    <View style={{ gap: 4 }}>
      <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{title}</T>
      {body}
    </View>
  );

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <Row style={{ justifyContent: 'space-between', padding: 12 }}>
          <T v="title-sm">Chi tiết từ vựng</T>
          <IconButton icon="close" label="Đóng" onPress={onClose} />
        </Row>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
          {state.loading && !w ? <Loading /> : null}
          {state.error && !w ? <ErrorBox message={state.error} onRetry={state.reload} /> : null}
          {w ? (
            <>
              <Row gap={12} wrap>
                <Han size={56}>{w.hanzi}</Han>
                <View style={{ flexShrink: 1 }}>
                  <Row>
                    <T v="headline-md" color="primary">{w.pinyin}</T>
                    <IconButton icon="volume_up" label={`Nghe ${w.hanzi}`} onPress={() => speak(w.hanzi)} />
                  </Row>
                  {w.hanViet || w.traditional ? (
                    <T v="body-sm" color="on-surface-variant">
                      {w.hanViet ? `Hán Việt: ${w.hanViet}` : ''}{w.hanViet && w.traditional ? ' · ' : ''}{w.traditional ? `Phồn thể: ${w.traditional}` : ''}
                    </T>
                  ) : null}
                </View>
              </Row>
              <T v="body-lg">{w.meaning}</T>
              <Row wrap>
                {w.partOfSpeech ? <Chip label={w.partOfSpeech} /> : null}
                {w.measureWord ? <Chip label={`Lượng từ: ${w.measureWord}`} /> : null}
                {w.level ? <Chip label={w.level} bg="primary-fixed" fg="on-primary-fixed" /> : null}
                {w.tags.map((t) => <Chip key={t} label={t} bg="tertiary-fixed" fg="on-tertiary-fixed" />)}
              </Row>
              {w.usage ? section('Cách dùng', <T>{w.usage}</T>) : null}
              {w.collocations && w.collocations.length > 0
                ? section('Kết hợp từ thường gặp', (
                  <View style={{ gap: 4 }}>
                    {w.collocations.map((c, i) => (
                      <T key={i}><Han size={18}>{c.phrase}</Han>{c.pinyin ? `  ${c.pinyin}` : ''}{c.meaning ? ` — ${c.meaning}` : ''}</T>
                    ))}
                  </View>
                ))
                : null}
              {([['Đồng nghĩa / gần nghĩa', w.synonyms], ['Trái nghĩa', w.antonyms]] as const).map(([label, list]) =>
                list && list.length > 0
                  ? <View key={label}>{section(label, <T>{list.map((r) => `${r.word}${r.pinyin ? ` ${r.pinyin}` : ''}${r.note ? ` · ${r.note}` : ''}`).join('   ')}</T>)}</View>
                  : null
              )}
              {w.notes ? section('Cách dùng / ghi chú', <T>{w.notes}</T>) : null}
              {section('Câu ví dụ', (
                <View style={{ gap: 8 }}>
                  {w.examples.length === 0 ? <T color="on-surface-variant">Từ này chưa có câu ví dụ.</T> : null}
                  {w.examples.map((e, i) => (
                    <View key={e.id ?? i} style={{ flexDirection: 'row', gap: 8, backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, padding: 12 }}>
                      <View style={{ flex: 1 }}>
                        <Han size={20}>{e.sentenceHanzi}</Han>
                        {e.sentencePinyin ? <T v="body-sm" color="primary">{e.sentencePinyin}</T> : null}
                        <T v="body-sm">{e.sentenceMeaning}</T>
                        {e.explanation ? <T v="body-sm" color="on-surface-variant">{e.explanation}</T> : null}
                      </View>
                      <IconButton icon="volume_up" label="Nghe câu" onPress={() => speak(e.sentenceHanzi)} />
                    </View>
                  ))}
                </View>
              ))}
              {error ? <T v="body-sm" color="error">{error}</T> : null}
              {inList ? (
                <Button variant="tonal" full label="Đã có trong danh sách · Xem tiến độ" onPress={() => { onClose(); nav.navigate('VocabularyDetail', { id: w.id }); }} />
              ) : (
                <Button full loading={busy} label={busy ? 'Đang thêm...' : 'Thêm vào danh sách học'} onPress={() => void add()} />
              )}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
