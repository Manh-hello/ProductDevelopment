import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sentencesApi } from '../api';
import { ApiError, errorMessage } from '../api/client';
import type { GeneratedSentence, GenerateSentencesResult, SentenceMode, UserVocabulary } from '../api/types';
import { speak } from '../lib/speak';
import { colors, radius, type } from '../theme';
import Icon from './Icon';
import { Button, Card, Chip, Han, IconButton, PillTabs, Row, T } from './ui';

const MODES: { key: SentenceMode; title: string; desc: string }[] = [
  { key: 'new_word', title: 'Với từ mới', desc: 'Một từ + các từ bạn đã học' },
  { key: 'review_mix', title: 'Ôn tập tổng hợp', desc: 'Trộn từ mới và từ cũ' },
  { key: 'topic', title: 'Theo chủ đề', desc: 'Trường học, ăn uống, công việc...' },
  { key: 'level', title: 'Theo trình độ', desc: 'Chọn mức HSK' },
  { key: 'selected_words', title: 'Từ tự chọn', desc: 'Chọn nhóm từ cụ thể' },
];
const TOPICS = [
  { key: 'school', label: 'Trường học' }, { key: 'family', label: 'Gia đình' }, { key: 'food', label: 'Ăn uống' },
  { key: 'shopping', label: 'Mua sắm' }, { key: 'time', label: 'Thời gian' }, { key: 'work', label: 'Công việc' }, { key: 'daily', label: 'Giao tiếp hằng ngày' },
];
const LEVELS = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'];
const MAX_SELECTED = 8;

