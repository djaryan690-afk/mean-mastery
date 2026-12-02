import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  HelpCircle,
  Printer,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import {
  formatDurationSeconds,
  getCategoryStyles,
  getDifficultyMeta,
  getGradeInfo,
  getLevelStrengthsAnalysis,
  type ResultAnimationTier,
} from '../lib/quizUtils';
import { apiFetch } from '../lib/api';
import type { AttemptReview } from '../types/database';

type ReviewFilter = 'all' | 'correct' | 'incorrect' | 'unanswered';

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, idx) => ({
  id: idx,
  left: `${4 + ((idx * 17) % 92)}%`,
  delay: (idx % 6) * 0.12,
  duration: 1.9 + (idx % 4) * 0.35,
  xShift: (idx % 2 === 0 ? 1 : -1) * (16 + (idx % 5) * 9),
  rotate: (idx % 2 === 0 ? 1 : -1) * (120 + idx * 15),
  color: ['#fbbf24', '#f97316', '#f43f5e', '#34d399', '#fde68a'][idx % 5],
}));

function ResultTierAnimation({ tier }: { tier: ResultAnimationTier }) {
  if (tier === 'celebration') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {CONFETTI_PIECES.map((piece) => (
          <motion.span
            key={piece.id}
            initial={{ y: -20, x: 0, opacity: 0, rotate: 0, scale: 0.7 }}
            animate={{
              y: [0, 140, 260],
              x: [0, piece.xShift, piece.xShift * 1.4],
              opacity: [0, 1, 0],
              rotate: [0, piece.rotate],
              scale: [0.8, 1.15, 0.7],
            }}
            transition={{
              duration: piece.duration,
              delay: piece.delay,
              repeat: 2,
              ease: 'easeOut',
            }}
            style={{ left: piece.left, backgroundColor: piece.color }}
            className="absolute top-0 h-2.5 w-2.5 rounded-sm shadow-sm"
          />
        ))}
      </div>
    );
  }

  if (tier === 'sparkle') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {CONFETTI_PIECES.slice(0, 14).map((piece) => (
          <motion.span
            key={piece.id}
            initial={{ y: 220, opacity: 0, scale: 0.4 }}
            animate={{ y: -30, opacity: [0, 0.9, 0], scale: [0.5, 1.2, 0.4] }}
            transition={{
              duration: piece.duration + 0.5,
              delay: piece.delay,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            style={{ left: piece.left }}
            className="absolute bottom-0 h-2 w-2 rounded-full bg-amber-200/80 shadow-[0_0_10px_rgba(251,191,36,0.9)]"
          />
        ))}
      </div>
    );
  }

  if (tier === 'steady') {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ x: '-100%' }}
        animate={{ x: '200%' }}
        transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />
    );
  }

  return (
    <motion.div
      aria-hidden="true"
      animate={{ opacity: [0.15, 0.35, 0.15], scale: [0.98, 1.02, 0.98] }}
      transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_60%)]"
    />
  );
}

