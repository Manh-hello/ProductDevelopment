import { del, get, patch, post, postBlob, put } from '../lib/api';
import type {
  Achievement, AnswerResult, DailyActivity, DailyChallenge, DashboardSummary, NotificationList, Question, ReviewForecast,
  SessionCompletion, SessionSummary, SkillScore, StartedSession, StatisticsOverview, User, UserSentence, UserVocabulary,
  UserVocabularyList, Vocabulary, VocabularyProgress, WeakWord, AppNotification, Example,
  GenerateSentencesResult, SentenceMode, UsedWord, WordLookupResult,
} from '../lib/types';

export const authApi = {
  login: (email: string, password: string) => post<{ user: User; token: string }>('/auth/login', { email, password }),
  register: (body: { name: string; email: string; password: string; dailyGoal?: number; level?: string }) =>
    post<{ user: User; token: string }>('/auth/register', body),
  me: () => get<User>('/auth/me'),
  updateMe: (body: { displayName?: string; avatarUrl?: string | null; dailyGoal?: number; settings?: Record<string, string | number | boolean | null> }) =>
    put<User>('/auth/me', body),
  changePassword: (currentPassword: string, newPassword: string) => put<{ changed: boolean }>('/auth/password', { currentPassword, newPassword }),
  deleteAccount: (password: string) => del<{ deleted: boolean }>('/auth/me', { password }),
  exportData: () => get<unknown>('/auth/export'),
  /** Luôn thành công (200) dù email có đăng ký hay không; 503 nếu server chưa cấu hình email. */
  forgotPassword: (email: string) => post<{ requested: boolean }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, newPassword: string) => post<{ reset: boolean }>('/auth/reset-password', { token, newPassword }),
};

export interface NewVocabularyInput {
  hanzi: string;
  pinyin: string;
  meaning: string;
  level?: string;
  partOfSpeech?: string;
  notes?: string;
  examples?: Example[];
  tags?: string[];
  addToMyList?: boolean;
  initialStage?: 'new' | 'learning' | 'familiar';
  reviewNow?: boolean;
}

export const vocabularyApi = {
  get: (id: string) => get<Vocabulary>(`/vocabularies/${id}`),
  progress: (id: string) => get<VocabularyProgress>(`/vocabularies/${id}/progress`),
  create: (body: NewVocabularyInput) => post<Vocabulary & { userVocabulary: UserVocabulary | null }>('/vocabularies', body),
  update: (id: string, body: Partial<Omit<NewVocabularyInput, 'addToMyList' | 'initialStage' | 'reviewNow'>>) => put<Vocabulary>(`/vocabularies/${id}`, body),
  lookup: (q: string) => get<{ items: (Vocabulary & { inMyList: boolean })[]; exactMatch: boolean }>('/vocabularies/lookup', { q }),
  /** Gợi ý dữ liệu từ bằng AI. Chỉ trả gợi ý, KHÔNG ghi database. */
  aiLookup: (body: { text: string; focus?: 'all' | 'examples'; avoidSentences?: string[]; force?: boolean }) => post<WordLookupResult>('/vocabularies/ai-lookup', body),
  tags: () => get<{ id: string; name: string }[]>('/tags'),
};

export const myWordsApi = {
  list: (q: { filter?: string; search?: string; page?: number; limit?: number } = {}) => get<UserVocabularyList>('/user-vocabularies', q),
  add: (vocabularyId: string) => post<UserVocabulary>(`/user-vocabularies/${vocabularyId}`),
  update: (vocabularyId: string, body: { note?: string | null; mnemonic?: string | null; resetProgress?: boolean }) =>
    patch<UserVocabulary>(`/user-vocabularies/${vocabularyId}`, body),
  remove: (vocabularyId: string) => del<{ vocabularyId: string }>(`/user-vocabularies/${vocabularyId}`),
};

