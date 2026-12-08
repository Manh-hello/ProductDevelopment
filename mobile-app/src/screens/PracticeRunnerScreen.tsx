import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import type { AnswerResult, Question } from '../api/types';
import HandwritingPanel from '../components/HandwritingPanel';
import Icon from '../components/Icon';
import { ErrorBox, Loading } from '../components/PageState';
import Screen from '../components/Screen';
import { Button, Card, Chip, Han, IconButton, ProgressBar, Row, T, isHan } from '../components/ui';
import { useAuth } from '../lib/auth';
import { PRACTICE_CONFIGS } from '../lib/practiceConfigs';
import { speak } from '../lib/speak';
import usePracticeSession from '../lib/usePracticeSession';
import type { RootStackParamList } from '../navigation/types';
import { colors, fonts, radius, shadow, type, type ColorName } from '../theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const RATINGS: { key: 'again' | 'hard' | 'good' | 'easy'; label: string; en: string; quality: number; bg: ColorName; fg: ColorName }[] = [
  { key: 'again', label: 'Lặp lại', en: 'Again', quality: 1, bg: 'error-container', fg: 'on-error-container' },
  { key: 'hard', label: 'Khó', en: 'Hard', quality: 3, bg: 'tertiary-fixed', fg: 'on-tertiary-fixed' },
  { key: 'good', label: 'Nhớ tốt', en: 'Good', quality: 4, bg: 'secondary-container', fg: 'on-secondary-container' },
  { key: 'easy', label: 'Rất dễ', en: 'Easy', quality: 5, bg: 'primary-fixed', fg: 'on-primary-fixed' },
];
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function PracticeRunnerScreen() {
  const { kind, scope, size: sizeParam } = useRoute<RouteProp<RootStackParamList, 'Practice'>>().params;
  const cfg = PRACTICE_CONFIGS[kind];
  const nav = useNavigation<Nav>();
  const { user } = useAuth();
  const size = Math.min(50, Math.max(1, sizeParam || cfg.defaultSize));
  const badge = scope ? `${cfg.badge} · ${[scope.level, scope.topic, scope.band].filter(Boolean).join(' · ')}` : cfg.badge;
  const s = usePracticeSession(cfg, size, scope);
  const { question: q, phase, result } = s;
  const autoplay = user?.settings?.autoplayAudio !== false;

  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [graded, setGraded] = useState(false);

  // Câu mới ⇒ xoá nhập liệu cũ, tự đọc audio nếu có.
  useEffect(() => {
    setPicked(null); setText(''); setOrder([]); setRevealed(false); setGraded(false);
    if (autoplay && q?.display.audioText && q.inputMode !== 'flashcard') speak(q.display.audioText);
  }, [q?.vocabularyId, q?.exerciseType, q?.exampleId]); // eslint-disable-line react-hooks/exhaustive-deps

  const advancing = useRef(false);
  const finish = async () => {
    if (advancing.current) return; // chặn bấm đúp làm nhảy qua 2 câu
    advancing.current = true;
    try {
      const done = await s.next();
      if (done && s.session) nav.replace('SessionResult', { sessionId: done.sessionId, variant: cfg.result, navFrom: kind });
    } finally {
      advancing.current = false;
    }
  };

  const submitCurrent = () => {
    if (!q || phase !== 'question') return;
    if (q.inputMode === 'choice' && picked) void s.submit({ selectedAnswer: picked });
    else if (q.inputMode === 'text' && text.trim()) void s.submit({ selectedAnswer: text.trim() });
    else if (q.inputMode === 'order' && order.length > 0 && q.tokens) void s.submit({ selectedAnswer: order.map((i) => q.tokens![i]).join('') });
  };

  const exit = () => nav.goBack();
  const progress = s.total > 0 ? ((s.index + (phase === 'feedback' ? 1 : 0)) / s.total) * 100 : 0;

  if (phase === 'loading') return <Screen topInset><Loading label="Đang chuẩn bị phiên luyện tập..." /></Screen>;
  if (phase === 'error' && !s.session) {
    const noWords = s.error?.includes('Chưa có từ vựng');
    return (
      <Screen topInset>
        <ErrorBox message={s.error ?? 'Lỗi'} onRetry={noWords ? undefined : s.restart} />
        {noWords ? <Button full label="Thêm từ vựng mới" icon="add_circle" onPress={() => nav.replace('VocabularyForm')} /> : null}
        <Button full variant="tonal" label="Quay lại" onPress={exit} />
      </Screen>
    );
  }
  if (!q) return <Screen topInset><Loading label="Đang hoàn tất phiên..." /></Screen>;

  const interactive = q.inputMode === 'choice' || q.inputMode === 'text' || q.inputMode === 'order';
  const footer = (
    <View style={{ padding: 12, gap: 8, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors['surface-container-high'] }}>
      {phase === 'question' && interactive ? (
        <Button full iconRight="check" label="Xác nhận đáp án" loading={s.submitting} onPress={submitCurrent}
          disabled={q.inputMode === 'choice' ? !picked : q.inputMode === 'text' ? !text.trim() : order.length === 0} />
      ) : null}
      {phase === 'feedback' ? <Button full iconRight="arrow_forward" label={s.index + 1 < s.total ? 'Câu Tiếp Theo' : 'Hoàn Thành Phiên'} onPress={() => void finish()} /> : null}
      {phase === 'finishing' ? <T color="on-surface-variant" style={{ textAlign: 'center' }}>Đang lưu kết quả...</T> : null}
    </View>
  );

  return (
    <Screen topInset scrollEnabled={!drawing} footer={footer}>
      {/* Thanh trạng thái */}
      <Card padding={12} style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6} style={{ flexShrink: 1 }}>
            <Chip small label={badge} bg="primary-fixed" fg="on-primary-fixed" style={{ flexShrink: 1 }} />
          </Row>
          <Row gap={8}>
            <Chip small icon="timer" label={fmt(s.elapsed)} bg="surface-container" fg="on-surface" />
            <IconButton icon="close" label="Thoát phiên luyện tập" size={32} onPress={exit} />
          </Row>
        </Row>
        <T v="label-md" color="on-surface-variant" numberOfLines={1}>{cfg.title}</T>
        <Row gap={8} style={{ justifyContent: 'space-between' }}>
          <Chip small icon="local_fire_department" label={`${s.correctStreak} Đúng Liên Tiếp (+${s.xp} XP)`} bg="tertiary-fixed" fg="on-tertiary-fixed" />
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Tiến độ: {String(s.index + 1).padStart(2, '0')} / {s.total} Câu</T>
        </Row>
        <ProgressBar pct={progress} />
      </Card>

      <PromptCard q={q} revealed={revealed || phase === 'feedback'} />

      {q.inputMode === 'choice' ? (
        <View style={{ gap: 8 }}>
          {q.options.map((opt, i) => {
            const answered = phase === 'feedback';
            const isCorrect = answered && opt === result?.correctAnswer;
            const isWrong = answered && opt === picked && !result?.isCorrect;
            const bg = isCorrect ? colors['secondary-container'] : isWrong ? colors['error-container'] : picked === opt ? 'rgba(255,218,219,0.6)' : colors['surface-container-lowest'];
            return (
              <Pressable key={opt} accessibilityRole="button" accessibilityState={{ selected: picked === opt }} disabled={answered || s.submitting} onPress={() => setPicked(opt)}
                style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.xl, backgroundColor: bg }, shadow.card]}>
                <View style={{ width: 32, height: 32, borderRadius: radius.lg, backgroundColor: colors['surface-container'], alignItems: 'center', justifyContent: 'center' }}>
                  {isCorrect ? <Icon name="check" size={18} /> : isWrong ? <Icon name="close" size={18} /> : <T v="title-sm" color="on-surface-variant">{LETTERS[i]}</T>}
                </View>
                {isHan(opt) ? <Han size={28} style={{ flex: 1 }}>{opt}</Han> : <T v="title-sm" style={{ flex: 1 }}>{opt}</T>}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {q.inputMode === 'text' ? (
        <Card style={{ gap: 8 }}>
          <TextInput
            value={text} onChangeText={setText} editable={phase === 'question'} autoFocus autoCapitalize="none" autoCorrect={false}
            placeholder={q.exerciseType === 'DICTATION' ? 'Gõ chữ Hán hoặc Pinyin...' : 'Nhập câu trả lời của bạn...'} placeholderTextColor={colors['on-surface-variant'] + '99'}
            multiline={q.exerciseType === 'SENTENCE_CREATION' || q.exerciseType === 'TRANSLATION_HUB'} onSubmitEditing={submitCurrent} returnKeyType="done" blurOnSubmit
            style={{ backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, paddingHorizontal: 16, paddingVertical: 12, fontFamily: fonts.sans, fontSize: 16, color: colors['on-surface'], minHeight: 48 }}
          />
          {q.hint ? <T v="body-sm" color="on-surface-variant">Gợi ý: {q.hint}</T> : null}
        </Card>
      ) : null}

      {q.inputMode === 'order' && q.tokens ? (
        <Card style={{ gap: 12 }}>
          <View style={{ minHeight: 64, borderRadius: radius.xl, backgroundColor: colors['surface-container-low'], padding: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {order.length === 0 ? <T v="body-sm" color="on-surface-variant" style={{ paddingHorizontal: 6 }}>Chạm vào các mảnh bên dưới để ghép câu...</T> : null}
            {order.map((ti, pos) => (
              <Pressable key={pos} disabled={phase !== 'question'} onPress={() => setOrder((o) => o.filter((_, p) => p !== pos))} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: colors['primary-fixed'] }}>
                <Han size={24} color="on-primary-fixed">{q.tokens![ti]}</Han>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.tokens.map((t, i) => (
              <Pressable key={i} disabled={order.includes(i) || phase !== 'question'} onPress={() => setOrder((o) => [...o, i])} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.lg, backgroundColor: colors['surface-container'], opacity: order.includes(i) ? 0.3 : 1 }}>
                <Han size={24}>{t}</Han>
              </Pressable>
            ))}
          </View>
          <Button small variant="tonal" icon="restart_alt" label="Tạo lại" onPress={() => setOrder([])} style={{ alignSelf: 'flex-start' }} />
        </Card>
      ) : null}

      {(q.inputMode === 'self' || q.inputMode === 'flashcard') && phase === 'question' ? (
        <SelfView q={q} revealed={revealed} setRevealed={setRevealed} graded={graded} setGraded={setGraded} busy={s.submitting} onTouching={setDrawing}
          onRate={(quality) => void s.submit({ quality })}
          onWritingNext={async (attemptId, quality) => {
            // Lưu điểm chấm (server tự suy ra mức nhớ từ kết quả đã lưu) rồi sang câu kế ngay.
            const res = await s.submit(attemptId ? { handwritingAttemptId: attemptId } : { quality: quality ?? 3 });
            if (res) await finish();
          }} />
      ) : null}

      {s.error && phase === 'question' ? <T v="body-sm" color="on-error-container" accessibilityRole="alert" style={{ backgroundColor: colors['error-container'], borderRadius: radius.lg, padding: 12 }}>{s.error}</T> : null}

      {phase === 'feedback' && result ? <Feedback q={q} result={result} /> : null}

      {q.display.audioText ? <Button variant="tonal" icon="volume_up" label="Nghe lại" onPress={() => speak(q.display.audioText!)} style={{ alignSelf: 'flex-start' }} /> : null}
    </Screen>
  );
}

/** Thẻ đề bài: chỉ hiển thị phần server cho phép (không lộ đáp án). */
function PromptCard({ q, revealed }: { q: Question; revealed: boolean }) {
  const d = q.display;
  const rv = q.reveal;
  const showReveal = revealed && rv && (q.exerciseType === 'WRITING' || q.inputMode === 'flashcard');
  const [showHint, setShowHint] = useState(false);
  return (
    <Card padding={20} style={{ alignItems: 'center', gap: 6, overflow: 'hidden' }}>
      {rv?.level || rv?.partOfSpeech ? (
        <Row style={{ alignSelf: 'stretch', justifyContent: 'space-between' }}>
          <Chip small label={rv.level ?? ''} />
          <Chip small label={(rv.partOfSpeech ?? '').toUpperCase()} />
        </Row>
      ) : null}
      <T v="body-sm" color="on-surface-variant" style={{ textAlign: 'center' }}>{q.prompt}</T>
      {d.audioText && !d.hanzi && !d.sentence ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Nghe" onPress={() => speak(d.audioText!)} style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors['primary-fixed'], alignItems: 'center', justifyContent: 'center', marginVertical: 8 }}>
          <Icon name="volume_up" size={48} color="on-primary-fixed" />
        </Pressable>
      ) : null}
      {d.hanzi ? (
        <View style={{ paddingVertical: 8, paddingHorizontal: 24, borderRadius: radius['2xl'], backgroundColor: 'rgba(244,243,241,0.6)', alignItems: 'center' }}>
          <Han size={64} style={{ fontFamily: fonts.serifBold }}>{d.hanzi}</Han>
        </View>
      ) : null}
      {d.sentence ? <Han size={30} style={{ textAlign: 'center', fontFamily: fonts.serifBold }}>{d.sentence}</Han> : null}
      {d.meaning && !showReveal ? <T v="headline-lg" style={{ textAlign: 'center' }}>{d.meaning}</T> : null}
      {d.sentenceMeaning ? <T v="title-sm" style={{ textAlign: 'center' }}>“{d.sentenceMeaning}”</T> : null}
      {d.pinyin ? (
        <Row gap={8}>
          <T v="headline-lg" color="primary">{d.pinyin}</T>
          {d.audioText ? <IconButton icon="volume_up" label="Phát âm" bg="primary-fixed" fg="on-primary-fixed" size={36} onPress={() => speak(d.audioText!)} /> : null}
        </Row>
      ) : null}
      {q.hint && q.inputMode === 'choice' && q.exerciseType === 'REVERSE_QUIZ' ? (
        <Button small variant="tonal" icon="lightbulb" label={showHint ? q.hint : 'Gợi ý phát âm'} onPress={() => setShowHint((v) => !v)} />
      ) : null}
      {showReveal && rv ? (
        <View style={{ alignItems: 'center', gap: 2, marginTop: 8 }}>
          <Han size={56} style={{ fontFamily: fonts.serifBold }}>{rv.hanzi}</Han>
          <T v="title-sm" color="primary">{rv.pinyin}</T>
          <T>{rv.meaning}</T>
        </View>
      ) : null}
    </Card>
  );
}

/** Dạng tự chấm: flashcard (Again/Hard/Good/Easy), luyện viết (vẽ rồi chấm), luyện nói (nghe mẫu + tự đánh giá). */
function SelfView({ q, revealed, setRevealed, graded, setGraded, onRate, onWritingNext, onTouching, busy }: {
  q: Question; revealed: boolean; setRevealed: (v: boolean) => void; graded: boolean; setGraded: (v: boolean) => void;
  onRate: (quality: number) => void; onWritingNext: (attemptId: string | null, quality: number | null) => Promise<void>; onTouching: (t: boolean) => void; busy: boolean;
}) {
  const rv = q.reveal;
  if (!rv) return null;
  return (
    <Card style={{ gap: 14 }}>
      {q.exerciseType === 'WRITING' ? (
        <HandwritingPanel vocabularyId={q.vocabularyId} busy={busy} onTouching={onTouching} onGraded={(g) => { setGraded(g); if (g) setRevealed(true); }} onNext={onWritingNext} />
      ) : null}
      {q.exerciseType === 'SPEAKING' ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Button icon="volume_up" label="Nghe phát âm mẫu" onPress={() => speak(rv.hanzi)} />
          <T v="body-sm" color="on-surface-variant" style={{ textAlign: 'center' }}>Đọc to từ này, rồi tự đánh giá phát âm của bạn bên dưới. (Ứng dụng chưa nhận dạng giọng nói; server không chấm phát âm.)</T>
        </View>
      ) : null}
      {graded ? null : !revealed ? (
        <Button variant="tonal" icon="flip" label={q.inputMode === 'flashcard' ? 'Lật thẻ' : 'Xem đáp án'} onPress={() => setRevealed(true)} style={{ alignSelf: 'center' }} />
      ) : (
        <>
          <View style={{ borderRadius: radius.xl, backgroundColor: colors['surface-container-low'], padding: 12, gap: 2 }}>
            <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Đáp án</T>
            <T v="title-sm">{rv.meaning}</T>
            <T color="primary" style={{ fontFamily: type['title-sm'].fontFamily }}>{rv.pinyin}</T>
            {rv.example ? (
              <View style={{ marginTop: 6 }}>
                <Han size={20}>{rv.example.hanzi}</Han>
                <T v="body-sm" color="on-surface-variant">{rv.example.pinyin}</T>
                <T v="body-sm" color="on-surface-variant">“{rv.example.meaning}”</T>
              </View>
            ) : null}
            {rv.reviewCount > 0 ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none', marginTop: 6 }}>Đã ôn {rv.reviewCount} lần{rv.accuracy !== null ? ` • Tỷ lệ đúng ${rv.accuracy}%` : ''}</T> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {RATINGS.map((r, i) => (
              <Pressable key={r.key} accessibilityRole="button" disabled={busy} onPress={() => onRate(r.quality)} style={{ flexGrow: 1, flexBasis: '46%', backgroundColor: colors[r.bg], borderRadius: radius.xl, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.5 : 1 }}>
                <T v="title-sm" color={r.fg}>{r.label}</T>
                <T v="label-sm" color={r.fg} style={{ opacity: 0.8, textTransform: 'none' }}>{r.en} • {i + 1}</T>
                {rv.preview ? <T v="label-sm" color={r.fg} style={{ textTransform: 'none' }}>+{rv.preview[r.key]} ngày</T> : null}
              </Pressable>
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

/** Phản hồi sau khi xác nhận: đúng/sai, đáp án, XP, lịch ôn, thẻ từ vựng, thành tích mới. */
function Feedback({ q, result }: { q: Question; result: AnswerResult }) {
  const ok = result.isCorrect;
  const v = result.vocabulary;
  const ex = result.example;
  return (
    <View style={[{ borderRadius: radius['2xl'], padding: 16, gap: 8, backgroundColor: ok ? 'rgba(133,248,196,0.4)' : 'rgba(255,218,214,0.6)' }, shadow.card]} accessibilityLiveRegion="polite">
      <Row style={{ justifyContent: 'space-between' }} wrap>
        <Row gap={6}>
          <Icon name={ok ? 'thumb_up' : 'sentiment_dissatisfied'} size={22} color={ok ? 'secondary' : 'error'} />
          <T v="title-sm" color={ok ? 'secondary' : 'error'}>{ok ? `Chính xác! +${result.xpAwarded} XP` : 'Chưa chính xác'}</T>
        </Row>
        <Chip small icon="schedule" label={`Ôn lại sau ${result.intervalDays} ngày • Thuần thục ${result.masteryLevel}/5`} bg="surface-container-lowest" fg="on-surface" />
      </Row>
      {q.inputMode !== 'self' && q.inputMode !== 'flashcard' ? <T>Đáp án đúng: <Han size={22}>{result.correctAnswer}</Han></T> : null}
      {result.feedback ? <T v="body-sm" color="on-surface-variant">{result.feedback}</T> : null}
      <View style={{ backgroundColor: colors['surface-container-lowest'], borderRadius: radius.xl, padding: 12, gap: 2 }}>
        <Row gap={10} wrap>
          <Han size={40}>{v.hanzi}</Han>
          <T v="title-sm" color="primary">{v.pinyin}</T>
          <IconButton icon="volume_up" label="Nghe phát âm" size={32} onPress={() => speak(v.hanzi)} />
        </Row>
        <T>{v.meaning}{v.partOfSpeech ? <T color="on-surface-variant"> · {v.partOfSpeech}</T> : null}</T>
        {ex ? (
          <View style={{ marginTop: 4 }}>
            <Han size={18}>{ex.hanzi}</Han>
            {ex.pinyin ? <T v="body-sm" color="on-surface-variant">{ex.pinyin}</T> : null}
            {ex.meaning ? <T v="body-sm" color="on-surface-variant">“{ex.meaning}”</T> : null}
          </View>
        ) : null}
      </View>
      {result.newAchievements.map((a) => (
        <Chip key={a.code} icon="emoji_events" label={`Mở khoá thành tích: ${a.name} (+${a.xpReward} XP)`} bg="tertiary-fixed" fg="on-tertiary-fixed" />
      ))}
    </View>
  );
}
