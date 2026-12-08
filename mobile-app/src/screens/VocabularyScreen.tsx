import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { myWordsApi } from '../api';
import { errorMessage } from '../api/client';
import type { UserVocabulary, UserVocabularyList } from '../api/types';
import { EmptyState, ErrorBox, Loading } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, Field, Han, IconButton, PillTabs, ProgressBar, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import { speak } from '../lib/speak';
import type { RootStackParamList } from '../navigation/types';
import { type, type ColorName } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const FILTERS = ['all', 'new', 'learning', 'due', 'mastered', 'weak'] as const;
const PAGE_SIZE = 20;

function badgeFor(w: UserVocabulary): { bg: ColorName; fg: ColorName; icon: string; label: string } {
  if (w.state === 'mastered') return { bg: 'secondary-container', fg: 'on-secondary-container', icon: 'verified', label: 'Mastered' };
  if (w.isWeak) return { bg: 'error-container', fg: 'on-error-container', icon: 'error', label: w.state === 'due' ? 'Cần ôn gấp' : 'Hay sai' };
  if (w.state === 'due') return { bg: 'primary-fixed', fg: 'on-primary-fixed', icon: 'schedule', label: 'Cần ôn' };
  if (w.state === 'new') return { bg: 'surface-container-high', fg: 'on-surface', icon: 'fiber_new', label: 'Từ mới' };
  return { bg: 'tertiary-fixed', fg: 'on-tertiary-fixed', icon: 'trending_up', label: 'Đang học' };
}

