// Kiểu và bộ lọc thuần (không phụ thuộc cấu hình/mạng) cho kết quả so sánh nét từ dịch vụ /analyze.

/** Một nét của chữ chuẩn so với nét viết. status: ok | partial | missing. */
export interface StrokeInfo {
  index: number;
  type: string;
  status: "ok" | "partial" | "missing";
  coverage: number;
  where: string;
}
export interface Hint {
  kind: string;
  text: string;
}
/** Kết quả so sánh nét viết với chữ chuẩn (dịch vụ Python /analyze, tách riêng khỏi nhận diện). */
export interface StrokeAnalysis {
  available: boolean;
  reason?: string;
  char?: string;
  strokeCount?: number;
  coverage?: number;
  precision?: number;
  shapeScore?: number;
  strokes?: StrokeInfo[];
  order?: { index: number; type: string }[];
  hints?: Hint[];
}

const num = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const str = (v: unknown, max = 200): string => (typeof v === "string" ? v.slice(0, max) : "");

/** Chỉ giữ các trường đã biết, giới hạn độ dài/số lượng: không tin dữ liệu từ dịch vụ ngoài. */
export function sanitizeAnalysis(raw: unknown): StrokeAnalysis | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.available !== true) return { available: false, reason: str(r.reason, 40) || "unavailable" };
  const strokes = (Array.isArray(r.strokes) ? r.strokes : []).slice(0, 40).flatMap((x): StrokeInfo[] => {
    const s = x as Record<string, unknown>;
    const status = s.status === "ok" || s.status === "partial" || s.status === "missing" ? s.status : null;
    const index = num(s.index, 1, 99);
    const coverage = num(s.coverage, 0, 1);
    return status && index !== undefined && coverage !== undefined ? [{ index, type: str(s.type, 20), status, coverage, where: str(s.where, 40) }] : [];
  });
  const hints = (Array.isArray(r.hints) ? r.hints : []).slice(0, 6).flatMap((x): Hint[] => {
    const h = x as Record<string, unknown>;
    return str(h.text) ? [{ kind: str(h.kind, 20), text: str(h.text) }] : [];
  });
  const order = (Array.isArray(r.order) ? r.order : []).slice(0, 40).flatMap((x) => {
    const o = x as Record<string, unknown>;
    const index = num(o.index, 1, 99);
    return index !== undefined ? [{ index, type: str(o.type, 20) }] : [];
  });
  const shapeScore = num(r.shape_score, 0, 100);
  if (shapeScore === undefined) return { available: false, reason: "invalid_response" };
  return { available: true, char: str(r.char, 4), strokeCount: num(r.stroke_count, 0, 99), coverage: num(r.coverage, 0, 1), precision: num(r.precision, 0, 1), shapeScore: Math.round(shapeScore), strokes, order, hints };
}