export function ResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { profile } = useAuth();
  const [review, setReview] = useState<AttemptReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    if (!attemptId) return;
    let mounted = true;

    async function loadReview() {
      try {
        const data = await apiFetch<AttemptReview>(`/api/results/${attemptId}/review`);
        if (!mounted) return;
        setReview(data);
      } catch (err) {
        if (!mounted) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load examination report.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadReview();
    return () => {
      mounted = false;
    };
  }, [attemptId]);

  useEffect(() => {
    if (!review?.result) return;
    const target = review.result.total_score;
    const start = performance.now();
    const duration = 750;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(target * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [review]);

  const filteredQuestions = useMemo(() => {
    if (!review) return [];
    return review.questions.filter((q) => {
      if (filter === 'correct') return q.is_correct;
      if (filter === 'incorrect') return q.selected_option_key !== null && !q.is_correct;
      if (filter === 'unanswered') return q.selected_option_key === null;
      return true;
    });
  }, [filter, review]);

  if (loading) {
    return (
      <Layout>
        <div className="py-20 text-center text-sm text-slate-500">Loading your result report...</div>
      </Layout>
    );
  }

  if (errorMsg || !review) {
    return (
      <Layout>
        <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
          <XCircle className="h-12 w-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-display font-bold">Report Unavailable</h1>
          <p className="text-sm text-slate-500">{errorMsg}</p>
          <Link
            to={profile?.role === 'student' ? '/dashboard' : '/teacher'}
            className="inline-block rounded-2xl gradient-brand px-5 py-3 text-sm font-bold text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </Layout>
    );
  }

  const { result } = review;
  const styles = getCategoryStyles(result.performance_category);
  const gradeInfo = getGradeInfo(Number(result.percentage));
  const levelInsights = getLevelStrengthsAnalysis(result);

  const chartData = [
    { level: 'Level 1 (Beginner)', score: result.level_1_marks, fill: '#10b981' },
    { level: 'Level 2 (Intermediate)', score: result.level_2_marks, fill: '#3b82f6' },
    { level: 'Level 3 (Advanced)', score: result.level_3_marks, fill: '#ef4444' },
  ];

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-8">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            to={profile?.role === 'student' ? '/dashboard' : '/teacher'}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/70 bg-white/85 px-4 py-2.5 text-sm font-bold text-blue-700 hover:text-blue-900 backdrop-blur-md shadow-sm dark:border-white/15 dark:bg-zinc-950/80 dark:text-blue-300 dark:hover:text-blue-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/70 bg-white/85 px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-white backdrop-blur-md dark:border-blue-500/25 dark:bg-zinc-950/85 dark:text-slate-100 dark:hover:bg-blue-500/15 transition"
          >
            <Printer className="h-4 w-4" />
            Download / Print Result Report
          </button>
        </div>

        {/* Animated Result Banner */}
        <motion.section
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${styles.gradient} p-6 sm:p-8 text-white shadow-2xl ${gradeInfo.glowClass}`}
        >
          <ResultTierAnimation tier={gradeInfo.tier} />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-black/25 px-3.5 py-1 text-xs font-bold backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  {result.performance_category}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur">
                  {gradeInfo.title}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-display font-bold">
                {result.student_name}
              </h1>
              <p className="text-sm text-white/90">
                Roll Number: <strong>{result.roll_number}</strong> • Class:{' '}
                <strong>{result.class_semester}</strong> • Date:{' '}
                <strong>{new Date(result.submitted_at).toLocaleString()}</strong>
              </p>
              <p className="text-xs text-white/85">{gradeInfo.subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 rounded-3xl bg-black/30 p-5 backdrop-blur border border-white/15">
              <motion.div
                initial={{ scale: 0.4, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.15 }}
                className="flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-2xl border-2 border-white/50 bg-black/40 shadow-inner"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                  Grade
                </span>
                <span className="text-2xl sm:text-3xl font-display font-extrabold text-amber-200">
                  {gradeInfo.grade}
                </span>
              </motion.div>

              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Total Score
                </p>
                <p className="text-3xl sm:text-4xl font-display font-bold">
                  {displayScore}
                  <span className="text-lg sm:text-xl text-white/75">/30</span>
                </p>
              </div>
              <div className="h-12 w-px bg-white/25" />
              <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Percentage
                </p>
                <p className="text-3xl sm:text-4xl font-display font-bold">
                  {Number(result.percentage).toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Key Metrics */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Correct Answers
            </div>
            <p className="mt-2 text-2xl font-display font-bold">{result.correct_answers}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
              <XCircle className="h-4 w-4" /> Incorrect Answers
            </div>
            <p className="mt-2 text-2xl font-display font-bold">{result.incorrect_answers}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
              <HelpCircle className="h-4 w-4" /> Unanswered
            </div>
            <p className="mt-2 text-2xl font-display font-bold">{result.unanswered_questions}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-bold text-cyan-600 dark:text-cyan-400">
              <Clock className="h-4 w-4" /> Time Taken
            </div>
            <p className="mt-2 text-2xl font-display font-bold">
              {formatDurationSeconds(result.time_taken_seconds)}
            </p>
          </div>
        </section>

        {/* Level Breakdown Chart + Personalized Feedback */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-display font-bold mb-4">Level-Wise Performance (out of 10)</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="level" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="score" radius={[10, 10, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.level} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-violet-600 dark:text-cyan-400" />
              <h2 className="text-lg font-display font-bold">Personalized Feedback &amp; Strengths</h2>
            </div>

            <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 dark:bg-slate-800/70 dark:text-slate-200 leading-relaxed">
              {result.feedback}
            </p>

            <div className="space-y-2.5">
              {levelInsights.map((ins) => (
                <div
                  key={ins.level}
                  className="rounded-2xl border border-slate-200/80 p-3.5 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{ins.level}</span>
                    <span
                      className={`text-xs font-bold ${
                        ins.status === 'Strong'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ins.status === 'Moderate'
                          ? 'text-blue-600 dark:text-cyan-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {ins.marks}/10 • {ins.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{ins.tip}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Question-by-Question Solutions */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-display font-bold">Detailed Solutions &amp; Explanations</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review every question, your selected option, and the complete mathematical solution.
              </p>
            </div>

            <div className="no-print flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `All (${review.questions.length})`],
                  ['correct', `Correct (${result.correct_answers})`],
                  ['incorrect', `Incorrect (${result.incorrect_answers})`],
                  ['unanswered', `Unanswered (${result.unanswered_questions})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    filter === key
                      ? 'gradient-brand text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredQuestions.map((q) => {
              const diff = getDifficultyMeta(q.difficulty_level);
              const selectedOpt = q.options.find((o) => o.key === q.selected_option_key);
              const correctOpt = q.options.find((o) => o.key === q.correct_option_key);

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-5 ${
                    q.is_correct
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                      : q.selected_option_key === null
                      ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                      : 'border-rose-200 bg-rose-50/40 dark:border-rose-900/50 dark:bg-rose-950/20'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold">Q{q.question_order}</span>
                      <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${diff.badgeClass}`}>
                        {diff.shortLabel}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">{q.topic}</span>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        q.is_correct
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : q.selected_option_key === null
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {q.is_correct ? '+1 Mark' : q.selected_option_key === null ? 'Unanswered (0)' : 'Incorrect (0)'}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {q.question_text}
                  </p>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-900/70">
                      <span className="font-bold text-slate-500">Your Answer: </span>
                      <span className="font-semibold">
                        {selectedOpt ? `${selectedOpt.key}. ${selectedOpt.text}` : 'Not Answered'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white/80 p-2.5 dark:bg-slate-900/70">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                        Correct Answer:{' '}
                      </span>
                      <span className="font-semibold">
                        {correctOpt ? `${correctOpt.key}. ${correctOpt.text}` : q.correct_option_key}
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong>Mathematical Explanation:</strong> {q.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Layout>
  );
}
