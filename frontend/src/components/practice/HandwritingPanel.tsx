import { useEffect, useRef, useState } from 'react';
import { handwritingApi } from '../../api';
import type { HandwritingResult } from '../../api';
import { ApiError } from '../../lib/api';
import useApi from '../../lib/useApi';
import DrawPad, { DrawPadHandle } from './DrawPad';

const STATUS_LABEL: Record<HandwritingResult['status'], { text: string; tone: string }> = {
  recognized: { text: 'Đã nhận diện', tone: 'bg-secondary-container text-on-secondary-container' },
  low_confidence: { text: 'Độ tin cậy thấp', tone: 'bg-tertiary-container text-on-tertiary-container' },
  unrecognized: { text: 'Không nhận diện được', tone: 'bg-error-container text-on-error-container' },
  no_content: { text: 'Ảnh trống', tone: 'bg-error-container text-on-error-container' },
};

type Source = { kind: 'draw' } | { kind: 'file'; blob: Blob; url: string };

interface PanelProps {
  vocabularyId: string;
  busy?: boolean;
  /** Báo cho khung cha biết đã có điểm chấm của model (true) hay chưa/đã chuyển sang tự đánh giá (false). */
  onGraded?: (graded: boolean) => void;
  /** Lưu điểm chấm và sang câu kế tiếp. attemptId=null khi server không lưu được lịch sử (khi đó dùng quality hiển thị). */
  onNext?: (attemptId: string | null, quality: number | null) => Promise<void> | void;
}

/**
 * Khu luyện viết: vẽ hoặc tải ảnh một chữ, bấm "Chấm điểm" để (1) model nhận diện top-3, (2) so nét với chữ chuẩn,
 * rồi nhận điểm 0-100 kèm gợi ý sửa. Điểm do SERVER tính; có thể bỏ qua để tự đánh giá như trước.
 */