export const practiceApi = {
  start: (body: { sessionType?: 'mixed' | 'daily_review' | 'practice'; sessionSize?: number; exerciseTypes?: string[]; sentenceSource?: 'saved'; scope?: CatalogScope }) =>
    post<StartedSession>('/practice/sessions', body),
  answer: (
    sessionId: string,
    body: { vocabularyId: string; exerciseType: string; selectedAnswer?: string; exampleId?: string; quality?: number; handwritingAttemptId?: string; responseTimeMs?: number }
  ) => post<AnswerResult>(`/practice/sessions/${sessionId}/answers`, body),
  complete: (sessionId: string) => put<SessionCompletion>(`/practice/sessions/${sessionId}/complete`),
  summary: (sessionId: string) => get<SessionSummary>(`/practice/sessions/${sessionId}`),
};

export const dashboardApi = {
  summary: () => get<DashboardSummary>('/dashboard/summary'),
  weakWords: () => get<WeakWord[]>('/dashboard/weak-words'),
  weekly: () => get<DailyActivity[]>('/dashboard/weekly-activity'),
  skills: () => get<SkillScore[]>('/dashboard/skills'),
  growth: () => get<{ series: { date: string; added: number; total: number }[]; addedInRange: number }>('/dashboard/vocabulary-growth'),
  challenge: () => get<DailyChallenge>('/dashboard/daily-challenge'),
  claimChallenge: () => post<{ xpAwarded: number }>('/dashboard/daily-challenge/claim'),
  forecast: () => get<ReviewForecast>('/dashboard/review-forecast'),
};

export type PinyinStyle = 'word' | 'sentence';

export const pinyinApi = {
  /** Hán tự / Pinyin số thanh (lao3shi1) → Pinyin có dấu (lǎoshī). */
  convert: (text: string, style: PinyinStyle = 'word') =>
    post<{ input: string; pinyin: string; hadHanzi: boolean; hadToneNumbers: boolean }>('/pinyin/convert', { text, style }),
};

/** Một "bộ từ": theo cấp độ HSK ("HSK 1"), chủ đề (tên tag) hoặc trình độ người học. */
export interface CatalogScope {
  level?: string;
  topic?: string;
  band?: 'beginner' | 'intermediate' | 'advanced';
}

