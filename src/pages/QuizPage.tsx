import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudCheck,
  Grid3X3,
  Loader2,
  Send,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useExamAntiCheat } from '../hooks/useExamAntiCheat';
import { formatCountdown, getDifficultyMeta } from '../lib/quizUtils';
import { apiFetch } from '../lib/api';
import type {
  OptionKey,
  QuizAttempt,
  QuizResult,
  SanitizedAttemptQuestion,
} from '../types/database';

interface StartQuizResponse {
  restored?: boolean;
  timed_out?: boolean;
  attempt_id?: string;
  server_now?: string;
  attempt?: QuizAttempt;
  settings?: {
    duration_minutes: number;
    warning_limit: number;
    auto_submit_on_warning_limit: boolean;
  };
  questions?: SanitizedAttemptQuestion[];
  result?: QuizResult;
}

export function QuizPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [privacyShieldReason, setPrivacyShieldReason] = useState<string | null>(null);

  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [questions, setQuestions] = useState<SanitizedAttemptQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [savingOrder, setSavingOrder] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showNavDrawer, setShowNavDrawer] = useState(false);

  const [warningCount, setWarningCount] = useState(0);
  const [warningLimit, setWarningLimit] = useState(3);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(30 * 60);
  const clockOffsetRef = useRef<number>(0);
  const autoSubmitTriggeredRef = useRef(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initQuiz() {
      if (!navigator.onLine) {
        setInitError('An active internet connection is required to start or resume the examination.');
        setLoading(false);
        return;
      }

      try {
        const res = await apiFetch<StartQuizResponse>('/api/quiz/start', {
          method: 'POST',
          body: {},
        });
        if (!mounted) return;

        if (res.timed_out && res.attempt_id) {
          notify('warning', 'Time expired', 'Your previous attempt was automatically submitted.');
          navigate(`/result/${res.attempt_id}`, { replace: true });
          return;
        }

        if (!res.attempt || !res.questions || res.questions.length === 0) {
          throw new Error('Could not load examination questions.');
        }

        if (res.server_now) {
          clockOffsetRef.current = new Date(res.server_now).getTime() - Date.now();
        }

        setAttempt(res.attempt);
        setQuestions(res.questions);
        setWarningCount(res.attempt.warning_count ?? 0);
        setWarningLimit(res.attempt.warning_limit ?? 3);

        const expiresMs = new Date(res.attempt.expires_at).getTime();
        const serverNowMs = Date.now() + clockOffsetRef.current;
        setRemainingSeconds(Math.max(0, Math.floor((expiresMs - serverNowMs) / 1000)));

        if (res.restored) {
          notify('info', 'Examination restored', 'Your saved answers and timer have been resumed.');
        }
      } catch (err) {
        if (!mounted) return;
        const typed = err as Error & { code?: string };
        if (typed.code === 'OVERVIEW_REQUIRED') {
          notify('warning', 'Complete Mean Overview first', 'Review the concept guide before starting.');
          navigate('/overview', { replace: true });
          return;
        }
        setInitError(typed.message || 'Unable to start examination.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void initQuiz();
    return () => {
      mounted = false;
    };
  }, [navigate, notify]);

  const handleFinalSubmit = useCallback(
    async (reason: 'submitted' | 'timed_out' = 'submitted') => {
      if (!attempt || submitting) return;
      if (!navigator.onLine) {
        notify('error', 'No internet connection', 'Reconnect to submit your examination.');
        return;
      }

      setSubmitting(true);
      setShowConfirmModal(false);
      try {
        const res = await apiFetch<{ result: QuizResult }>('/api/quiz/submit', {
          method: 'POST',
          body: {
            attempt_id: attempt.id,
            reason,
          },
        });
        notify('success', 'Examination submitted', 'Your personalized report is ready.');
        navigate(`/result/${res.result.attempt_id}`, { replace: true });
      } catch (err) {
        notify(
          'error',
          'Submission failed',
          err instanceof Error ? err.message : 'Please try submitting again.'
        );
        setSubmitting(false);
        autoSubmitTriggeredRef.current = false;
      }
    },
    [attempt, navigate, notify, submitting]
  );

  // Server-synced countdown timer
  useEffect(() => {
    if (!attempt) return;
    const expiresMs = new Date(attempt.expires_at).getTime();

    const interval = setInterval(() => {
      const serverNow = Date.now() + clockOffsetRef.current;
      const secs = Math.max(0, Math.floor((expiresMs - serverNow) / 1000));
      setRemainingSeconds(secs);

      if (secs <= 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        void handleFinalSubmit('timed_out');
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [attempt, handleFinalSubmit]);

  useExamAntiCheat({
    attemptId: attempt?.id ?? null,
    enabled: Boolean(attempt && !submitting),
    onWarning: ({ eventType, warningCount: count, warningLimit: limit, limitExceeded }) => {
      setWarningCount(count);
      setWarningLimit(limit);
      const label = eventType.replace('_', ' ');
      setWarningBanner(
        limitExceeded
          ? `Warning ${count}/${limit}: Suspicious activity (${label}) recorded and flagged for instructor review.`
          : `Integrity Warning ${count}/${limit}: ${label} detected and logged.`
      );
      notify('warning', `Activity Warning (${count}/${limit})`, `Detected: ${label}`);
    },
    onAutoSubmitted: (result) => {
      notify(
        'error',
        'Attempt auto-submitted',
        'Maximum integrity warnings reached. Your attempt has been submitted.'
      );
      navigate(`/result/${result.attempt_id}`, { replace: true });
    },
    onPrivacyShield: (reason) => {
      setPrivacyShieldReason(reason);
    },
  });

  const handleSelectOption = async (optionKey: OptionKey) => {
    if (!attempt || !questions[currentIndex]) return;
    if (!isOnline) {
      notify('warning', 'Offline', 'Reconnect to save your answer securely.');
      return;
    }

    const targetQuestion = questions[currentIndex];
    const previousKey = targetQuestion.selected_option_key;

    setQuestions((prev) =>
      prev.map((q, i) => (i === currentIndex ? { ...q, selected_option_key: optionKey } : q))
    );
    setSavingOrder(targetQuestion.question_order);

    try {
      await apiFetch('/api/quiz/save-answer', {
        method: 'POST',
        body: {
          attempt_id: attempt.id,
          question_order: targetQuestion.question_order,
          selected_option_key: optionKey,
        },
      });
    } catch (err) {
      // Revert optimistic selection if save failed
      setQuestions((prev) =>
        prev.map((q, i) => (i === currentIndex ? { ...q, selected_option_key: previousKey } : q))
      );
      notify(
        'error',
        'Answer not saved',
        err instanceof Error ? err.message : 'Please check your connection and try again.'
      );
    } finally {
      setSavingOrder(null);
    }
  };

  const answeredCount = useMemo(
    () => questions.filter((q) => q.selected_option_key !== null).length,
    [questions]
  );
  const unansweredCount = questions.length - answeredCount;
  const currentQuestion = questions[currentIndex];

  if (loading) {
    return (
      <Layout hideNav>
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4">
          <Loader2 className="h-10 w-10 animate-spin text-violet-600" />
          <div className="text-center">
            <p className="font-display text-lg font-bold">Preparing Your Randomized Examination</p>
            <p className="text-xs text-slate-500 mt-1">
              Selecting 10 Beginner, 10 Intermediate, and 10 Advanced questions...
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  if (initError || !currentQuestion) {
    return (
      <Layout>
        <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto" />
          <h1 className="text-2xl font-display font-bold">Cannot Start Examination</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {initError ?? 'Unable to load examination questions.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="rounded-2xl gradient-brand px-6 py-3 text-sm font-bold text-white shadow-md"
          >
            Back to Dashboard
          </button>
        </div>
      </Layout>
    );
  }

  const diffMeta = getDifficultyMeta(currentQuestion.difficulty_level);
  const progressPct = Math.round((answeredCount / questions.length) * 100);
  const timerUrgent = remainingSeconds <= 60;
  const timerWarn = remainingSeconds <= 300 && remainingSeconds > 60;

  return (
    <Layout hideNav>
      <div
        className={`exam-protected relative min-h-screen flex flex-col bg-transparent ${
          privacyShieldReason ? 'blur-xl select-none pointer-events-none' : ''
        }`}
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        onPaste={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Dynamic Security Watermark Overlay (Discourages Screenshots & Photos) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 overflow-hidden opacity-[0.045] select-none"
        >
          <div className="grid grid-cols-3 gap-12 -rotate-12 scale-125 py-12">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="font-mono text-xs font-bold tracking-widest text-amber-200 whitespace-nowrap">
                {profile?.roll_number ?? 'STUDENT'} • {profile?.class_semester ?? ''} • NO SCREENSHOTS
              </div>
            ))}
          </div>
        </div>
        {/* Top Exam Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-3 py-2.5 sm:px-4 sm:py-3 backdrop-blur-lg dark:border-blue-500/25 dark:bg-black/85">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-xl gradient-brand flex items-center justify-center text-white font-display font-bold text-sm shadow">
                x̄
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-display font-bold leading-tight truncate">
                  MEAN MASTERY
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  #{attempt?.attempt_number} • {answeredCount}/{questions.length} Done
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-rose-500/15 px-2 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  <WifiOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Offline</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold dark:border-slate-700 dark:bg-slate-800">
                <ShieldAlert
                  className={`h-3.5 w-3.5 ${
                    warningCount > 0 ? 'text-amber-500' : 'text-emerald-500'
                  }`}
                />
                <span className="hidden sm:inline">Warnings:</span>
                {warningCount}/{warningLimit}
              </span>

              <div
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 sm:px-3.5 py-1.5 font-mono text-xs sm:text-sm font-bold shadow-sm ${
                  timerUrgent
                    ? 'bg-rose-600 text-white animate-pulse'
                    : timerWarn
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    : 'bg-slate-900 text-white dark:bg-slate-800'
                }`}
              >
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                {formatCountdown(remainingSeconds)}
              </div>

              <button
                type="button"
                onClick={() => setShowNavDrawer((prev) => !prev)}
                className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                aria-label="Toggle question palette"
              >
                <Grid3X3 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl gradient-brand px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md hover:opacity-95 transition"
              >
                <Send className="h-3.5 w-3.5" />
                Submit
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mx-auto mt-3 max-w-7xl">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <motion.div
                className="h-full gradient-brand"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          </div>
        </header>

        {/* Warning Banner */}
        {warningBanner && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 text-center text-xs font-semibold text-amber-900 dark:text-amber-200">
            {warningBanner}
          </div>
        )}

        {/* Main Workspace */}
        <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-3 py-4 sm:gap-6 sm:px-4 sm:py-6 lg:grid-cols-12">
          {/* Question Card */}
          <div className="lg:col-span-8 flex flex-col justify-between space-y-5 sm:space-y-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
                className="rounded-3xl border border-white/70 bg-white/90 p-4 sm:p-8 shadow-2xl backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/85"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
                      Question {currentQuestion.question_order} of {questions.length}
                    </span>
                    <span className={`rounded-xl border px-3 py-1 text-xs font-bold ${diffMeta.badgeClass}`}>
                      {diffMeta.label}
                    </span>
                    <span className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {currentQuestion.topic}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {savingOrder === currentQuestion.question_order ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-500" />
                        Saving...
                      </>
                    ) : currentQuestion.selected_option_key ? (
                      <>
                        <CloudCheck className="h-3.5 w-3.5 text-emerald-500" />
                        Saved
                      </>
                    ) : (
                      'Not answered'
                    )}
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-display font-bold leading-relaxed text-slate-900 dark:text-slate-50">
                  {currentQuestion.question_text_snapshot}
                </h2>

                <div className="mt-6 grid grid-cols-1 gap-3">
                  {currentQuestion.options_snapshot.map((opt) => {
                    const isSelected = currentQuestion.selected_option_key === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => void handleSelectOption(opt.key)}
                        className={`group flex min-h-[54px] items-center gap-3.5 sm:gap-4 rounded-2xl border-2 p-3.5 sm:p-4 text-left active:scale-[0.99] transition ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-500/15 shadow-md'
                            : 'border-slate-200 bg-slate-50/80 hover:border-blue-400 hover:bg-white dark:border-blue-500/25 dark:bg-black/60 dark:hover:border-blue-400/60 dark:hover:bg-zinc-900/80'
                        }`}
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold transition ${
                            isSelected
                              ? 'gradient-brand text-white shadow'
                              : 'bg-white text-blue-700 border border-slate-300 group-hover:border-blue-500 dark:bg-zinc-900 dark:text-blue-300 dark:border-blue-500/30 dark:group-hover:border-blue-400'
                          }`}
                        >
                          {opt.key}
                        </span>
                        <span className="flex-1 text-sm sm:text-base font-medium text-slate-900 dark:text-slate-50">
                          {opt.text}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Prev / Next Navigation (Desktop) */}
            <div className="hidden lg:flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentIndex === 0}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 transition"
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                  className="inline-flex items-center gap-2 rounded-2xl gradient-brand px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/20 hover:opacity-95 transition"
                >
                  Next Question
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-emerald-500 transition"
                >
                  Review &amp; Submit Exam
                  <Send className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Question Navigation Panel (Mobile Modal Sheet / Desktop Sidebar) */}
          <aside
            className={`${
              showNavDrawer
                ? 'fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-sm lg:static lg:inset-auto lg:block lg:bg-transparent lg:p-0 lg:backdrop-blur-none'
                : 'hidden'
            } lg:block lg:col-span-4 space-y-4`}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowNavDrawer(false);
            }}
          >
            <div className="w-full max-w-md lg:max-w-none rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-2xl lg:shadow-sm backdrop-blur max-h-[82vh] overflow-y-auto dark:border-blue-500/25 dark:bg-zinc-950/90">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-display font-bold">Question Navigator</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    {answeredCount} Done • {unansweredCount} Left
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNavDrawer(false)}
                    className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close navigator"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {questions.map((q, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = q.selected_option_key !== null;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setShowNavDrawer(false);
                      }}
                      className={`h-10 rounded-xl font-mono text-xs font-bold transition ${
                        isCurrent
                          ? 'gradient-brand text-white ring-4 ring-violet-500/25'
                          : isAnswered
                          ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/40 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {q.question_order}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded gradient-brand inline-block" /> Current
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-emerald-500/30 border border-emerald-500 inline-block" />{' '}
                  Answered
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-700 inline-block" />{' '}
                  Unanswered
                </span>
              </div>
            </div>

            <div className="hidden lg:block rounded-2xl border border-slate-200 bg-white/80 p-4 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
              <strong>Academic Integrity Notice:</strong> Tab switches, window focus changes, and
              blocked clipboard shortcuts are logged automatically for instructor review. Browser
              controls discourage unauthorized copying alongside backend timer and answer protection.
            </div>
          </aside>
        </div>

        {/* Sticky Mobile Bottom Controls */}
        <div className="lg:hidden sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 px-3 pt-2.5 pb-safe backdrop-blur dark:border-blue-500/25 dark:bg-black/90">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 shadow-sm disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={() => setShowNavDrawer(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 px-3.5 py-3 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              {currentQuestion.question_order}/{questions.length}
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                className="inline-flex items-center gap-1.5 rounded-2xl gradient-brand px-5 py-3 text-xs font-bold text-white shadow-md"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmModal(true)}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-md"
              >
                Submit
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Submit Confirmation Dialog */}
        {showConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="text-xl font-display font-bold">Submit Examination?</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Once submitted, your answers are locked and evaluated immediately.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-100 p-4 text-center dark:bg-slate-800">
                <div>
                  <p className="text-2xl font-display font-bold text-emerald-600 dark:text-emerald-400">
                    {answeredCount}
                  </p>
                  <p className="text-xs font-semibold text-slate-500">Answered</p>
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-amber-600 dark:text-amber-400">
                    {unansweredCount}
                  </p>
                  <p className="text-xs font-semibold text-slate-500">Unanswered</p>
                </div>
              </div>

              {unansweredCount > 0 && (
                <p className="mt-3 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Note: You still have {unansweredCount} unanswered question(s). Unanswered
                  questions receive 0 marks.
                </p>
              )}

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                >
                  Continue Quiz
                </button>
                <button
                  type="button"
                  onClick={() => void handleFinalSubmit('submitted')}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl gradient-brand px-5 py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Confirm Submission'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* Anti-Screenshot / Focus-Loss Blackout Shield */}
      {privacyShieldReason && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black p-6 text-center">
          <div className="max-w-md space-y-4 rounded-3xl border border-rose-500/40 bg-zinc-950 p-7 shadow-2xl">
            <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
            <h2 className="text-xl font-display font-bold text-fire">Screen Protected</h2>
            <p className="text-sm text-stone-300 leading-relaxed">{privacyShieldReason}</p>
            <p className="text-xs text-amber-300/80">
              Screenshots, screen recording, printing, and tab switching are restricted and logged.
            </p>
            <button
              type="button"
              onClick={() => setPrivacyShieldReason(null)}
              className="w-full rounded-2xl gradient-brand py-3 text-sm font-bold text-white shadow-lg"
            >
              Return to Examination
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}