export default function HandwritingPanel({ vocabularyId, busy = false, onGraded, onNext }: PanelProps) {
  const status = useApi(() => handwritingApi.status(), []);
  const pad = useRef<DrawPadHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [hasInk, setHasInk] = useState(false);
  const [source, setSource] = useState<Source>({ kind: 'draw' });
  const [sentUrl, setSentUrl] = useState<string | null>(null); // ảnh đã gửi, để người học xem lại
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<HandwritingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState(false); // chọn tự đánh giá thay vì dùng điểm của hệ thống
  const [fileError, setFileError] = useState<string | null>(null);

  const svc = status.data;
  const ready = Boolean(svc?.configured && svc.available);

  // Đổi câu hỏi: xoá kết quả cũ.
  useEffect(() => {
    resetAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocabularyId]);

  // Thu hồi object URL khi không còn dùng.
  useEffect(() => () => { if (sentUrl) URL.revokeObjectURL(sentUrl); }, [sentUrl]);
  useEffect(() => () => { if (source.kind === 'file') URL.revokeObjectURL(source.url); }, [source]);

  function resetAll() {
    pad.current?.clear();
    setHasInk(false);
    setSource({ kind: 'draw' });
    setSentUrl(null);
    setResult(null);
    setError(null);
    setManual(false);
    setFileError(null);
    if (fileInput.current) fileInput.current.value = '';
  }

  const pickFile = (f: File | undefined) => {
    setFileError(null);
    if (!f || !svc) return;
    if (!svc.acceptedMimeTypes.includes(f.type)) return setFileError('Chỉ nhận ảnh PNG, JPEG hoặc WebP.');
    if (f.size > svc.maxImageBytes) return setFileError(`Ảnh quá lớn (tối đa ${(svc.maxImageBytes / 1_000_000).toFixed(1)} MB).`);
    setSource({ kind: 'file', blob: f, url: URL.createObjectURL(f) });
    setResult(null);
    setError(null);
  };

  const canNext = Boolean(result?.score && result.score.total !== null && result.score.quality !== null);
  useEffect(() => {
    onGraded?.(canNext && !manual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canNext, manual]);

  const canSend = ready && !sending && (source.kind === 'file' || hasInk);

  const send = async () => {
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const blob = source.kind === 'file' ? source.blob : await pad.current?.toBlob();
      if (!blob) throw new ApiError('Hãy viết chữ vào khung hoặc chọn một ảnh trước khi gửi.', 0);
      setSentUrl(URL.createObjectURL(blob));
      setResult(await handwritingApi.recognize(blob, vocabularyId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không gửi được ảnh. Vui lòng thử lại.');
    } finally {
      setSending(false);
    }
  };

  const retryable = result && result.status !== 'recognized';

  return (
    <div className="flex flex-col gap-space-md">
      <div className="inline-flex self-center items-center gap-1 rounded-full bg-surface-container px-3 py-1 font-label-sm text-on-surface-variant">
        <span className="material-symbols-outlined text-[16px]">edit</span> Viết một chữ rồi bấm “Chấm điểm” để model nhận diện và so nét với chữ chuẩn
      </div>

      {source.kind === 'draw' ? (
        <DrawPad ref={pad} resetKey={vocabularyId} onInkChange={setHasInk} />
      ) : (
        <div className="flex flex-col items-center gap-space-sm">
          <img src={source.url} alt="Ảnh chữ viết đã chọn" className="max-h-[260px] max-w-full rounded-2xl bg-surface-container-low object-contain" />
          <button type="button" onClick={resetAll} className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant font-label-md inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[18px]">delete</span> Bỏ ảnh, quay lại vẽ
          </button>
        </div>
      )}

      <section className="rounded-xl border border-outline-variant/40 p-space-md flex flex-col gap-space-sm" aria-label="Nhận diện bằng model">
        <div className="flex items-center gap-2 font-title-sm font-bold text-on-surface">
          <span className="material-symbols-outlined text-[20px] text-primary">smart_toy</span> Chấm điểm bằng model
        </div>

        {status.loading ? (
          <p className="text-on-surface-variant font-body-sm">Đang kiểm tra dịch vụ nhận diện…</p>
        ) : status.error ? (
          <p role="alert" className="text-error font-body-sm">
            Không kiểm tra được dịch vụ nhận diện: {status.error}{' '}
            <button type="button" className="underline" onClick={status.reload}>Thử lại</button>
          </p>
        ) : !svc?.configured ? (
          <p className="text-on-surface-variant font-body-sm">Máy chủ chưa cấu hình dịch vụ nhận diện chữ viết, nên chưa có phân tích từ model. Bạn vẫn có thể tự luyện và tự đối chiếu.</p>
        ) : !svc.available ? (
          <p className="text-on-surface-variant font-body-sm">
            Dịch vụ nhận diện hiện không phản hồi. <button type="button" className="underline" onClick={status.reload}>Kiểm tra lại</button>
          </p>
        ) : (
          <>
            <p className="text-on-surface-variant font-body-sm">Model nhận diện <strong>một chữ Hán mỗi lần</strong> (viết/chọn ảnh một chữ duy nhất). Điểm gồm nhận diện (top-3) và độ khớp nét với chữ chuẩn.</p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={send} disabled={!canSend} className="px-4 py-2 rounded-lg bg-primary-container text-on-primary font-title-sm font-bold disabled:opacity-50 inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[18px]">{sending ? 'hourglass_top' : 'send'}</span> {sending ? 'Đang chấm…' : retryable || error ? 'Chấm lại' : 'Chấm điểm'}
              </button>
              <label className="px-4 py-2 rounded-lg bg-surface-container font-title-sm cursor-pointer inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[18px]">upload</span> Tải ảnh lên
                <input ref={fileInput} type="file" accept={svc.acceptedMimeTypes.join(',')} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
              </label>
              {(result || error) && (
                <button type="button" onClick={resetAll} className="px-3 py-2 rounded-lg text-on-surface-variant font-label-md underline">Làm lại</button>
              )}
            </div>
            {fileError && <p role="alert" className="text-error font-label-md">{fileError}</p>}
            {!canSend && !sending && source.kind === 'draw' && !hasInk && <p className="text-on-surface-variant font-label-sm">Viết một chữ vào khung hoặc tải ảnh lên để gửi.</p>}
          </>
        )}

        {error && <p role="alert" className="text-error font-body-sm">{error}</p>}

        {result && (
          <ResultView
            result={result}
            sentUrl={sentUrl}
            canNext={canNext && !manual}
            manual={manual}
            busy={busy}
            onNext={() => void onNext?.(result.attemptId, result.score?.quality ?? null)}
            onManual={() => setManual(true)}
          />
        )}
      </section>
    </div>
  );
}

const QUALITY_LABEL = ['Chưa viết được', 'Sai nhiều', 'Còn yếu', 'Tạm ổn', 'Tốt', 'Rất tốt'];
const HINT_ICON: Record<string, string> = {
  recognized_ok: 'check_circle', ok: 'check_circle', missing: 'edit_off', partial: 'rule', structure: 'account_tree',
  extra: 'add_circle', frame: 'fit_screen', low_confidence: 'visibility', rank: 'format_list_numbered', mismatch: 'compare_arrows', unsupported: 'info',
};
const STROKE_STATUS: Record<'ok' | 'partial' | 'missing', { text: string; tone: string }> = {
  ok: { text: 'khớp', tone: 'bg-secondary-container text-on-secondary-container' },
  partial: { text: 'chưa sát', tone: 'bg-tertiary-container text-on-tertiary-container' },
  missing: { text: 'thiếu/lệch', tone: 'bg-error-container text-on-error-container' },
};

function ResultView({ result, sentUrl, canNext, manual, busy, onNext, onManual }: { result: HandwritingResult; sentUrl: string | null; canNext: boolean; manual: boolean; busy: boolean; onNext: () => void; onManual: () => void }) {
  const targets = result.match?.targetChars ?? [];
  const total = result.score?.total ?? null;
  const tone = total === null ? 'text-on-surface-variant' : total >= 70 ? 'text-secondary' : total >= 40 ? 'text-tertiary' : 'text-error';
  const bar = total === null ? 'bg-surface-container-highest' : total >= 70 ? 'bg-secondary' : total >= 40 ? 'bg-tertiary' : 'bg-error';
  const strokes = result.analysis?.available ? result.analysis.strokes ?? [] : [];
  const order = result.analysis?.available ? result.analysis.order ?? [] : [];

  return (
    <div className="rounded-xl bg-surface-container-low p-space-md flex flex-col gap-space-md" aria-live="polite">
      <div className="flex items-center gap-3 flex-wrap">
        <span className={`px-2.5 py-1 rounded-full font-label-sm font-bold ${STATUS_LABEL[result.status].tone}`}>Model: {STATUS_LABEL[result.status].text}</span>
        {sentUrl && <img src={sentUrl} alt="Ảnh đã gửi" className="h-14 w-auto rounded-lg bg-white border border-outline-variant/40" />}
      </div>

      {result.required && (
        <p className="font-body-md text-on-surface">
          Chữ yêu cầu: <strong className="font-display-character text-[30px] align-middle">{result.required.hanzi}</strong>{' '}
          <span className="text-primary font-bold">{result.required.pinyin}</span> <span className="text-on-surface-variant">— {result.required.meaning}</span>
        </p>
      )}

      {result.candidates.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">Model đọc ra (top {result.candidates.length})</span>
          <ol className="flex flex-wrap gap-2">
            {result.candidates.map((c, i) => {
              const hit = targets.includes(c.char);
              return (
                <li key={c.char + i} className={`flex items-center gap-2 rounded-xl px-3 py-1.5 border ${hit ? 'border-secondary bg-secondary-container/50' : 'border-outline-variant/40 bg-surface-container-lowest'}`}>
                  <span className="font-label-sm text-on-surface-variant">#{i + 1}</span>
                  <span className="font-display-character text-[26px] leading-none">{c.char}</span>
                  <span className="font-label-md text-on-surface-variant">{(c.confidence * 100).toFixed(1)}%</span>
                  {hit && <span className="material-symbols-outlined text-[18px] text-secondary" title="Đúng chữ yêu cầu">check_circle</span>}
                </li>
              );
            })}
          </ol>
          <p className="font-body-sm text-on-surface">
            {result.rank === 1 && '✓ Chữ yêu cầu đứng đầu trong dự đoán.'}
            {result.rank !== null && result.rank > 1 && `~ Chữ yêu cầu đứng thứ ${result.rank} trong top-3.`}
            {result.rank === null && targets.length > 0 && !(result.match?.unsupportedChars.length === targets.length) && '✗ Chữ yêu cầu không nằm trong top-3.'}
            {result.match && result.match.unsupportedChars.length > 0 && ` Model chưa hỗ trợ nhận diện chữ: ${result.match.unsupportedChars.join(' ')}.`}
          </p>
        </div>
      )}

      {total !== null ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-end gap-3 flex-wrap">
            <span className={`font-headline-lg text-[44px] leading-none font-bold ${tone}`}>{total}</span>
            <span className="font-title-sm text-on-surface-variant mb-1">/ 100 điểm</span>
            {result.score?.quality !== null && result.score?.quality !== undefined && (
              <span className="mb-1 px-2.5 py-0.5 rounded-full bg-surface-container-lowest font-label-sm font-bold">Mức nhớ đề xuất: {QUALITY_LABEL[result.score.quality]} ({result.score.quality}/5)</span>
            )}
          </div>
          <div className="h-2 rounded-full bg-surface-container-highest overflow-hidden"><div className={`h-full rounded-full ${bar}`} style={{ width: `${total}%` }}></div></div>
          <p className="font-label-md text-on-surface-variant">
            Nhận diện: {result.score?.recognition ?? '—'}/100 · Hình dạng nét: {result.score?.shape ?? '—'}/100 (điểm tổng là trung bình các thành phần có dữ liệu)
          </p>
        </div>
      ) : (
        <p className="font-body-md text-on-surface-variant">Chưa chấm được điểm cho lần gửi này. {result.message}</p>
      )}

      {result.hints.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">Gợi ý để tăng điểm</span>
          <ul className="flex flex-col gap-1.5">
            {result.hints.map((h, i) => (
              <li key={i} className="flex items-start gap-2 font-body-sm text-on-surface">
                <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">{HINT_ICON[h.kind] ?? 'info'}</span>
                <span>{h.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {strokes.length > 0 && (
        <details className="rounded-lg bg-surface-container-lowest px-3 py-2">
          <summary className="cursor-pointer font-label-md font-bold text-on-surface">Chi tiết từng nét — chữ chuẩn {result.analysis?.char} có {result.analysis?.strokeCount ?? strokes.length} nét</summary>
          <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {strokes.map((st) => (
              <li key={st.index} className="flex items-center justify-between gap-2 font-body-sm">
                <span>Nét {st.index}: {st.type}, {st.where}</span>
                <span className={`px-2 py-0.5 rounded-full font-label-sm font-bold ${STROKE_STATUS[st.status].tone}`}>{STROKE_STATUS[st.status].text}</span>
              </li>
            ))}
          </ul>
          {order.length > 0 && <p className="mt-2 font-label-sm text-on-surface-variant">Thứ tự nét chuẩn: {order.map((o) => `${o.index}. ${o.type}`).join(' → ')}</p>}
        </details>
      )}
      {!result.analysis?.available && result.status !== 'no_content' && (
        <p className="font-label-sm text-on-surface-variant">Chưa có dữ liệu nét của chữ này nên chưa so nét được; điểm chỉ dựa trên nhận diện. Gợi ý nét chỉ mang tính tham khảo.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {canNext && (
          <button type="button" onClick={onNext} disabled={busy} className="px-5 py-2.5 rounded-lg bg-primary-container text-on-primary font-title-sm font-bold shadow-[0_4px_14px_rgba(190,18,60,0.3)] disabled:opacity-50 inline-flex items-center gap-2">
            <span>Câu tiếp theo</span><span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </button>
        )}
        {canNext && (
          <button type="button" onClick={onManual} className="px-3 py-2 rounded-lg text-on-surface-variant font-label-md underline">
            Tự đánh giá thay vì dùng điểm này
          </button>
        )}
        {manual && <span className="font-label-md text-on-surface-variant">Đã chuyển sang tự đánh giá: chọn mức nhớ ở bên dưới.</span>}
      </div>
    </div>
  );
}
