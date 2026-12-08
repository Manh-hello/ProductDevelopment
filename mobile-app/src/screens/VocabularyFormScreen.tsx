import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { myWordsApi, pinyinApi, vocabularyApi } from '../api';
import { ApiError, errorMessage } from '../api/client';
import type { Example, Vocabulary, WordLookupResult } from '../api/types';
import Icon from '../components/Icon';
import { ErrorBox, Loading } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, Field, Han, IconButton, Row, T } from '../components/ui';
import { useAuth } from '../lib/auth';
import { speak } from '../lib/speak';
import useApi from '../lib/useApi';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const LEVELS = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'];
const STAGES = [
  { v: 'new', t: 'Từ mới', s: 'Chưa học' },
  { v: 'learning', t: 'Đang học', s: 'Đã gặp vài lần' },
  { v: 'familiar', t: 'Đã quen', s: 'Nhớ khá tốt' },
] as const;
/** Có Hán tự hoặc Pinyin số thanh (lao3shi1) ⇒ cần đổi sang Pinyin có dấu. */
const NEEDS_CONVERT = /[\u3400-\u9fff\uf900-\ufaff]|[a-züv:]+[1-5]/i;

type ExampleRow = Example & { ai?: boolean; explanation?: string | null };
type AiField = 'pinyin' | 'meaning' | 'level' | 'pos' | 'notes';

function AiBadge() {
  return <Chip small icon="auto_awesome" label="AI gợi ý" bg="tertiary-fixed" fg="on-tertiary-fixed" />;
}

