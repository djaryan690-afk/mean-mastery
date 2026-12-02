import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  PlayCircle,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { formatDurationSeconds, getCategoryStyles, getGradeInfo } from '../lib/quizUtils';
import type { QuizAttempt, QuizResult, QuizSettings } from '../types/database';

export function StudentHomePage() {
  const { profile } = useAuth();
  const [results, setResults] = useState<QuizResult[]>([]);
  const [activeAttempt, setActiveAttempt] = useState<QuizAttempt | null>(null);
  const [settings, setSettings] = useState<QuizSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let mounted = true;

    apiFetch<{
      results: QuizResult[];
      active_attempt: QuizAttempt | null;
      settings: QuizSettings | null;
    }>('/api/student/dashboard')
      .then((data) => {
        if (!mounted) return;
        setResults(data.results ?? []);
        setActiveAttempt(data.active_attempt ?? null);
        setSettings(data.settings ?? null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [profile]);

  const bestResult = results.reduce<QuizResult | null>(
    (best, curr) => (!best || curr.total_score > best.total_score ? curr : best),
    null
  );
  const overviewDone = Boolean(profile?.overview_completed_at);

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-8">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl gradient-brand p-6 sm:p-8 text-white shadow-2xl shadow-blue-950/50"
        >
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold backdrop-blur">
                <GraduationCap className="h-4 w-4" />
                {profile?.roll_number} • {profile?.class_semester}
              </div>
              <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight">
                Welcome, {profile?.full_name}
              </h1>
              <p className="text-sm sm:text-base text-white/85">
                {activeAttempt
                  ? 'You have an active examination in progress. Resume where you left off — your saved answers are intact.'
                  : 'Attempt the 30-question daily-life Arithmetic Mean quiz (10 questions per level), or review the Mean Overview first.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              {activeAttempt ? (
                <Link
                  to="/quiz"
                  className="inline-flex items-center gap-2 rounded-2xl bg-black/90 px-5 py-3.5 text-sm font-bold text-orange-300 border border-orange-400/40 shadow-lg hover:bg-black transition"
                >
                  <PlayCircle className="h-5 w-5" />
                  Resume Active Quiz
                </Link>
              ) : (
                <>
                  <Link
                    to="/overview"
                    className="inline-flex items-center gap-2 rounded-2xl bg-black/35 px-5 py-3.5 text-sm font-bold text-white border border-white/20 hover:bg-black/50 transition"
                  >
                    <BookOpen className="h-4 w-4" />
                    Mean Overview
                  </Link>
                  <Link
                    to="/quiz"
                    className="inline-flex items-center gap-2 rounded-2xl bg-black/90 px-5 py-3.5 text-sm font-bold text-orange-300 border border-orange-400/40 shadow-lg hover:bg-black transition"
                  >
                    <PlayCircle className="h-5 w-5" />
                    Start 30-Question Quiz
                  </Link>
                </>
              )}
            </div>
          </div>
        </motion.section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-500/30 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-emerald-500/25 dark:bg-zinc-950/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300/85">
                Learning Guide
              </span>
              <CheckCircle2
                className={`h-5 w-5 ${overviewDone ? 'text-emerald-600 dark:text-emerald-400' : 'text-emerald-500/60'}`}
              />
            </div>
            <p className="mt-2 text-xl font-display font-bold text-fire">
              {overviewDone ? 'Overview Completed' : 'Ready Anytime'}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Daily-life solved examples for Arithmetic Mean
            </p>
          </div>

          <div className="rounded-2xl border border-blue-500/30 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300/85">
                Best Score
              </span>
              <Trophy className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <p className="mt-2 text-xl font-display font-bold text-fire">
              {bestResult ? `${bestResult.total_score} / 30` : 'No attempts yet'}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {bestResult
                ? `${Number(bestResult.percentage).toFixed(1)}% • ${bestResult.performance_category}`
                : 'Complete a quiz to unlock analytics'}
            </p>
          </div>

          <div className="rounded-2xl border border-rose-500/30 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-rose-500/25 dark:bg-zinc-950/80">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300/85">
                Exam Format
              </span>
              <Clock className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            </div>
            <p className="mt-2 text-xl font-display font-bold text-fire">
              30 Qs • {settings?.duration_minutes ?? 30} Mins
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              10 Level 1 + 10 Level 2 + 10 Level 3
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-white/70 bg-white/85 p-6 shadow-sm backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/80">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-display font-bold text-fire">Your Examination Attempts</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Only your personal records are visible here.
              </p>
            </div>
            <Award className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">Loading your records...</div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-blue-500/30">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                You haven&apos;t completed any quiz attempts yet.
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Explore the interactive Arithmetic Mean overview or launch your first attempt!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((res) => {
                const styles = getCategoryStyles(res.performance_category);
                const gradeInfo = getGradeInfo(Number(res.percentage));
                return (
                  <div
                    key={res.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-blue-500/20 dark:bg-black/65"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-50">
                          Score: {res.total_score}/30 ({Number(res.percentage).toFixed(1)}%)
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${gradeInfo.badgeClass}`}>
                          Grade {gradeInfo.grade}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${styles.badge}`}>
                          {res.performance_category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Date: {new Date(res.submitted_at).toLocaleString()} • Time:{' '}
                        {formatDurationSeconds(res.time_taken_seconds)} • L1: {res.level_1_marks}/10,
                        L2: {res.level_2_marks}/10, L3: {res.level_3_marks}/10
                      </p>
                    </div>
                    <Link
                      to={`/result/${res.attempt_id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl gradient-brand px-4 py-2 text-xs font-bold text-white shadow hover:opacity-95 transition self-start sm:self-center"
                    >
                      View Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
