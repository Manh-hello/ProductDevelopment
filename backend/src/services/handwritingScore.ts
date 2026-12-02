import type { Hint, StrokeAnalysis } from "./handwriting/strokeAnalysis";

export interface ScoreCandidate {
  char: string;
  confidence: number;
}

export interface ScoreInput {
  status: "recognized" | "low_confidence" | "unrecognized" | "no_content";
  /** Top dự đoán của model, giảm dần theo độ tin cậy. */
  candidates: ScoreCandidate[];
  /** Các chữ của từ đang luyện. */
  targetChars: string[];
  /** Chữ của từ mà model KHÔNG nhận diện được (ngoài tập lớp). */
  unsupportedChars: string[];
  minConfidence: number;
  analysis: StrokeAnalysis | null;
}

export interface ScoreResult {
  /** Điểm tổng 0-100; null nếu không chấm được (ảnh trống, hoặc không có cả nhận diện lẫn so sánh nét). */
  total: number | null;
  /** Điểm nhận diện theo thứ hạng của chữ yêu cầu trong top-3; null nếu model không hỗ trợ chữ đó. */
  recognition: number | null;
  /** Điểm hình dạng nét so với chữ chuẩn; null nếu chưa có dữ liệu nét. */
  shape: number | null;
  /** Mức SM-2 0-5 suy ra từ điểm tổng. */
  quality: number | null;
  /** Thứ hạng (1-3) của chữ yêu cầu trong top-3; null nếu không nằm trong top-3. */
  rank: number | null;
  hints: Hint[];
}

/** Ánh xạ điểm 0-100 sang mức tự đánh giá SM-2 0-5 (>=3 là nhớ được). */
export function qualityFromScore(total: number): number {
  if (total >= 85) return 5;
  if (total >= 70) return 4;
  if (total >= 55) return 3;
  if (total >= 35) return 2;
  if (total >= 15) return 1;
  return 0;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Chấm một lần viết = TRUNG BÌNH của hai thành phần có sẵn:
 *  - nhận diện: chữ yêu cầu đứng hạng 1 (100, hoặc 85 nếu model chưa chắc) / hạng 2 (70) / hạng 3 (55) / ngoài top-3 (15);
 *  - hình dạng: độ khớp nét với chữ chuẩn (dịch vụ /analyze).
 * Thiếu một thành phần thì dùng thành phần còn lại. Hàm thuần, không gọi mạng/DB.
 */
export function scoreAttempt(i: ScoreInput): ScoreResult {
  const targets = new Set(i.targetChars);
  const supported = i.targetChars.some((c) => !i.unsupportedChars.includes(c));
  const top3 = i.candidates.slice(0, 3);
  const idx = top3.findIndex((c) => targets.has(c.char));
  const rank = idx >= 0 ? idx + 1 : null;
  const hints: Hint[] = [];

  if (i.status === "no_content") return { total: null, recognition: null, shape: null, quality: null, rank: null, hints };

  let recognition: number | null = null;
  if (targets.size > 0 && supported && top3.length > 0) {
    if (rank === 1) {
      const ok = top3[0].confidence >= i.minConfidence;
      recognition = ok ? 100 : 85;
      hints.push(ok ? { kind: "recognized_ok", text: "Model nhận ra đúng chữ yêu cầu." }
                    : { kind: "low_confidence", text: `Model đoán đúng chữ nhưng chưa chắc chắn (${pct(top3[0].confidence)}): hãy viết to, rõ nét hơn.` });
    } else if (rank === 2 || rank === 3) {
      recognition = rank === 2 ? 70 : 55;
      hints.push({ kind: "rank", text: `Chữ yêu cầu chỉ đứng thứ ${rank} trong 3 dự đoán: một số nét chưa đủ rõ để model chắc chắn.` });
    } else {
      recognition = 15;
      hints.push({ kind: "mismatch", text: `Model đọc chữ của bạn giống "${top3[0].char}" (${pct(top3[0].confidence)}) hơn chữ yêu cầu: hãy so lại các nét khác nhau giữa hai chữ.` });
    }
  } else if (targets.size > 0 && !supported) {
    hints.push({ kind: "unsupported", text: "Model chưa hỗ trợ nhận diện chữ này: điểm chỉ dựa trên việc so sánh nét với chữ chuẩn." });
  }

  const shape = i.analysis?.available && typeof i.analysis.shapeScore === "number" ? i.analysis.shapeScore : null;
  if (i.analysis?.available && i.analysis.hints) hints.push(...i.analysis.hints);

  const parts = [recognition, shape].filter((v): v is number => v !== null);
  const total = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  return { total, recognition, shape, quality: total === null ? null : qualityFromScore(total), rank, hints: hints.slice(0, 8) };
}