function Form({ initial, personal }: { initial?: Vocabulary; personal?: { note: string | null; mnemonic: string | null } }) {
  const nav = useNavigation<Nav>();
  const { refreshSummary } = useAuth();
  const [hanzi, setHanzi] = useState(initial?.hanzi ?? '');
  const [pinyin, setPinyin] = useState(initial?.pinyin ?? '');
  const [meaning, setMeaning] = useState(initial?.meaning ?? '');
  const [level, setLevel] = useState(initial?.level ?? '');
  const [pos, setPos] = useState(initial?.partOfSpeech ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [tags, setTags] = useState((initial?.tags ?? []).join(', '));
  const [examples, setExamples] = useState<ExampleRow[]>(initial?.examples ?? []);
  const [stage, setStage] = useState<'new' | 'learning' | 'familiar'>('new');
  const [reviewNow, setReviewNow] = useState(false);
  const [note, setNote] = useState(personal?.note ?? '');
  const [mnemonic, setMnemonic] = useState(personal?.mnemonic ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [info, setInfo] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<(Vocabulary & { inMyList: boolean })[] | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiExamplesBusy, setAiExamplesBusy] = useState(false);
  const [aiResult, setAiResult] = useState<WordLookupResult | null>(null);
  const [pinyinBusy, setPinyinBusy] = useState(false);
  /** Trường đang chứa giá trị do AI đề xuất và chưa được sửa ⇒ hiện nhãn "AI gợi ý". */
  const [aiFields, setAiFields] = useState<Set<AiField>>(new Set());
  const unmark = (f: AiField) => setAiFields((prev) => { if (!prev.has(f)) return prev; const n = new Set(prev); n.delete(f); return n; });
  const editing = Boolean(initial);

  /** Chỉ điền vào ô còn TRỐNG — không ghi đè dữ liệu bạn đã nhập. */
  const applyAi = (res: WordLookupResult) => {
    const sg = res.suggestion;
    const fromDb = res.existing.items.some((i) => i.hanzi === sg.hanzi);
    const marked: AiField[] = [];
    if (!pinyin.trim() && sg.pinyin) setPinyin(sg.pinyin);
    if (!meaning.trim() && sg.meaning) { setMeaning(sg.meaning); if (sg.sources.meaning === 'ai') marked.push('meaning'); }
    if (!level && sg.level && LEVELS.includes(sg.level)) { setLevel(sg.level); if (sg.sources.level === 'ai') marked.push('level'); }
    if (!pos.trim() && sg.partOfSpeech) { setPos(sg.partOfSpeech); if (!fromDb) marked.push('pos'); }
    if (!notes.trim() && sg.notes) { setNotes(sg.notes); if (!fromDb) marked.push('notes'); }
    setExamples((cur) => {
      const have = new Set(cur.map((x) => x.sentenceHanzi.trim()));
      const add = sg.examples.filter((e) => !have.has(e.sentenceHanzi)).map((e) => ({ sentenceHanzi: e.sentenceHanzi, sentencePinyin: e.sentencePinyin, sentenceMeaning: e.sentenceMeaning, explanation: e.explanation, ai: e.source === 'ai' }));
      return [...cur.filter((x) => x.sentenceHanzi.trim() || x.sentencePinyin.trim() || x.sentenceMeaning.trim()), ...add];
    });
    setAiFields((prev) => { const n = new Set(prev); marked.forEach((f) => n.add(f)); return n; });
  };

  const aiLookup = async (force = false) => {
    const text = hanzi.trim();
    if (!text || aiBusy) return;
    setAiBusy(true); setError(null); setInfo(null);
    try {
      const res = await vocabularyApi.aiLookup({ text, force: force || undefined });
      setAiResult(res);
      setSuggestions(res.existing.items.length > 0 ? res.existing.items : null);
      applyAi(res);
    } catch (e) {
      setError(errorMessage(e, 'Không tra cứu được bằng AI.'));
    } finally {
      setAiBusy(false);
    }
  };

  const regenerateExamples = async () => {
    const text = hanzi.trim();
    if (!text || aiExamplesBusy) return;
    setAiExamplesBusy(true); setError(null);
    try {
      const res = await vocabularyApi.aiLookup({ text, focus: 'examples', avoidSentences: examples.map((x) => x.sentenceHanzi.trim()).filter(Boolean).slice(-10) });
      const fresh = res.suggestion.examples.filter((e) => e.source === 'ai');
      if (res.ai.status !== 'ok' || fresh.length === 0) return setError(res.ai.message ?? 'AI chưa tạo được ví dụ mới. Hãy thử lại.');
      // Thay các ví dụ AI chưa chỉnh sửa; giữ nguyên ví dụ bạn đã tự nhập/sửa.
      setExamples((cur) => [...cur.filter((x) => !x.ai), ...fresh.map((e) => ({ sentenceHanzi: e.sentenceHanzi, sentencePinyin: e.sentencePinyin, sentenceMeaning: e.sentenceMeaning, explanation: e.explanation, ai: true }))]);
    } catch (e) {
      setError(errorMessage(e, 'Không tạo lại được ví dụ.'));
    } finally {
      setAiExamplesBusy(false);
    }
  };

  const lookup = async () => {
    if (!hanzi.trim()) return;
    setLookupBusy(true); setInfo(null); setError(null);
    try {
      const res = await vocabularyApi.lookup(hanzi.trim());
      setSuggestions(res.items);
      if (res.items.length === 0) setInfo('Chưa có trong kho chung — hãy nhập Pinyin và nghĩa bên dưới.');
    } catch (e) {
      setError(errorMessage(e, 'Không tra cứu được.'));
    } finally {
      setLookupBusy(false);
    }
  };

  const autoPinyin = async (silent = false) => {
    if (!hanzi.trim()) return;
    setPinyinBusy(true);
    try {
      setPinyin((await pinyinApi.convert(hanzi.trim(), 'word')).pinyin);
      unmark('pinyin');
    } catch (e) {
      if (!silent) setError(errorMessage(e, 'Không tạo được Pinyin.'));
    } finally {
      setPinyinBusy(false);
    }
  };
  /** Rời ô Pinyin: đổi Hán tự / số thanh (lao3shi1) sang Pinyin có dấu qua API. */
  const normalizePinyin = async (text: string, style: 'word' | 'sentence', apply: (p: string) => void) => {
    if (!text.trim() || !NEEDS_CONVERT.test(text)) return;
    try { apply((await pinyinApi.convert(text, style)).pinyin); } catch { /* giữ nguyên nội dung đã gõ */ }
  };
  const autoExamplePinyin = async (i: number) => {
    const text = examples[i]?.sentenceHanzi.trim();
    if (!text) return;
    try {
      const res = await pinyinApi.convert(text, 'sentence');
      setExamples((all) => all.map((x, j) => (j === i ? { ...x, sentencePinyin: res.pinyin } : x)));
    } catch { /* bỏ qua */ }
  };

  const fill = (v: Vocabulary) => {
    setHanzi(v.hanzi); setPinyin(v.pinyin); setMeaning(v.meaning); setLevel(v.level ?? ''); setPos(v.partOfSpeech ?? '');
    setExamples(v.examples); setTags(v.tags.join(', ')); setSuggestions(null);
  };
  const addExisting = async (v: Vocabulary) => {
    try {
      await myWordsApi.add(v.id);
      void refreshSummary();
      nav.replace('VocabularyDetail', { id: v.id });
    } catch (e) {
      setError(errorMessage(e, 'Không thêm được từ.'));
    }
  };
  const patchExample = (i: number, patch: Partial<ExampleRow>) => setExamples((all) => all.map((x, j) => (j === i ? { ...x, ...patch, ai: false } : x)));

  const submit = async () => {
    setError(null); setFieldErrors({}); setBusy(true);
    const body = {
      hanzi: hanzi.trim(), pinyin: pinyin.trim(), meaning: meaning.trim(), level: level || undefined,
      partOfSpeech: pos.trim() || undefined, notes: notes.trim() || undefined,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      examples: examples.filter((x) => x.sentenceHanzi.trim() && x.sentencePinyin.trim() && x.sentenceMeaning.trim()).map(({ sentenceHanzi, sentencePinyin, sentenceMeaning }) => ({ sentenceHanzi, sentencePinyin, sentenceMeaning })),
    };
    try {
      if (initial) {
        await vocabularyApi.update(initial.id, body);
        await myWordsApi.update(initial.id, { note: note.trim() || null, mnemonic: mnemonic.trim() || null }).catch(() => undefined); // từ có thể chưa nằm trong danh sách học
        nav.replace('VocabularyDetail', { id: initial.id });
      } else {
        const created = await vocabularyApi.create({ ...body, addToMyList: true, initialStage: stage, reviewNow });
        void refreshSummary();
        nav.replace('VocabularyDetail', { id: created.id });
      }
    } catch (e) {
      if (e instanceof ApiError) {
        setFieldErrors(e.fieldErrors ?? {});
        setError(e.status === 409 ? 'Từ này đã có trong kho (trùng Hán tự, Pinyin và nghĩa). Hãy dùng chức năng tra cứu để thêm từ có sẵn.' : e.message);
      } else setError('Không lưu được từ vựng.');
    } finally {
      setBusy(false);
    }
  };

  const fe = (k: string) => fieldErrors[k]?.[0] ?? null;
  const chipRow = (children: React.ReactNode) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

  return (
    <Screen>
      <Card style={{ gap: 14 }}>
        <Field label="Hán tự *" value={hanzi} onChangeText={setHanzi} placeholder="老师" maxLength={50} error={fe('hanzi')} inputStyle={{ fontFamily: 'NotoSerif_600SemiBold', fontSize: 22 }} onBlur={() => { if (!pinyin.trim() && hanzi.trim()) void autoPinyin(true); }} />
        <Row wrap>
          <Button small variant="tonal" icon="search" label="Tra kho chung" loading={lookupBusy} disabled={!hanzi.trim()} onPress={() => void lookup()} />
          <Button small icon="auto_awesome" label="Tra cứu bằng AI" loading={aiBusy} disabled={!hanzi.trim()} onPress={() => void aiLookup()} />
          <Button small variant="tonal" icon="record_voice_over" label="Tạo Pinyin" loading={pinyinBusy} disabled={!hanzi.trim()} onPress={() => void autoPinyin()} />
          <IconButton icon="volume_up" label="Nghe" onPress={() => speak(hanzi)} disabled={!hanzi.trim()} />
        </Row>
        {info ? <T v="body-sm" color="on-surface-variant">{info}</T> : null}
        {aiResult && aiResult.ai.status !== 'ok' && aiResult.ai.message ? <T v="body-sm" color="on-surface-variant">{aiResult.ai.message}</T> : null}
        {aiResult?.warnings.map((w, i) => <T key={i} v="body-sm" color="tertiary">{w}</T>)}
        {suggestions && suggestions.length > 0 ? (
          <View style={{ gap: 8, backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, padding: 12 }}>
            <T v="label-md">Từ đã có trong kho chung</T>
            {suggestions.map((s) => (
              <Row key={s.id} gap={8} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Row gap={8}><Han size={22}>{s.hanzi}</Han><T v="label-md" color="primary">{s.pinyin}</T></Row>
                  <T v="body-sm" numberOfLines={2}>{s.meaning}</T>
                </View>
                <Button small variant="tonal" label="Điền" onPress={() => fill(s)} />
                {s.inMyList ? <T v="label-md" color="secondary">Đã có</T> : <Button small label="Thêm" onPress={() => void addExisting(s)} />}
              </Row>
            ))}
          </View>
        ) : null}

        <View style={{ gap: 4 }}>
          <Field label="Pinyin *" value={pinyin} onChangeText={(t) => { setPinyin(t); unmark('pinyin'); }} placeholder="lǎoshī hoặc lao3shi1" autoCapitalize="none" autoCorrect={false} spellCheck={false} error={fe('pinyin')} onBlur={() => void normalizePinyin(pinyin, 'word', setPinyin)} hint="Gõ số thanh (lao3shi1) hoặc Hán tự — app tự đổi sang Pinyin có dấu." />
        </View>
        <View style={{ gap: 4 }}>
          <Field label="Nghĩa tiếng Việt *" value={meaning} onChangeText={(t) => { setMeaning(t); unmark('meaning'); }} placeholder="thầy giáo, giáo viên" error={fe('meaning')} />
          {aiFields.has('meaning') ? <AiBadge /> : null}
        </View>
        <View style={{ gap: 6 }}>
          <Row gap={8}><T v="label-md">Cấp độ HSK</T>{aiFields.has('level') ? <AiBadge /> : null}</Row>
          {chipRow(['', ...LEVELS].map((l) => (
            <Pressable key={l || 'none'} onPress={() => { setLevel(l); unmark('level'); }} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full, backgroundColor: level === l ? colors['primary-container'] : colors['surface-container'] }}>
              <T v="label-md" color={level === l ? 'on-primary' : 'on-surface-variant'}>{l || 'Chưa rõ'}</T>
            </Pressable>
          )))}
        </View>
        <View style={{ gap: 4 }}>
          <Field label="Từ loại" value={pos} onChangeText={(t) => { setPos(t); unmark('pos'); }} placeholder="danh từ" />
          {aiFields.has('pos') ? <AiBadge /> : null}
        </View>
        <Field label="Tags (cách nhau bằng dấu phẩy)" value={tags} onChangeText={setTags} placeholder="trường học, gia đình" autoCapitalize="none" error={fe('tags')} />
        <View style={{ gap: 4 }}>
          <Field label="Ghi chú cách dùng" value={notes} onChangeText={(t) => { setNotes(t); unmark('notes'); }} multiline />
          {aiFields.has('notes') ? <AiBadge /> : null}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="headline-md">Câu ví dụ</T>
          <Button small variant="tonal" icon="autorenew" label="Tạo lại ví dụ" loading={aiExamplesBusy} disabled={!hanzi.trim()} onPress={() => void regenerateExamples()} />
        </Row>
        {examples.length === 0 ? <T color="on-surface-variant">Chưa có ví dụ. Thêm thủ công hoặc dùng “Tra cứu bằng AI”.</T> : null}
        {examples.map((ex, i) => (
          <View key={i} style={{ gap: 8, backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, padding: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>{ex.ai ? <AiBadge /> : <T v="label-sm" color="on-surface-variant">VÍ DỤ {i + 1}</T>}<IconButton icon="delete" label="Xóa ví dụ" fg="error" onPress={() => setExamples((all) => all.filter((_, j) => j !== i))} /></Row>
            <Field placeholder="Câu tiếng Trung" value={ex.sentenceHanzi} onChangeText={(t) => patchExample(i, { sentenceHanzi: t })} onBlur={() => { if (!ex.sentencePinyin.trim()) void autoExamplePinyin(i); }} />
            <Field placeholder="Pinyin của câu" value={ex.sentencePinyin} onChangeText={(t) => patchExample(i, { sentencePinyin: t })} autoCapitalize="none" autoCorrect={false} onBlur={() => void normalizePinyin(ex.sentencePinyin, 'sentence', (p) => setExamples((all) => all.map((x, j) => (j === i ? { ...x, sentencePinyin: p } : x))))} />
            <Field placeholder="Nghĩa tiếng Việt" value={ex.sentenceMeaning} onChangeText={(t) => patchExample(i, { sentenceMeaning: t })} />
            {ex.explanation ? <T v="body-sm" color="on-surface-variant">{ex.explanation}</T> : null}
          </View>
        ))}
        <Button variant="tonal" icon="add" label="Thêm câu ví dụ" onPress={() => setExamples((all) => [...all, { sentenceHanzi: '', sentencePinyin: '', sentenceMeaning: '' }])} />
      </Card>

      {!editing ? (
        <Card style={{ gap: 10 }}>
          <T v="headline-md">Bạn đã biết từ này đến đâu?</T>
          {chipRow(STAGES.map((s) => (
            <Pressable key={s.v} onPress={() => setStage(s.v)} style={{ flexGrow: 1, flexBasis: '30%', padding: 10, borderRadius: radius.xl, backgroundColor: stage === s.v ? colors['primary-fixed'] : colors['surface-container-low'], borderWidth: 2, borderColor: stage === s.v ? colors.primary : 'transparent' }}>
              <T v="label-md">{s.t}</T><T v="body-sm" color="on-surface-variant">{s.s}</T>
            </Pressable>
          )))}
          <Pressable onPress={() => setReviewNow((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: reviewNow }}>
            <Row><Icon name={reviewNow ? 'check_box' : 'check_box_outline_blank'} size={22} color="primary" /><T>Cho ôn ngay hôm nay</T></Row>
          </Pressable>
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <T v="headline-md">Ghi chú riêng của bạn</T>
          <Field label="Mẹo nhớ" value={mnemonic} onChangeText={setMnemonic} multiline />
          <Field label="Ghi chú cá nhân" value={note} onChangeText={setNote} multiline />
        </Card>
      )}

      {error ? <T v="body-sm" color="error" accessibilityRole="alert">{error}</T> : null}
      <Button full loading={busy} disabled={!hanzi.trim() || !pinyin.trim() || !meaning.trim()} icon="check" label={busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Lưu từ vựng'} onPress={() => void submit()} />
    </Screen>
  );
}

export default function VocabularyFormScreen() {
  const id = useRoute<RouteProp<RootStackParamList, 'VocabularyForm'>>().params?.id;
  const state = useApi(async () => {
    if (!id) return null;
    const [vocab, progress] = await Promise.all([vocabularyApi.get(id), vocabularyApi.progress(id)]);
    return { vocab, personal: progress.userVocabulary ? { note: progress.userVocabulary.note, mnemonic: progress.userVocabulary.mnemonic } : { note: null, mnemonic: null } };
  }, [id]);
  if (!id) return <Form />;
  if (state.data) return <Form key={id} initial={state.data.vocab} personal={state.data.personal} />;
  return <Screen>{state.error ? <ErrorBox message={state.error} onRetry={state.reload} /> : <Loading />}</Screen>;
}
