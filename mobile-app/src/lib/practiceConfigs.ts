/**
 * Cấu hình các bài luyện tập — dịch trực tiếp từ frontend/src/pages/*Page.tsx (makePracticePage).
 * Tất cả dùng chung một engine (PracticeRunner); chỉ khác sessionType / exerciseTypes / số câu.
 */
export interface PracticeConfig {
  sessionType: 'mixed' | 'daily_review' | 'practice';
  exerciseTypes: string[];
  badge: string;
  title: string;
  defaultSize: number;
  /** `saved`: luyện từ các câu đã lưu (có bản dịch) của bạn. */
  sentenceSource?: 'saved';
  /** Trang kết quả: review dùng bố cục "ôn tập" (có dự báo 7 ngày). */
  result: 'practice' | 'review';
  /** Khu vực của bài: quyết định nơi quay về khi thoát (giống sectionHome ở website). */
  area: 'practice' | 'sentences';
}

export const PRACTICE_CONFIGS = {
  quiz: { sessionType: 'practice', exerciseTypes: ['QUIZ'], badge: 'Trắc nghiệm', title: 'Trắc Nghiệm Thuận (Hán Tự → Nghĩa)', defaultSize: 10, result: 'practice', area: 'practice' },
  'reverse-quiz': { sessionType: 'practice', exerciseTypes: ['REVERSE_QUIZ'], badge: 'Active Recall', title: 'Trắc Nghiệm Ngược (Nghĩa → Hán Tự)', defaultSize: 10, result: 'practice', area: 'practice' },
  pinyin: { sessionType: 'practice', exerciseTypes: ['PINYIN'], badge: 'Pinyin & Thanh điệu', title: 'Chọn Pinyin chuẩn xác', defaultSize: 10, result: 'practice', area: 'practice' },
  listening: { sessionType: 'practice', exerciseTypes: ['LISTENING'], badge: 'Luyện nghe', title: 'Nghe Và Chọn Hán Tự', defaultSize: 10, result: 'practice', area: 'practice' },
  dictation: { sessionType: 'practice', exerciseTypes: ['DICTATION'], badge: 'Chính tả', title: 'Chép Chính Tả (Nghe → Gõ)', defaultSize: 10, result: 'practice', area: 'practice' },
  writing: { sessionType: 'practice', exerciseTypes: ['WRITING'], badge: 'Luyện viết', title: 'Viết Chữ Hán Theo Nghĩa', defaultSize: 10, result: 'practice', area: 'practice' },
  multi: {
    sessionType: 'mixed',
    exerciseTypes: ['QUIZ', 'REVERSE_QUIZ', 'PINYIN', 'LISTENING', 'FILL_BLANK', 'SENTENCE_ORDER', 'DICTATION'],
    badge: 'Mixing Engine 20/50/30', title: 'Luyện Tập Đa Chiều', defaultSize: 20, result: 'practice', area: 'practice',
  },
  set: { sessionType: 'practice', exerciseTypes: ['QUIZ', 'REVERSE_QUIZ', 'PINYIN'], badge: 'Luyện tập', title: 'Luyện Tập Theo Bộ Từ', defaultSize: 15, result: 'practice', area: 'practice' },
  review: { sessionType: 'daily_review', exerciseTypes: ['FLASHCARD'], badge: 'Ôn Tập SRS Hôm Nay', title: 'Thẻ Ghi Nhớ (Again / Hard / Good / Easy)', defaultSize: 20, result: 'review', area: 'practice' },
  learn: { sessionType: 'practice', exerciseTypes: ['FLASHCARD'], badge: 'Học từ mới', title: 'Học Bộ Từ Vựng (Thẻ Ghi Nhớ)', defaultSize: 20, result: 'practice', area: 'practice' },
  speaking: { sessionType: 'practice', exerciseTypes: ['SPEAKING'], badge: 'Luyện nói', title: 'Đọc To Và Tự Đánh Giá Phát Âm', defaultSize: 8, result: 'practice', area: 'practice' },
  'sentence-order': { sessionType: 'practice', exerciseTypes: ['SENTENCE_ORDER'], badge: 'Ngữ pháp', title: 'Sắp Xếp Câu', defaultSize: 10, result: 'practice', area: 'sentences' },
  'fill-blank': { sessionType: 'practice', exerciseTypes: ['FILL_BLANK'], badge: 'Ngữ cảnh', title: 'Điền Vào Chỗ Trống', defaultSize: 10, result: 'practice', area: 'sentences' },
  translation: { sessionType: 'practice', exerciseTypes: ['TRANSLATION'], badge: 'Dịch câu', title: 'Dịch Câu Trung → Việt', defaultSize: 10, result: 'practice', area: 'sentences' },
  'translation-hub': { sessionType: 'practice', exerciseTypes: ['TRANSLATION_HUB'], badge: 'Dịch câu', title: 'Dịch Câu Việt → Trung', defaultSize: 10, result: 'practice', area: 'sentences' },
  'sentence-creation': { sessionType: 'practice', exerciseTypes: ['SENTENCE_CREATION'], badge: 'Đặt câu', title: 'Luyện Tạo Câu Với Từ Vựng', defaultSize: 5, result: 'practice', area: 'sentences' },
  'saved-sentences': {
    sessionType: 'practice', sentenceSource: 'saved', exerciseTypes: ['FILL_BLANK', 'SENTENCE_ORDER', 'TRANSLATION', 'TRANSLATION_HUB'],
    badge: 'Câu đã lưu', title: 'Luyện Từ Câu Đã Lưu', defaultSize: 10, result: 'practice', area: 'sentences',
  },
} satisfies Record<string, PracticeConfig>;

export type PracticeKind = keyof typeof PRACTICE_CONFIGS;
