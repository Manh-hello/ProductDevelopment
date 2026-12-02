// Chấm điểm là hàm thuần; env chỉ được nạp vì strokeAnalyzer import cấu hình (không gọi mạng/DB).
process.env.DATABASE_URL = "mysql://u:p@localhost:3306/x";
process.env.JWT_SECRET = "test";

import test from "node:test";
import assert from "node:assert/strict";
import { qualityFromScore, scoreAttempt, type ScoreInput } from "../src/services/handwritingScore";
import { sanitizeAnalysis } from "../src/services/handwriting/strokeAnalysis";

const base: ScoreInput = { status: "recognized", candidates: [], targetChars: ["对"], unsupportedChars: [], minConfidence: 0.5, analysis: null };
const shape = (n: number) => ({ available: true as const, shapeScore: n, hints: [{ kind: "missing", text: "Nét thứ 2 có vẻ thiếu." }] });

test("qualityFromScore: các mốc ranh giới", () => {
  assert.deepEqual([100, 85, 84, 70, 69, 55, 54, 35, 34, 15, 14, 0].map(qualityFromScore), [5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0]);
});

test("hạng 1 tự tin + hình dạng tốt -> điểm cao, quality 5", () => {
  const r = scoreAttempt({ ...base, candidates: [{ char: "对", confidence: 0.9 }, { char: "四", confidence: 0.05 }], analysis: shape(90) });
  assert.equal(r.rank, 1); assert.equal(r.recognition, 100); assert.equal(r.shape, 90); assert.equal(r.total, 95); assert.equal(r.quality, 5);
  assert.ok(r.hints.some((h) => h.kind === "recognized_ok") && r.hints.some((h) => h.kind === "missing"));
});

test("hạng 1 nhưng dưới ngưỡng -> 85 và gợi ý viết rõ hơn", () => {
  const r = scoreAttempt({ ...base, status: "low_confidence", candidates: [{ char: "对", confidence: 0.3 }] });
  assert.equal(r.recognition, 85); assert.equal(r.total, 85); assert.ok(r.hints.some((h) => h.kind === "low_confidence"));
});

test("chữ yêu cầu ở hạng 2 và 3", () => {
  const c = [{ char: "四", confidence: 0.5 }, { char: "对", confidence: 0.2 }, { char: "国", confidence: 0.1 }];
  assert.deepEqual([scoreAttempt({ ...base, candidates: c }).rank, scoreAttempt({ ...base, candidates: c }).recognition], [2, 70]);
  assert.deepEqual([scoreAttempt({ ...base, candidates: [c[0], c[2], c[1]] }).rank, scoreAttempt({ ...base, candidates: [c[0], c[2], c[1]] }).recognition], [3, 55]);
});

test("không nằm trong top-3 -> 15 điểm nhận diện, gợi ý chữ model đọc ra", () => {
  const r = scoreAttempt({ ...base, status: "recognized", candidates: [{ char: "国", confidence: 0.6 }, { char: "四", confidence: 0.1 }, { char: "别", confidence: 0.1 }], analysis: shape(40) });
  assert.equal(r.rank, null); assert.equal(r.recognition, 15); assert.equal(r.total, 28); assert.equal(r.quality, 1);
  assert.match(r.hints[0].text, /国/);
});

test("từ nhiều chữ: chữ nào trong từ nằm trong top-3 đều tính", () => {
  const r = scoreAttempt({ ...base, targetChars: ["学", "校"], candidates: [{ char: "校", confidence: 0.8 }] });
  assert.equal(r.rank, 1); assert.equal(r.total, 100);
});

test("model không hỗ trợ chữ yêu cầu -> chỉ chấm theo hình dạng", () => {
  const r = scoreAttempt({ ...base, unsupportedChars: ["对"], candidates: [{ char: "国", confidence: 0.6 }], analysis: shape(80) });
  assert.equal(r.recognition, null); assert.equal(r.total, 80); assert.equal(r.rank, null); assert.ok(r.hints.some((h) => h.kind === "unsupported"));
});

test("không có cả nhận diện lẫn so sánh nét -> không chấm (total/quality null)", () => {
  const r = scoreAttempt({ ...base, unsupportedChars: ["对"], candidates: [{ char: "国", confidence: 0.6 }] });
  assert.equal(r.total, null); assert.equal(r.quality, null);
});

test("ảnh trống -> không chấm", () => {
  const r = scoreAttempt({ ...base, status: "no_content", candidates: [], analysis: shape(90) });
  assert.equal(r.total, null); assert.equal(r.quality, null); assert.deepEqual(r.hints, []);
});

test("sanitizeAnalysis: bỏ dữ liệu sai, giới hạn kích thước, không tin trường lạ", () => {
  assert.equal(sanitizeAnalysis(null), null);
  assert.deepEqual(sanitizeAnalysis({ available: false, reason: "blank" }), { available: false, reason: "blank" });
  assert.equal(sanitizeAnalysis({ available: true, shape_score: "x" })?.available, false);
  const a = sanitizeAnalysis({ available: true, char: "对", shape_score: 250.4, coverage: 2, strokes: [{ index: 1, type: "ngang", status: "ok", coverage: 0.9, where: "giữa" }, { index: 2, status: "lạ", coverage: 1 }], hints: [{ kind: "x", text: "a".repeat(999) }, { kind: "y" }], evil: "<script>" });
  assert.equal(a?.available, true); assert.equal(a?.shapeScore, 100); assert.equal(a?.coverage, 1);
  assert.equal(a?.strokes?.length, 1); assert.equal(a?.hints?.length, 1); assert.equal(a?.hints?.[0].text.length, 200);
  assert.ok(!("evil" in (a as object)));
});