export interface CatalogLevel { level: string; number: number; band: CatalogScope['band'] | null; total: number; learned: number | null }
export interface CatalogBand { key: NonNullable<CatalogScope['band']>; label: string; description: string; levels: string[]; total: number; learned: number | null }
export interface CatalogTopic { name: string; icon: string; total: number; learned: number | null }
export interface CatalogOverview { totalWords: number; levels: CatalogLevel[]; bands: CatalogBand[]; topics: CatalogTopic[]; authenticated: boolean }
export interface CatalogWord extends Vocabulary { inMyList: boolean | null }
export interface RelatedWord { word: string; pinyin?: string; note?: string }
export interface Collocation { phrase: string; pinyin?: string; meaning?: string }
/** Chi tiết một từ: gồm các trường AI làm giàu (null nếu chưa chạy `npm run prisma:enrich`). */
export interface CatalogWordDetail extends CatalogWord {
  hanViet?: string | null;
  traditional?: string | null;
  measureWord?: string | null;
  usage?: string | null;
  synonyms?: RelatedWord[] | null;
  antonyms?: RelatedWord[] | null;
  collocations?: Collocation[] | null;
  examples: (CatalogWord['examples'][number] & { explanation?: string | null })[];
}
export interface CatalogWordList {
  items: CatalogWord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
export interface EnrollResult { added: number; totalInScope: number; inMyList: number; remaining: number }

export const catalogApi = {
  /** Công khai: số từ theo cấp độ / chủ đề / trình độ (kèm tiến độ nếu đã đăng nhập). */
  overview: () => get<CatalogOverview>('/catalog/overview'),
  words: (q: CatalogScope & { search?: string; page?: number; limit?: number }) => get<CatalogWordList>('/catalog/words', { ...q }),
  /** Chi tiết một từ (đủ câu ví dụ, ghi chú). */
  word: (id: string) => get<CatalogWordDetail>(`/catalog/words/${id}`),
  /** "Học bộ này": thêm tối đa `limit` từ chưa có của bộ vào danh sách học. */
  enroll: (body: CatalogScope & { limit?: number }) => post<EnrollResult>('/catalog/enroll', body),
};

export const statsApi = { overview: (range: string) => get<StatisticsOverview>('/statistics/overview', { range }) };
export const achievementsApi = { list: () => get<Achievement[]>('/achievements') };

export const notificationsApi = {
  list: (q: { category?: string; unread?: boolean; limit?: number } = {}) => get<NotificationList>('/notifications', { ...q, unread: q.unread ? 'true' : undefined }),
  markRead: (id: string) => patch<AppNotification>(`/notifications/${id}/read`),
  markAllRead: (category?: string) => post<{ updated: number }>(`/notifications/read-all${category ? `?category=${category}` : ''}`),
  remove: (id: string) => del<{ id: string }>(`/notifications/${id}`),
};

export const sentencesApi = {
  list: (vocabularyId?: string) => get<UserSentence[]>('/user-sentences', { vocabularyId }),
  create: (body: {
    vocabularyId: string; sentence: string; pinyin?: string;
    translation?: string; explanation?: string; topic?: string; level?: string;
    source?: 'manual' | 'ai' | 'existing'; usedWords?: Pick<UsedWord, 'vocabularyId' | 'role'>[];
  }) => post<UserSentence>('/user-sentences', body),
  /** Xem trước câu sinh từ vốn từ của bạn. KHÔNG ghi database - dùng `create` để lưu. */
  generate: (body: {
    mode: SentenceMode; count?: number; vocabularyId?: string; vocabularyIds?: string[]; topic?: string; level?: string;
  }) => post<GenerateSentencesResult>('/user-sentences/generate', body),
  remove: (id: string) => del<{ id: string }>(`/user-sentences/${id}`),
};

export type { Question };

// ---------- Nhận diện chữ viết ----------
export type HandwritingStatus = 'recognized' | 'low_confidence' | 'unrecognized' | 'no_content';
export interface HandwritingServiceStatus {
  configured: boolean;
  available: boolean;
  provider: string | null;
  minConfidence: number;
  maxImageBytes: number;
  acceptedMimeTypes: string[];
  analysisSupported: boolean;
}
export interface HandwritingHint {
  kind: string;
  text: string;
}
export interface HandwritingStroke {
  index: number;
  type: string;
  status: 'ok' | 'partial' | 'missing';
  coverage: number;
  where: string;
}
export interface HandwritingResult {
  /** null nếu server không lưu được lịch sử (lỗi DB thoáng qua): khi đó vẫn dùng được điểm hiển thị. */
  attemptId: string | null;
  status: HandwritingStatus;
  message: string;
  predicted: { char: string; confidence: number } | null;
  candidates: { char: string; confidence: number }[];
  minConfidence: number;
  match: { targetChars: string[]; unsupportedChars: string[]; matchesTarget: boolean | null } | null;
  /** Chữ yêu cầu (lộ sau khi đã gửi bài). */
  required: { hanzi: string; pinyin: string; meaning: string } | null;
  /** Hạng (1-3) của chữ yêu cầu trong top-3; null nếu không nằm trong top-3. */
  rank: number | null;
  /** Điểm tổng 0-100 = trung bình điểm nhận diện và điểm hình dạng nét; quality = mức SM-2 0-5 suy ra từ điểm. */
  score: { total: number | null; recognition: number | null; shape: number | null; quality: number | null } | null;
  hints: HandwritingHint[];
  /** So sánh nét với chữ chuẩn (dịch vụ /analyze); null/available=false nếu chưa có dữ liệu nét. */
  analysis: { available: boolean; reason?: string; char?: string; strokeCount?: number; coverage?: number; precision?: number; strokes?: HandwritingStroke[]; order?: { index: number; type: string }[] } | null;
  analysisSupported: boolean;
}
export const handwritingApi = {
  status: () => get<HandwritingServiceStatus>('/handwriting/status'),
  recognize: (image: Blob, vocabularyId?: string) => postBlob<HandwritingResult>('/handwriting/recognize', image, { vocabularyId }),
};