/** Chọn từ trong danh sách học của bạn (một hoặc nhiều từ) — thay cho <select> của website. */
export function WordPicker({ words, selected, multiple, max, onChange, onClose }: {
  words: UserVocabulary[]; selected: string[]; multiple?: boolean; max?: number; onChange: (ids: string[]) => void; onClose: () => void;
}) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <Row style={{ justifyContent: 'space-between', padding: 12 }}>
          <T v="title-sm">{multiple ? `Chọn từ (tối đa ${max ?? MAX_SELECTED})` : 'Chọn từ vựng'}</T>
          <Button small label="Xong" onPress={onClose} />
        </Row>
        <FlatList
          data={words}
          keyExtractor={(w) => w.id}
          contentContainerStyle={{ padding: 12, gap: 6 }}
          renderItem={({ item: w }) => {
            const on = selected.includes(w.vocabularyId);
            return (
              <Pressable
                accessibilityRole="button" accessibilityState={{ selected: on }}
                onPress={() => {
                  if (!multiple) { onChange([w.vocabularyId]); onClose(); return; }
                  onChange(on ? selected.filter((x) => x !== w.vocabularyId) : selected.length >= (max ?? MAX_SELECTED) ? selected : [...selected, w.vocabularyId]);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.xl, backgroundColor: on ? colors['primary-fixed'] : colors['surface-container-lowest'] }}
              >
                <Han size={24} style={{ minWidth: 48 }}>{w.vocabulary.hanzi}</Han>
                <View style={{ flex: 1 }}>
                  <T v="label-md" color="primary">{w.vocabulary.pinyin}</T>
                  <T v="body-sm" numberOfLines={1}>{w.vocabulary.meaning}</T>
                </View>
                {on ? <Icon name="check_circle" size={22} color="primary" /> : null}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

/** Tạo câu từ vốn từ của bạn bằng AI: chỉ xem trước; bấm "Lưu câu" mới ghi vào database. */
export default function SentenceGenerator({ words, initialWordId, onSaved }: { words: UserVocabulary[]; initialWordId?: string; onSaved: () => void }) {
  const [mode, setMode] = useState<SentenceMode>(initialWordId ? 'new_word' : 'review_mix');
  const [vocabId, setVocabId] = useState(initialWordId ?? '');
  const [selected, setSelected] = useState<string[]>([]);
  const [topic, setTopic] = useState('daily');
  const [level, setLevel] = useState('HSK 2');
  const [count, setCount] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateSentencesResult | null>(null);
  const [picker, setPicker] = useState<'one' | 'many' | null>(null);
  /** tempId → trạng thái lưu (chống bấm lưu nhiều lần). */
  const [saveState, setSaveState] = useState<Record<string, 'saving' | 'saved' | string>>({});

  useEffect(() => { if (initialWordId) { setMode('new_word'); setVocabId(initialWordId); } }, [initialWordId]);

  const canGenerate = !busy && words.length > 0 && (mode !== 'new_word' || Boolean(vocabId)) && (mode !== 'selected_words' || selected.length > 0);
  const nameOf = (id: string) => words.find((w) => w.vocabularyId === id)?.vocabulary;

  const generate = async () => {
    if (!canGenerate) return;
    setBusy(true); setError(null);
    try {
      const res = await sentencesApi.generate({
        mode, count,
        ...(mode === 'new_word' ? { vocabularyId: vocabId } : {}),
        ...(mode === 'selected_words' ? { vocabularyIds: selected } : {}),
        ...(mode === 'topic' ? { topic } : {}),
        ...(mode === 'level' ? { level } : {}),
      });
      setResult(res);
      setSaveState({});
    } catch (e) {
      // Giữ nguyên kết quả cũ để không mất nội dung đang xem khi tạo lại thất bại.
      setError(errorMessage(e, 'Không tạo được câu.'));
    } finally {
      setBusy(false);
    }
  };

  const save = async (s: GeneratedSentence) => {
    if (saveState[s.tempId] === 'saving' || saveState[s.tempId] === 'saved') return;
    setSaveState((m) => ({ ...m, [s.tempId]: 'saving' }));
    try {
      await sentencesApi.create({
        vocabularyId: s.primaryVocabularyId, sentence: s.hanzi, translation: s.meaning, explanation: s.explanation ?? undefined,
        topic: s.topic ?? undefined, level: s.level ?? undefined, source: s.source,
        usedWords: s.usedWords.map(({ vocabularyId, role }) => ({ vocabularyId, role })),
      });
      setSaveState((m) => ({ ...m, [s.tempId]: 'saved' }));
      onSaved();
    } catch (e) {
      // 409 = câu đã được lưu trước đó ⇒ coi như đã lưu.
      setSaveState((m) => ({ ...m, [s.tempId]: e instanceof ApiError && e.status === 409 ? 'saved' : errorMessage(e, 'Không lưu được câu.') }));
    }
  };

  const one = nameOf(vocabId);
  return (
    <Card style={{ gap: 12 }}>
      <Row gap={8}><Icon name="auto_awesome" size={22} color="primary" /><T v="headline-md" style={{ flexShrink: 1 }}>Tạo câu từ vốn từ của bạn</T></Row>
      <T v="body-sm" color="on-surface-variant">Hệ thống chọn một nhóm từ nhỏ từ danh sách học của bạn rồi nhờ AI viết câu. Câu chỉ là bản xem trước cho đến khi bạn bấm “Lưu câu”.</T>
      {words.length === 0 ? <T color="on-surface-variant">Chưa có từ để tạo câu. Hãy thêm từ vào danh sách học trước.</T> : (
        <>
          <View style={{ gap: 6 }}>
            {MODES.map((m) => (
              <Pressable key={m.key} accessibilityRole="radio" accessibilityState={{ selected: mode === m.key }} onPress={() => setMode(m.key)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.xl, backgroundColor: mode === m.key ? colors['primary-fixed'] : colors['surface-container-low'] }}>
                <Icon name={mode === m.key ? 'radio_button_checked' : 'radio_button_unchecked'} size={20} color="primary" />
                <View style={{ flex: 1 }}><T v="label-md">{m.title}</T><T v="body-sm" color="on-surface-variant">{m.desc}</T></View>
              </Pressable>
            ))}
          </View>
          {mode === 'new_word' ? (
            <Button variant="tonal" icon="menu_book" label={one ? `${one.hanzi} — ${one.pinyin} (${one.meaning})` : 'Chọn từ mới...'} onPress={() => setPicker('one')} />
          ) : null}
          {mode === 'selected_words' ? (
            <View style={{ gap: 6 }}>
              <Button variant="tonal" icon="checklist" label={`Chọn từ (${selected.length}/${MAX_SELECTED})`} onPress={() => setPicker('many')} />
              {selected.length > 0 ? <Row wrap>{selected.map((id) => <Chip key={id} label={nameOf(id)?.hanzi ?? '?'} bg="primary-fixed" fg="on-primary-fixed" />)}</Row> : null}
            </View>
          ) : null}
          {mode === 'topic' ? <PillTabs items={TOPICS} value={topic} onChange={setTopic} /> : null}
          {mode === 'level' ? <PillTabs items={LEVELS.map((l) => ({ key: l, label: l }))} value={level} onChange={setLevel} /> : null}
          <Row gap={8}>
            <T v="label-md">Số câu</T>
            <PillTabs items={[1, 2, 3, 4, 5].map((n) => ({ key: n, label: String(n) }))} value={count} onChange={setCount} />
          </Row>
          <Button full icon="auto_awesome" loading={busy} disabled={!canGenerate} label={busy ? 'Đang tạo câu...' : result ? 'Tạo lại' : 'Tạo câu'} onPress={() => void generate()} />
        </>
      )}
      {error ? <T v="body-sm" color="error" accessibilityRole="alert">{error}</T> : null}
      {result ? (
        <View style={{ gap: 10 }}>
          {result.ai.message ? <T v="body-sm" color="on-surface-variant">{result.ai.message}</T> : null}
          {result.usedFallback ? <T v="body-sm" color="tertiary">AI chưa dùng được — hiển thị câu ví dụ có sẵn của bạn.</T> : null}
          {result.warnings.map((w, i) => <T key={i} v="body-sm" color="tertiary">{w}</T>)}
          {result.sentences.map((s) => {
            const st = saveState[s.tempId];
            return (
              <View key={s.tempId} style={{ backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, padding: 12, gap: 4 }}>
                <Row gap={6} wrap>
                  <Chip small label={s.source === 'ai' ? 'AI tạo' : 'Câu có sẵn'} bg="tertiary-fixed" fg="on-tertiary-fixed" />
                  {s.level ? <Chip small label={`${s.level} (ước lượng)`} /> : null}
                </Row>
                <Han size={22}>{s.hanzi}</Han>
                <T v="body-sm" color="primary">{s.pinyin}</T>
                <T>{s.meaning}</T>
                {s.explanation ? <T v="body-sm" color="on-surface-variant">{s.explanation}</T> : null}
                <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Từ dùng: {s.usedWords.map((w) => w.hanzi).join('、')}</T>
                <Row gap={8}>
                  <IconButton icon="volume_up" label="Nghe" onPress={() => speak(s.hanzi)} />
                  <Button small icon={st === 'saved' ? 'check' : 'bookmark_add'} variant={st === 'saved' ? 'tonal' : 'primary'} disabled={st === 'saved'} loading={st === 'saving'} label={st === 'saved' ? 'Đã lưu' : 'Lưu câu'} onPress={() => void save(s)} />
                </Row>
                {st && st !== 'saving' && st !== 'saved' ? <T v="body-sm" color="error" style={{ fontFamily: type['body-sm'].fontFamily }}>{st}</T> : null}
              </View>
            );
          })}
        </View>
      ) : null}
      {picker ? (
        <WordPicker words={words} multiple={picker === 'many'} selected={picker === 'many' ? selected : vocabId ? [vocabId] : []}
          onChange={(ids) => (picker === 'many' ? setSelected(ids) : setVocabId(ids[0] ?? ''))} onClose={() => setPicker(null)} />
      ) : null}
    </Card>
  );
}
