import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { myWordsApi, sentencesApi } from '../api';
import { errorMessage } from '../api/client';
import PageState, { EmptyState } from '../components/PageState';
import Screen from '../components/Screen';
import SentenceGenerator, { WordPicker } from '../components/SentenceGenerator';
import Icon from '../components/Icon';
import { Button, Card, Field, Han, IconButton, Row, T } from '../components/ui';
import type { PracticeKind } from '../lib/practiceConfigs';
import { speak } from '../lib/speak';
import useApi from '../lib/useApi';
import type { RootStackParamList, TabParamList } from '../navigation/types';
import { colors, radius } from '../theme';

const EXERCISES: { kind: PracticeKind; icon: string; title: string; desc: string }[] = [
  { kind: 'sentence-order', icon: 'swap_horiz', title: 'Sắp xếp câu', desc: 'Ghép các mảnh thành câu đúng' },
  { kind: 'fill-blank', icon: 'edit_note', title: 'Điền chỗ trống', desc: 'Chọn từ còn thiếu trong câu' },
  { kind: 'translation', icon: 'translate', title: 'Dịch Trung → Việt', desc: 'Chọn bản dịch đúng' },
  { kind: 'translation-hub', icon: 'g_translate', title: 'Dịch Việt → Trung', desc: 'Gõ câu tiếng Trung' },
  { kind: 'sentence-creation', icon: 'draw', title: 'Tự đặt câu', desc: 'Đặt câu với từ cho trước' },
];

export default function SentencesScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const word = useRoute<RouteProp<TabParamList, 'Sentences'>>().params?.word;
  const words = useApi(() => myWordsApi.list({ limit: 200 }));
  const sentences = useApi(() => sentencesApi.list());
  const [vocabId, setVocabId] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);
  const list = words.data?.items ?? [];
  const chosen = list.find((w) => w.vocabularyId === vocabId)?.vocabulary;

  const save = async () => {
    setError(null); setSaving(true);
    try {
      await sentencesApi.create({ vocabularyId: vocabId, sentence: text.trim() });
      setText('');
      sentences.reload();
    } catch (e) {
      setError(errorMessage(e, 'Không lưu được câu.'));
    } finally {
      setSaving(false);
    }
  };
  const remove = (id: string) =>
    Alert.alert('Xóa câu', 'Xóa câu đã lưu này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: async () => { try { await sentencesApi.remove(id); sentences.reload(); } catch (e) { Alert.alert('Không xóa được', errorMessage(e)); } } },
    ]);

  return (
    <Screen header refreshing={words.refreshing || sentences.refreshing} onRefresh={() => { words.reload(); sentences.reload(); }}>
      <View>
        <T v="label-sm" color="primary" style={{ textTransform: 'uppercase' }}>Ngữ cảnh & Ngữ pháp</T>
        <T v="headline-lg">Luyện Câu</T>
      </View>
      <View style={{ gap: 8 }}>
        {EXERCISES.map((x) => (
          <Card key={x.kind} padding={14} onPress={() => nav.navigate('Practice', { kind: x.kind })}>
            <Row gap={12}>
              <Icon name={x.icon} size={26} color="primary" />
              <View style={{ flex: 1 }}><T v="title-sm">{x.title}</T><T v="body-sm" color="on-surface-variant">{x.desc}</T></View>
              <Icon name="chevron_right" size={22} color="outline" />
            </Row>
          </Card>
        ))}
      </View>

      <SentenceGenerator words={list} initialWordId={word} onSaved={sentences.reload} />

      <Card style={{ gap: 12 }}>
        <T v="headline-md">Viết câu của bạn</T>
        <PageState state={words}>
          {(w) => w.items.length === 0
            ? <EmptyState icon="menu_book" title="Chưa có từ để đặt câu" action={<Button label="Thêm từ vựng" onPress={() => nav.navigate('VocabularyForm')} />} />
            : <Button variant="tonal" icon="menu_book" label={chosen ? `${chosen.hanzi} — ${chosen.pinyin} (${chosen.meaning})` : 'Chọn từ vựng...'} onPress={() => setPicker(true)} />}
        </PageState>
        <Field multiline placeholder="Nhập câu tiếng Trung có chứa từ đã chọn..." value={text} onChangeText={setText} maxLength={2000} />
        {error ? <T v="body-sm" color="error" accessibilityRole="alert">{error}</T> : null}
        <Button full loading={saving} disabled={!vocabId || !text.trim()} label="Lưu câu" onPress={() => void save()} />
      </Card>

      <View style={{ gap: 8 }}>
        <T v="headline-md">Câu đã lưu</T>
        {(sentences.data ?? []).some((x) => x.translation) ? <Button full icon="play_arrow" label="Luyện tập từ câu đã lưu" onPress={() => nav.navigate('Practice', { kind: 'saved-sentences' })} /> : null}
        <PageState state={sentences}>
          {(items) => items.length === 0 ? <T color="on-surface-variant">Bạn chưa viết câu nào.</T> : (
            <View style={{ gap: 8 }}>
              {items.map((s) => (
                <View key={s.id} style={{ flexDirection: 'row', gap: 8, backgroundColor: colors['surface-container-lowest'], borderRadius: radius.xl, padding: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Han size={20}>{s.sentence}</Han>
                    {s.pinyin ? <T v="body-sm" color="primary">{s.pinyin}</T> : null}
                    {s.translation ? <T>{s.translation}</T> : null}
                    {s.explanation ? <T v="body-sm" color="on-surface-variant">Cách dùng: {s.explanation}</T> : null}
                    <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>
                      {s.source === 'ai' ? 'AI tạo • ' : s.source === 'existing' ? 'Câu có sẵn • ' : ''}{s.level ? `${s.level} (ước lượng) • ` : ''}{s.usedWords && s.usedWords.length > 0 ? `Từ dùng: ${s.usedWords.map((w) => w.hanzi).join('、')}` : ''}
                    </T>
                    <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Từ: {s.vocabulary?.hanzi} • {new Date(s.createdAt).toLocaleDateString('vi-VN')}{s.correction ? ` • Sửa: ${s.correction}` : ''}</T>
                  </View>
                  <View style={{ gap: 6 }}>
                    <IconButton icon="volume_up" label="Nghe" onPress={() => speak(s.sentence)} />
                    <IconButton icon="delete" label="Xóa" fg="error" onPress={() => remove(s.id)} />
                  </View>
                </View>
              ))}
            </View>
          )}
        </PageState>
      </View>
      {picker ? <WordPicker words={list} selected={vocabId ? [vocabId] : []} onChange={(ids) => setVocabId(ids[0] ?? '')} onClose={() => setPicker(false)} /> : null}
    </Screen>
  );
}
