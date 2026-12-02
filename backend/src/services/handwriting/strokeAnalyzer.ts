import { env } from "../../config/env";
import { sanitizeAnalysis, type StrokeAnalysis } from "./strokeAnalysis";

export type { Hint, StrokeAnalysis, StrokeInfo } from "./strokeAnalysis";
export { sanitizeAnalysis } from "./strokeAnalysis";

/**
 * Gọi dịch vụ phân tích nét. KHÔNG ném lỗi: thất bại/timeout trả null để việc nhận diện vẫn hoạt động
 * (chấm điểm khi đó chỉ dựa trên nhận diện).
 */
export async function analyzeStrokes(image: Buffer, mimeType: string, chars: string[]): Promise<StrokeAnalysis | null> {
  if (!env.HANDWRITING_SERVICE_URL || chars.length === 0) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(env.HANDWRITING_TIMEOUT_MS, 6000));
  try {
    const res = await fetch(`${env.HANDWRITING_SERVICE_URL.replace(/\/$/, "")}/analyze?chars=${encodeURIComponent(chars.join(""))}`, {
      method: "POST",
      headers: { "Content-Type": mimeType, ...(env.HANDWRITING_SERVICE_TOKEN ? { Authorization: `Bearer ${env.HANDWRITING_SERVICE_TOKEN}` } : {}) },
      body: new Blob([image], { type: mimeType }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return sanitizeAnalysis(await res.json().catch(() => null));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
