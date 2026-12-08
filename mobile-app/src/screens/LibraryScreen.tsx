import { useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { catalogApi, myWordsApi } from '../api';
import { ApiError, errorMessage } from '../api/client';
import type { CatalogScope, CatalogWord } from '../api/types';
import { SetActions, SetPicker, WordRow } from '../components/library';
import { EmptyState, ErrorBox, Loading } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Eyebrow, Field, T } from '../components/ui';
import { defaultScope, scopeKey, scopeLabel, tabOfScope, type SetTab } from '../lib/catalog';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';

const PAGE_SIZE = 30;

/** Thư viện từ vựng đầy đủ (theo cấp độ HSK / chủ đề / trình độ). */
export default function LibraryScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Library'>>();
  const initial = route.params?.scope;
  const overview = useApi(() => catalogApi.overview());
  const [tab, setTab] = useState<SetTab>(tabOfScope(initial));
  const [picked, setPicked] = useState<CatalogScope | undefined>(initial);
  const ov = overview.data;
  const scope: CatalogScope | null = ov ? picked ?? defaultScope(ov, tab) : null;
  const key = scope ? scopeKey(scope) : '';

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<CatalogWord[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // Tải trang đầu khi đổi bộ / từ khoá; "Xem thêm" nối thêm trang kế tiếp.
  useEffect(() => {
    if (!scope) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    catalogApi
      .words({ ...scope, search: query || undefined, page: 1, limit: PAGE_SIZE })
      .then((r) => { if (!cancelled) { setItems(r.items); setTotal(r.pagination.total); setPage(1); } })
      .catch((e: unknown) => !cancelled && setError(errorMessage(e, 'Không tải được danh sách từ.')))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, query, tick]);

  const loadMore = async () => {
    if (!scope) return;
    setLoading(true);
    try {
      const r = await catalogApi.words({ ...scope, search: query || undefined, page: page + 1, limit: PAGE_SIZE });
      setItems((all) => [...all, ...r.items]);
      setPage(page + 1);
    } catch (e) {
      setError(errorMessage(e, 'Không tải thêm được.'));
    } finally {
      setLoading(false);
    }
  };

  const select = (s: CatalogScope) => { setSearch(''); setQuery(''); setPicked(s); };
  const changeTab = (t: SetTab) => { setTab(t); if (ov) select(defaultScope(ov, t)); };
  const markAdded = (id: string) => { setItems((all) => all.map((x) => (x.id === id ? { ...x, inMyList: true } : x))); overview.reload(); };
  const addWord = async (w: CatalogWord) => {
    try {
      await myWordsApi.add(w.id);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) return setError(errorMessage(e, 'Không thêm được từ.'));
    }
    markAdded(w.id);
  };

  return (
    <Screen refreshing={overview.refreshing} onRefresh={() => { overview.reload(); setTick((t) => t + 1); }}>
      <View>
        <Eyebrow>Kho từ chung</Eyebrow>
        <T v="headline-lg">Thư Viện Từ Vựng HSK</T>
        <T color="on-surface-variant">Duyệt từ theo cấp độ HSK, chủ đề hoặc trình độ. Thêm từng từ, hoặc học cả bộ để đưa vào lộ trình SRS.</T>
      </View>
      {overview.error && !ov ? <ErrorBox message={overview.error} onRetry={overview.reload} /> : null}
      {overview.loading && !ov ? <Loading label="Đang tải thư viện..." /> : null}
      {ov && ov.totalWords === 0 ? <EmptyState icon="library_books" title="Thư viện chưa có dữ liệu" hint="Máy chủ chưa nạp từ vựng HSK (chạy seed ở backend)." /> : null}
      {ov && ov.totalWords > 0 && scope ? (
        <>
          <SetPicker overview={ov} tab={tab} onTab={changeTab} scope={scope} onSelect={select} />
          <View>
            <T v="headline-md">{scopeLabel(scope)}</T>
            <T color="on-surface-variant">{total} từ{query ? ` khớp "${query}"` : ''}</T>
          </View>
          <Field placeholder="Tìm Hán tự, Pinyin, nghĩa..." value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={() => setQuery(search.trim())} autoCapitalize="none" autoCorrect={false} />
          <SetActions scope={scope} showAddAll onChanged={() => { setTick((t) => t + 1); overview.reload(); }} />
          {error ? <ErrorBox message={error} onRetry={() => setTick((t) => t + 1)} /> : null}
          <View style={{ gap: 8 }}>
            {items.map((w) => (
              <WordRow
                key={w.id} word={w} onAdded={markAdded}
                action={w.inMyList ? <T v="label-md" color="secondary">Đã có</T> : <Button small label="Thêm" onPress={() => void addWord(w)} />}
              />
            ))}
            {loading && items.length === 0 ? <Loading /> : null}
            {!loading && !error && items.length === 0 ? <T color="on-surface-variant" style={{ textAlign: 'center' }}>Không có từ nào khớp.</T> : null}
          </View>
          {items.length < total ? <Button variant="tonal" full loading={loading} label={`Xem thêm (${total - items.length} từ)`} onPress={() => void loadMore()} /> : null}
        </>
      ) : null}
    </Screen>
  );
}
