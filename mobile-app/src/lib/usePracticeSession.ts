import { useCallback, useEffect, useRef, useState } from 'react';
import { practiceApi } from '../api';
import { errorMessage } from '../api/client';
import type { AnswerResult, CatalogScope, Question, SessionCompletion, StartedSession } from '../api/types';
import { useAuth } from './auth';
import type { PracticeConfig } from './practiceConfigs';

export type Phase = 'loading' | 'error' | 'question' | 'feedback' | 'finishing';

export interface AnswerPayload {
  selectedAnswer?: string;
  quality?: number;
  /** Bài luyện viết: dùng kết quả chấm của lần nhận diện này (server tự suy ra mức nhớ). */
  handwritingAttemptId?: string;
}

/**
 * Máy trạng thái một phiên luyện tập: tạo phiên → từng câu → gửi đáp án (server chấm)
 * → xem phản hồi → câu kế → hoàn thành. Logic giống frontend/src/lib/usePracticeSession.ts.
 */
export default function usePracticeSession(config: PracticeConfig, size: number, scope?: CatalogScope) {
  const { refreshSummary } = useAuth();
  const [session, setSession] = useState<StartedSession | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [correctStreak, setCorrectStreak] = useState(0);
  const [xp, setXp] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const shownAt = useRef(Date.now());
  const startedAt = useRef(Date.now());
  const started = useRef(false);
  const busy = useRef(false); // chặn gửi đáp án hai lần khi bấm đúp

  const start = useCallback(async () => {
    setPhase('loading');
    setError(null);
    try {
      const s = await practiceApi.start({
        sessionType: config.sessionType, sessionSize: size, exerciseTypes: config.exerciseTypes,
        sentenceSource: config.sentenceSource, scope,
      });
      setSession(s);
      setIndex(0);
      setResult(null);
      setCorrectStreak(0);
      setXp(0);
      setElapsed(0);
      startedAt.current = Date.now();
      shownAt.current = Date.now();
      setPhase('question');
    } catch (e) {
      setError(errorMessage(e, 'Không thể bắt đầu phiên luyện tập.'));
      setPhase('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, size, JSON.stringify(scope)]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, [start]);

  useEffect(() => {
    if (phase === 'loading' || phase === 'error' || phase === 'finishing') return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const question: Question | null = session?.questions[index] ?? null;
  const total = session?.questions.length ?? 0;

  const submit = useCallback(
    async (payload: AnswerPayload): Promise<AnswerResult | null> => {
      if (!session || !question || busy.current || phase !== 'question') return null;
      busy.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const res = await practiceApi.answer(session.sessionId, {
          vocabularyId: question.vocabularyId,
          exerciseType: question.exerciseType,
          exampleId: question.exampleId,
          responseTimeMs: Math.max(1, Date.now() - shownAt.current),
          ...payload,
        });
        setResult(res);
        setXp((x) => x + res.xpAwarded);
        setCorrectStreak((c) => (res.isCorrect ? c + 1 : 0));
        setPhase('feedback');
        void refreshSummary();
        return res;
      } catch (e) {
        setError(errorMessage(e, 'Không gửi được đáp án.'));
        return null;
      } finally {
        busy.current = false;
        setSubmitting(false);
      }
    },
    [session, question, phase, refreshSummary]
  );

  /** Sang câu kế tiếp; hết câu thì hoàn thành phiên và trả về kết quả tổng kết. */
  const next = useCallback(async (): Promise<SessionCompletion | null> => {
    if (!session) return null;
    if (index + 1 < total) {
      setIndex((i) => i + 1);
      setResult(null);
      setError(null);
      shownAt.current = Date.now();
      setPhase('question');
      return null;
    }
    setPhase('finishing');
    try {
      const done = await practiceApi.complete(session.sessionId);
      void refreshSummary();
      return done;
    } catch (e) {
      setError(errorMessage(e, 'Không hoàn thành được phiên.'));
      setPhase('error');
      return null;
    }
  }, [session, index, total, refreshSummary]);

  return { session, question, index, total, phase, error, result, submitting, correctStreak, xp, elapsed, submit, next, restart: start };
}
