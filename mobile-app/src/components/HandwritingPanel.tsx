import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { handwritingApi } from '../api';
import { errorMessage } from '../api/client';
import type { HandwritingResult } from '../api/types';
import useApi from '../lib/useApi';
import { colors, radius, type, type ColorName } from '../theme';
import DrawPad, { type DrawPadHandle } from './DrawPad';
import Icon from './Icon';
import { Button, Chip, Han, ProgressBar, Row, T } from './ui';

const STATUS_LABEL: Record<HandwritingResult['status'], { text: string; bg: ColorName; fg: ColorName }> = {
  recognized: { text: 'Đã nhận diện', bg: 'secondary-container', fg: 'on-secondary-container' },
  low_confidence: { text: 'Độ tin cậy thấp', bg: 'tertiary-fixed', fg: 'on-tertiary-fixed' },
  unrecognized: { text: 'Không nhận diện được', bg: 'error-container', fg: 'on-error-container' },
  no_content: { text: 'Ảnh trống', bg: 'error-container', fg: 'on-error-container' },
};
const QUALITY_LABEL = ['Chưa viết được', 'Sai nhiều', 'Còn yếu', 'Tạm ổn', 'Tốt', 'Rất tốt'];
const HINT_ICON: Record<string, string> = {
  recognized_ok: 'check_circle', ok: 'check_circle', missing: 'edit_off', partial: 'rule', structure: 'account_tree',
  extra: 'add_circle', frame: 'fit_screen', low_confidence: 'visibility', rank: 'format_list_numbered', mismatch: 'compare_arrows', unsupported: 'info',
};
const STROKE_STATUS: Record<'ok' | 'partial' | 'missing', { text: string; bg: ColorName; fg: ColorName }> = {
  ok: { text: 'khớp', bg: 'secondary-container', fg: 'on-secondary-container' },
  partial: { text: 'chưa sát', bg: 'tertiary-fixed', fg: 'on-tertiary-fixed' },
  missing: { text: 'thiếu/lệch', bg: 'error-container', fg: 'on-error-container' },
};

type Source = { kind: 'draw' } | { kind: 'file'; uri: string; mime: string; size?: number };

interface Props {
  vocabularyId: string;
  busy?: boolean;
  /** Báo cho khung cha biết đã có điểm chấm của model (true) hay chưa/đã chuyển sang tự đánh giá (false). */
  onGraded?: (graded: boolean) => void;
  /** Lưu điểm chấm và sang câu kế. attemptId=null khi server không lưu được lịch sử (khi đó dùng quality hiển thị). */
  onNext?: (attemptId: string | null, quality: number | null) => Promise<void> | void;
  /** Tạm khoá cuộn của trang khi đang vẽ. */
  onTouching?: (touching: boolean) => void;
}

/**
 * Luyện viết: vẽ (hoặc chọn ảnh) MỘT chữ, "Chấm điểm" ⇒ server nhận diện top-3 + so nét với chữ chuẩn.
 * Điểm do SERVER tính; có thể bỏ qua để tự đánh giá.
 */