export default function VocabularyScreen() {
  const nav = useNavigation<Nav>();
  const { refreshSummary } = useAuth();
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [items, setItems] = useState<UserVocabulary[]>([]);
  const [counts, setCounts] = useState<UserVocabularyList['counts']>({ all: 0, new: 0, learning: 0, due: 0, mastered: 0, weak: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (pageNo: number, append: boolean) => {
    const id = ++seq.current; // bỏ qua phản hồi của yêu cầu cũ khi đổi tab/từ khoá nhanh
    setLoading(true);
    setError(null);
    try {
      const r = await myWordsApi.list({ filter: FILTERS[tab], search: debounced || undefined, page: pageNo, limit: PAGE_SIZE });
      if (id !== seq.current) return;
      setItems((cur) => (append ? [...cur, ...r.items] : r.items));
      setCounts(r.counts);
      setPage(r.pagination.page);
      setTotalPages(r.pagination.totalPages);
      setTotal(r.pagination.total);
    } catch (e) {
      if (id === seq.current) setError(errorMessage(e, 'Không tải được danh sách.'));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [tab, debounced]);

  useEffect(() => { void load(1, false); }, [load, tick]);

  const remove = (w: UserVocabulary) =>
    Alert.alert('Xóa khỏi danh sách học', `Xóa "${w.vocabulary.hanzi}" khỏi danh sách học? Tiến độ SRS của từ này sẽ mất.`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa', style: 'destructive',
        onPress: async () => {
          try {
            await myWordsApi.remove(w.vocabularyId);
            setTick((t) => t + 1);
            void refreshSummary();
          } catch (e) {
            Alert.alert('Không xóa được', errorMessage(e));
          }
        },
      },
    ]);

  const exportCsv = async () => {
    const csv = ['hanzi,pinyin,meaning,state,accuracy']
      .concat(items.map((w) => [w.vocabulary.hanzi, w.vocabulary.pinyin, w.vocabulary.meaning, w.state, w.accuracy ?? ''].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')))
      .join('\n');
    try {
      await Share.share({ message: csv, title: 'hanzi-vocabulary.csv' });
    } catch (e) {
      Alert.alert('Không xuất được', errorMessage(e));
    }
  };

  const tabs = [
    { key: 0, label: 'Tất cả', badge: counts.all }, { key: 1, label: 'Từ mới', badge: counts.new }, { key: 2, label: 'Đang học', badge: counts.learning },
    { key: 3, label: 'Cần ôn SRS', badge: counts.due, icon: 'schedule' }, { key: 4, label: 'Đã nhớ', badge: counts.mastered }, { key: 5, label: 'Hay sai', badge: counts.weak, icon: 'warning' },
  ];

  return (
    <Screen header refreshing={loading && items.length > 0} onRefresh={() => setTick((t) => t + 1)}>
      <View style={{ gap: 4 }}>
        <T v="label-sm" color="primary" style={{ textTransform: 'uppercase' }}>Quản lý Tri thức • Quy trình SRS SuperMemo-2</T>
        <Row gap={8}><T v="headline-lg">Kho Từ Vựng Cá Nhân</T><Chip small label={`${counts.all} từ`} bg="primary-fixed" fg="on-primary-fixed" /></Row>
        <T color="on-surface-variant">Ngân hàng Hán tự cá nhân hóa theo tiến trình lặp lại ngắt quãng.</T>
      </View>
      <Row wrap>
        <Button small variant="tonal" icon="download" label="Xuất dữ liệu" onPress={() => void exportCsv()} disabled={items.length === 0} />
        <Button small variant="tonal" icon="bolt" label="Ôn tập" onPress={() => nav.navigate('Practice', { kind: 'review' })} />
        <Button small icon="auto_awesome" label="Thêm từ vựng mới AI" onPress={() => nav.navigate('VocabularyForm')} />
      </Row>
      <Field placeholder="Tìm theo chữ Hán, Pinyin hoặc nghĩa (老师, laoshi, giáo viên)..." value={search} onChangeText={setSearch} autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
      <PillTabs items={tabs} value={tab} onChange={setTab} />
      <T v="body-sm" color="on-surface-variant">Hiển thị {items.length} trên {total} mục</T>

      {error && items.length === 0 ? <ErrorBox message={error} onRetry={() => setTick((t) => t + 1)} /> : null}
      {loading && items.length === 0 ? <Loading /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState icon="menu_book" title={debounced ? 'Không có từ nào khớp' : 'Chưa có từ nào trong mục này'} hint={debounced ? undefined : 'Thêm từ mới hoặc thêm cả bộ từ trong Thư viện.'} action={<Button label="Thêm từ vựng" icon="add_circle" onPress={() => nav.navigate('VocabularyForm')} />} />
      ) : null}

      <View style={{ gap: 10 }}>
        {items.map((w) => {
          const b = badgeFor(w);
          const ex = w.vocabulary.examples[0];
          return (
            <Card key={w.id} padding={14} style={{ gap: 8 }}>
              <Pressable onPress={() => nav.navigate('VocabularyDetail', { id: w.vocabularyId })} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View style={{ alignItems: 'center', minWidth: 64 }}>
                  <Han size={34}>{w.vocabulary.hanzi}</Han>
                  <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{w.vocabulary.level ?? '—'}</T>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Row gap={6}><T v="label-md" color="primary" style={{ fontFamily: type['label-md'].fontFamily }}>{w.vocabulary.pinyin}</T></Row>
                  <T v="body-md" numberOfLines={2}>{w.vocabulary.meaning}</T>
                  {w.vocabulary.partOfSpeech ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>{w.vocabulary.partOfSpeech}</T> : null}
                  {ex ? <T v="body-sm" color="on-surface-variant" numberOfLines={2}>{ex.sentenceHanzi} — {ex.sentenceMeaning}</T> : null}
                </View>
              </Pressable>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ gap: 2, flexShrink: 1 }}>
                  <Chip small icon={b.icon} label={b.label} bg={b.bg} fg={b.fg} />
                  <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{w.reviewCount === 0 ? 'Chưa ôn lần nào' : `Khoảng cách: ${w.intervalDays ?? 0} ngày`}</T>
                </View>
                <View style={{ width: 96, gap: 2 }}>
                  <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Độ chuẩn xác {w.accuracy ?? 0}%</T>
                  <ProgressBar pct={w.accuracy ?? 0} color="secondary" height={6} />
                  <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>{w.correctCount}/{w.correctCount + w.incorrectCount} đúng</T>
                </View>
                <Row gap={6}>
                  <IconButton icon="volume_up" label="Nghe phát âm" onPress={() => speak(w.vocabulary.hanzi)} />
                  <IconButton icon="delete" label="Xóa khỏi danh sách học" fg="error" onPress={() => remove(w)} />
                </Row>
              </Row>
            </Card>
          );
        })}
      </View>
      {page < totalPages ? <Button full variant="tonal" loading={loading} label={`Tải thêm (trang ${page}/${totalPages})`} onPress={() => void load(page + 1, true)} /> : null}
      <Card tone="surface-container" style={{ gap: 6 }}>
        <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Phân bố Trí nhớ Dài hạn</T>
        <ProgressBar pct={counts.all ? Math.round((counts.mastered / counts.all) * 100) : 0} color="secondary" track="surface-container-highest" />
        <T v="body-sm" color="on-surface-variant">Đã lưu sâu ({counts.mastered}) · Củng cố ({counts.learning}) · Cần ôn ({counts.due})</T>
        <T v="body-sm">Hiện có {counts.due} từ đang chờ ôn hôm nay.</T>
      </Card>
    </Screen>
  );
}