export default function HandwritingPanel({ vocabularyId, busy = false, onGraded, onNext, onTouching }: Props) {
  const status = useApi(() => handwritingApi.status(), []);
  const pad = useRef<DrawPadHandle>(null);
  const [hasInk, setHasInk] = useState(false);
  const [source, setSource] = useState<Source>({ kind: 'draw' });
  const [sentUri, setSentUri] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<HandwritingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const svc = status.data;
  const ready = Boolean(svc?.configured && svc.available);

  const resetAll = () => {
    pad.current?.clear();
    setHasInk(false); setSource({ kind: 'draw' }); setSentUri(null); setResult(null); setError(null); setManual(false); setFileError(null);
  };
  useEffect(resetAll, [vocabularyId]); // đổi câu hỏi: xoá kết quả cũ

  const canNext = Boolean(result?.score && result.score.total !== null && result.score.quality !== null);
  useEffect(() => { onGraded?.(canNext && !manual); }, [canNext, manual]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickFile = async () => {
    setFileError(null);
    if (!svc) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    const mime = a.mimeType ?? 'image/jpeg';
    if (!svc.acceptedMimeTypes.includes(mime)) return setFileError('Chỉ nhận ảnh PNG, JPEG hoặc WebP.');
    if (a.fileSize && a.fileSize > svc.maxImageBytes) return setFileError(`Ảnh quá lớn (tối đa ${(svc.maxImageBytes / 1_000_000).toFixed(1)} MB).`);
    setSource({ kind: 'file', uri: a.uri, mime, size: a.fileSize });
    setResult(null); setError(null);
  };

  const send = async () => {
    setSending(true); setError(null); setResult(null);
    try {
      let uri: string; let mime: string;
      if (source.kind === 'file') { uri = source.uri; mime = source.mime; }
      else {
        const shot = await pad.current?.capture();
        if (!shot) throw new Error('empty');
        uri = shot; mime = 'image/png';
      }
      setSentUri(uri);
      const blob = await (await fetch(uri)).blob();
      if (svc && blob.size > svc.maxImageBytes) throw new Error('large');
      setResult(await handwritingApi.recognize(blob, mime, vocabularyId));
    } catch (e) {
      const m = (e as Error).message;
      setError(m === 'empty' ? 'Hãy viết chữ vào khung hoặc chọn một ảnh trước khi gửi.' : m === 'large' ? 'Ảnh quá lớn so với giới hạn của máy chủ.' : errorMessage(e, 'Không gửi được ảnh. Vui lòng thử lại.'));
    } finally {
      setSending(false);
    }
  };

  const canSend = ready && !sending && (source.kind === 'file' || hasInk);
  const retryable = result && result.status !== 'recognized';

  return (
    <View style={{ gap: 12 }}>
      <Chip icon="edit" label="Viết một chữ rồi bấm “Chấm điểm”" style={{ alignSelf: 'center' }} />
      {source.kind === 'draw' ? (
        <DrawPad ref={pad} onInkChange={setHasInk} onTouching={onTouching} />
      ) : (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Image source={{ uri: source.uri }} accessibilityLabel="Ảnh chữ viết đã chọn" style={{ width: '100%', height: 220, borderRadius: radius['2xl'], backgroundColor: colors['surface-container-low'] }} resizeMode="contain" />
          <Button small variant="tonal" icon="delete" label="Bỏ ảnh, quay lại vẽ" onPress={resetAll} />
        </View>
      )}

      <View style={{ borderWidth: 1, borderColor: 'rgba(227,189,191,0.5)', borderRadius: radius.xl, padding: 12, gap: 10 }}>
        <Row gap={6}><Icon name="smart_toy" size={20} color="primary" /><T v="title-sm">Chấm điểm bằng model</T></Row>
        {status.loading ? <T v="body-sm" color="on-surface-variant">Đang kiểm tra dịch vụ nhận diện…</T> : null}
        {status.error ? <T v="body-sm" color="error">Không kiểm tra được dịch vụ nhận diện: {status.error} <T v="body-sm" color="primary" onPress={status.reload}>Thử lại</T></T> : null}
        {svc && !svc.configured ? <T v="body-sm" color="on-surface-variant">Máy chủ chưa cấu hình dịch vụ nhận diện chữ viết, nên chưa có phân tích từ model. Bạn vẫn có thể tự luyện và tự đối chiếu.</T> : null}
        {svc && svc.configured && !svc.available ? <T v="body-sm" color="on-surface-variant">Dịch vụ nhận diện hiện không phản hồi. <T v="body-sm" color="primary" onPress={status.reload}>Kiểm tra lại</T></T> : null}
        {ready ? (
          <>
            <T v="body-sm" color="on-surface-variant">Model nhận diện một chữ Hán mỗi lần. Điểm gồm nhận diện (top-3) và độ khớp nét với chữ chuẩn.</T>
            <Row wrap>
              <Button small icon={sending ? 'hourglass_top' : 'send'} label={sending ? 'Đang chấm…' : retryable || error ? 'Chấm lại' : 'Chấm điểm'} disabled={!canSend} onPress={() => void send()} />
              <Button small variant="tonal" icon="upload" label="Chọn ảnh" onPress={() => void pickFile()} />
              {result || error ? <Button small variant="ghost" label="Làm lại" onPress={resetAll} /> : null}
            </Row>
            {fileError ? <T v="body-sm" color="error">{fileError}</T> : null}
            {!canSend && !sending && source.kind === 'draw' && !hasInk ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Viết một chữ vào khung hoặc chọn ảnh để gửi.</T> : null}
          </>
        ) : null}
        {error ? <T v="body-sm" color="error" accessibilityRole="alert">{error}</T> : null}
        {result ? <ResultView result={result} sentUri={sentUri} canNext={canNext && !manual} manual={manual} busy={busy} onNext={() => void onNext?.(result.attemptId, result.score?.quality ?? null)} onManual={() => setManual(true)} /> : null}
      </View>
    </View>
  );
}

function ResultView({ result, sentUri, canNext, manual, busy, onNext, onManual }: {
  result: HandwritingResult; sentUri: string | null; canNext: boolean; manual: boolean; busy: boolean; onNext: () => void; onManual: () => void;
}) {
  const targets = result.match?.targetChars ?? [];
  const total = result.score?.total ?? null;
  const tone: ColorName = total === null ? 'on-surface-variant' : total >= 70 ? 'secondary' : total >= 40 ? 'tertiary' : 'error';
  const strokes = result.analysis?.available ? result.analysis.strokes ?? [] : [];
  const order = result.analysis?.available ? result.analysis.order ?? [] : [];
  const st = STATUS_LABEL[result.status];
  const [showStrokes, setShowStrokes] = useState(false);
  return (
    <View style={{ backgroundColor: colors['surface-container-low'], borderRadius: radius.xl, padding: 12, gap: 12 }} accessibilityLiveRegion="polite">
      <Row gap={10} wrap>
        <Chip label={`Model: ${st.text}`} bg={st.bg} fg={st.fg} />
        {sentUri ? <Image source={{ uri: sentUri }} accessibilityLabel="Ảnh đã gửi" style={{ width: 56, height: 56, borderRadius: radius.lg, backgroundColor: '#fff' }} resizeMode="contain" /> : null}
      </Row>
      {result.required ? (
        <Row gap={8} wrap>
          <T>Chữ yêu cầu:</T><Han size={30}>{result.required.hanzi}</Han>
          <T color="primary" style={{ fontFamily: type['title-sm'].fontFamily }}>{result.required.pinyin}</T>
          <T color="on-surface-variant">— {result.required.meaning}</T>
        </Row>
      ) : null}
      {result.candidates.length > 0 ? (
        <View style={{ gap: 6 }}>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Model đọc ra (top {result.candidates.length})</T>
          <Row wrap>
            {result.candidates.map((c, i) => {
              const hit = targets.includes(c.char);
              return (
                <View key={c.char + i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.xl, borderWidth: 1, borderColor: hit ? colors.secondary : 'rgba(227,189,191,0.5)', backgroundColor: hit ? 'rgba(130,245,193,0.5)' : colors['surface-container-lowest'] }}>
                  <T v="label-sm" color="on-surface-variant">#{i + 1}</T>
                  <Han size={26}>{c.char}</Han>
                  <T v="label-md" color="on-surface-variant">{(c.confidence * 100).toFixed(1)}%</T>
                  {hit ? <Icon name="check_circle" size={18} color="secondary" /> : null}
                </View>
              );
            })}
          </Row>
          <T v="body-sm">
            {result.rank === 1 ? '✓ Chữ yêu cầu đứng đầu trong dự đoán.' : ''}
            {result.rank !== null && result.rank > 1 ? `~ Chữ yêu cầu đứng thứ ${result.rank} trong top-3.` : ''}
            {result.rank === null && targets.length > 0 && !(result.match?.unsupportedChars.length === targets.length) ? '✗ Chữ yêu cầu không nằm trong top-3.' : ''}
            {result.match && result.match.unsupportedChars.length > 0 ? ` Model chưa hỗ trợ nhận diện chữ: ${result.match.unsupportedChars.join(' ')}.` : ''}
          </T>
        </View>
      ) : null}
      {total !== null ? (
        <View style={{ gap: 6 }}>
          <Row gap={10} wrap style={{ alignItems: 'flex-end' }}>
            <T v="headline-lg" color={tone} style={{ fontSize: 44, lineHeight: 48 }}>{total}</T>
            <T v="title-sm" color="on-surface-variant">/ 100 điểm</T>
            {result.score?.quality !== null && result.score?.quality !== undefined ? <Chip small label={`Mức nhớ đề xuất: ${QUALITY_LABEL[result.score.quality]} (${result.score.quality}/5)`} bg="surface-container-lowest" fg="on-surface" /> : null}
          </Row>
          <ProgressBar pct={total} color={tone === 'on-surface-variant' ? 'outline' : tone} track="surface-container-highest" />
          <T v="label-md" color="on-surface-variant">Nhận diện: {result.score?.recognition ?? '—'}/100 · Hình dạng nét: {result.score?.shape ?? '—'}/100 (điểm tổng là trung bình các thành phần có dữ liệu)</T>
        </View>
      ) : <T color="on-surface-variant">Chưa chấm được điểm cho lần gửi này. {result.message}</T>}
      {result.hints.length > 0 ? (
        <View style={{ gap: 6 }}>
          <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'uppercase' }}>Gợi ý để tăng điểm</T>
          {result.hints.map((h, i) => (
            <Row key={i} gap={8} style={{ alignItems: 'flex-start' }}><Icon name={HINT_ICON[h.kind] ?? 'info'} size={18} color="primary" /><T v="body-sm" style={{ flex: 1 }}>{h.text}</T></Row>
          ))}
        </View>
      ) : null}
      {strokes.length > 0 ? (
        <View style={{ backgroundColor: colors['surface-container-lowest'], borderRadius: radius.lg, padding: 10, gap: 6 }}>
          <T v="label-md" onPress={() => setShowStrokes((v) => !v)}>{showStrokes ? '▾' : '▸'} Chi tiết từng nét — chữ chuẩn {result.analysis?.char} có {result.analysis?.strokeCount ?? strokes.length} nét</T>
          {showStrokes ? (
            <>
              {strokes.map((s) => (
                <Row key={s.index} style={{ justifyContent: 'space-between' }}>
                  <T v="body-sm" style={{ flex: 1 }}>Nét {s.index}: {s.type}, {s.where}</T>
                  <Chip small label={STROKE_STATUS[s.status].text} bg={STROKE_STATUS[s.status].bg} fg={STROKE_STATUS[s.status].fg} />
                </Row>
              ))}
              {order.length > 0 ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Thứ tự nét chuẩn: {order.map((o) => `${o.index}. ${o.type}`).join(' → ')}</T> : null}
            </>
          ) : null}
        </View>
      ) : null}
      {!result.analysis?.available && result.status !== 'no_content' ? <T v="label-sm" color="on-surface-variant" style={{ textTransform: 'none' }}>Chưa có dữ liệu nét của chữ này nên chưa so nét được; điểm chỉ dựa trên nhận diện. Gợi ý nét chỉ mang tính tham khảo.</T> : null}
      <Row wrap>
        {canNext ? <Button iconRight="arrow_forward" label="Câu tiếp theo" disabled={busy} onPress={onNext} /> : null}
        {canNext ? <Button variant="ghost" small label="Tự đánh giá thay vì dùng điểm này" onPress={onManual} /> : null}
        {manual ? <T v="label-md" color="on-surface-variant">Đã chuyển sang tự đánh giá: chọn mức nhớ ở bên dưới.</T> : null}
      </Row>
    </View>
  );
}
