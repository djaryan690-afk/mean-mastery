import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Settings,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { CreateStudentModal } from '../components/teacher/CreateStudentModal';
import { QuizSettingsModal } from '../components/teacher/QuizSettingsModal';
import { StudentDetailModal } from '../components/teacher/StudentDetailModal';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import { exportResultsToCsv, formatDurationSeconds, getDifficultyMeta, getGradeInfo } from '../lib/quizUtils';
import type { DifficultyLevel, Profile, QuizResult, QuizSettings, SheetSyncJob } from '../types/database';

interface QuestionPerfRow {
  question_id: string;
  difficulty_level: DifficultyLevel;
  topic: string;
  question_text_snapshot: string;
  total_seen: number;
  total_correct: number;
  accuracy_pct: number;
}

type DashboardTab =
  | 'records'
  | 'not_attempted'
  | 'needs_improvement'
  | 'question_analytics'
  | 'faculty';

export function TeacherDashboardPage() {
  const { notify } = useToast();

  const [students, setStudents] = useState<Profile[]>([]);
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [syncJobs, setSyncJobs] = useState<SheetSyncJob[]>([]);
  const [settings, setSettings] = useState<QuizSettings | null>(null);
  const [questionPerf, setQuestionPerf] = useState<QuestionPerfRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<DashboardTab>('records');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'score_desc' | 'score_asc' | 'pct_desc'>('date_desc');

  const [showCreateStudent, setShowCreateStudent] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [selectedResult, setSelectedResult] = useState<QuizResult | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingResultId, setSyncingResultId] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      const data = await apiFetch<{
        students: Profile[];
        teachers: Profile[];
        results: QuizResult[];
        sync_jobs: SheetSyncJob[];
        settings: QuizSettings | null;
        question_performance: QuestionPerfRow[];
      }>('/api/teacher/dashboard');

      setStudents(data.students ?? []);
      setTeachers(data.teachers ?? []);
      setResults(data.results ?? []);
      setSyncJobs(data.sync_jobs ?? []);
      setSettings(data.settings ?? null);
      setQuestionPerf(data.question_performance ?? []);
    } catch (err) {
      notify('error', 'Failed to load dashboard', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => s.class_semester && set.add(s.class_semester));
    results.forEach((r) => r.class_semester && set.add(r.class_semester));
    return Array.from(set).sort();
  }, [results, students]);

  const notAttemptedStudents = useMemo(() => {
    const attemptedIds = new Set(results.map((r) => r.student_id));
    return students.filter((s) => !attemptedIds.has(s.id));
  }, [results, students]);

  const needsImprovementResults = useMemo(
    () => results.filter((r) => r.result_status === 'Needs Improvement' || Number(r.percentage) < 50),
    [results]
  );

  const overviewStats = useMemo(() => {
    const totalStudents = students.length;
    const totalAttempts = results.length;
    if (totalAttempts === 0) {
      return {
        totalStudents,
        totalAttempts: 0,
        avgScore: 0,
        highestScore: 0,
        lowestScore: 0,
        passPct: 0,
        notAttemptedCount: notAttemptedStudents.length,
      };
    }

    const scores = results.map((r) => r.total_score);
    const sum = scores.reduce((a, b) => a + b, 0);
    const passed = results.filter((r) => r.result_status === 'Pass').length;

    return {
      totalStudents,
      totalAttempts,
      avgScore: Number((sum / totalAttempts).toFixed(2)),
      highestScore: Math.max(...scores),
      lowestScore: Math.min(...scores),
      passPct: Number(((passed / totalAttempts) * 100).toFixed(1)),
      notAttemptedCount: notAttemptedStudents.length,
    };
  }, [notAttemptedStudents.length, results, students.length]);

  const syncSummary = useMemo(() => {
    const synced = syncJobs.filter((j) => j.status === 'synced').length;
    const pending = syncJobs.filter((j) => j.status === 'pending' || j.status === 'processing').length;
    const failed = syncJobs.filter((j) => j.status === 'failed').length;
    const lastSync = syncJobs
      .filter((j) => j.synced_at)
      .map((j) => j.synced_at as string)
      .sort()
      .reverse()[0];
    return { synced, pending, failed, lastSync };
  }, [syncJobs]);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = results.filter((r) => {
      if (classFilter !== 'all' && r.class_semester !== classFilter) return false;
      if (dateFilter && r.attempt_date !== dateFilter) return false;
      if (
        q &&
        !r.student_name.toLowerCase().includes(q) &&
        !r.roll_number.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'score_desc') return b.total_score - a.total_score;
      if (sortBy === 'score_asc') return a.total_score - b.total_score;
      if (sortBy === 'pct_desc') return Number(b.percentage) - Number(a.percentage);
      return new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();
    });
  }, [classFilter, dateFilter, results, searchQuery, sortBy]);

  const levelChartData = useMemo(() => {
    if (results.length === 0) {
      return [
        { name: 'Level 1', avg: 0, fill: '#10b981' },
        { name: 'Level 2', avg: 0, fill: '#3b82f6' },
        { name: 'Level 3', avg: 0, fill: '#8b5cf6' },
      ];
    }
    const n = results.length;
    const l1 = Number((results.reduce((s, r) => s + r.level_1_marks, 0) / n).toFixed(2));
    const l2 = Number((results.reduce((s, r) => s + r.level_2_marks, 0) / n).toFixed(2));
    const l3 = Number((results.reduce((s, r) => s + r.level_3_marks, 0) / n).toFixed(2));
    return [
      { name: 'Level 1', avg: l1, fill: '#10b981' },
      { name: 'Level 2', avg: l2, fill: '#3b82f6' },
      { name: 'Level 3', avg: l3, fill: '#8b5cf6' },
    ];
  }, [results]);

  const categoryChartData = useMemo(() => {
    const categories = ['Outstanding', 'Excellent', 'Good', 'Average', 'Needs Improvement'] as const;
    const colors: Record<string, string> = {
      Outstanding: '#10b981',
      Excellent: '#06b6d4',
      Good: '#3b82f6',
      Average: '#f59e0b',
      'Needs Improvement': '#f43f5e',
    };
    return categories.map((cat) => ({
      category: cat,
      count: results.filter((r) => r.performance_category === cat).length,
      fill: colors[cat],
    }));
  }, [results]);

  const handleRetryAllSheets = async () => {
    setSyncingAll(true);
    try {
      const res = await apiFetch<{
        processed: number;
        synced_count: number;
        failed_count: number;
      }>('/api/sheets/sync', { method: 'POST', body: { retry_all: true } });

      notify(
        res.failed_count > 0 ? 'warning' : 'success',
        'Google Sheets Sync Complete',
        `Processed ${res.processed}: ${res.synced_count} synced, ${res.failed_count} failed.`
      );
      await loadDashboardData();
    } catch (err) {
      notify('error', 'Sync failed', err instanceof Error ? err.message : 'Check Google Sheets config.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleRetrySingleSheet = async (resultId: string) => {
    setSyncingResultId(resultId);
    try {
      const res = await apiFetch<{
        synced_count: number;
        outcomes: Array<{ error?: string }>;
      }>('/api/sheets/sync', { method: 'POST', body: { result_id: resultId } });

      if (res.synced_count > 0) {
        notify('success', 'Row synchronized to Google Sheets');
      } else {
        notify('error', 'Sync failed', res.outcomes?.[0]?.error ?? 'Check Google Sheets secrets.');
      }
      await loadDashboardData();
    } catch (err) {
      notify('error', 'Sync failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSyncingResultId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = exportResultsToCsv(filteredResults);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mean-mastery-results-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl border border-white/70 bg-white/85 p-5 backdrop-blur-md shadow-lg dark:border-white/15 dark:bg-zinc-950/80">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-fire">
              Instructor Analytics Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Real-time examination telemetry, student management, and Google Sheets automation.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowCreateStudent(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl gradient-brand px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 transition"
            >
              <UserPlus className="h-4 w-4" />
              Add Student
            </button>

            <Link
              to="/teacher/questions"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50 dark:border-blue-500/30 dark:bg-zinc-950/85 dark:text-slate-100 dark:hover:bg-blue-500/15 transition"
            >
              <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Manage Questions
            </Link>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50 dark:border-blue-500/30 dark:bg-zinc-950/85 dark:text-slate-100 dark:hover:bg-blue-500/15 transition"
            >
              <Settings className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              Quiz Settings
            </button>
          </div>
        </div>

        {/* 7 Overview Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Students', value: overviewStats.totalStudents, icon: Users, color: 'text-blue-600 dark:text-blue-400' },
            { label: 'Attempts', value: overviewStats.totalAttempts, icon: BarChart3, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Avg Score', value: `${overviewStats.avgScore}/30`, icon: Award, color: 'text-blue-600 dark:text-blue-300' },
            { label: 'Highest', value: `${overviewStats.highestScore}/30`, icon: TrendingUp, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Lowest', value: `${overviewStats.lowestScore}/30`, icon: TrendingDown, color: 'text-rose-600 dark:text-rose-400' },
            { label: 'Pass Rate', value: `${overviewStats.passPct}%`, icon: CheckCircle2, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Not Attempted', value: overviewStats.notAttemptedCount, icon: AlertTriangle, color: 'text-rose-600 dark:text-rose-400' },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-white/70 bg-white/85 p-4 shadow-sm backdrop-blur dark:border-blue-500/20 dark:bg-zinc-950/80"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{card.label}</span>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </div>
                <p className="mt-2 text-xl font-display font-bold text-slate-900 dark:text-slate-50">{card.value}</p>
              </div>
            );
          })}
        </section>

        {/* Google Sheets Sync Status Panel */}
        <section className="rounded-3xl border border-white/70 bg-white/85 p-5 shadow-sm backdrop-blur dark:border-emerald-500/25 dark:bg-zinc-950/80">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-display font-bold">
                  Google Sheets Automation — MEAN MASTERY — STUDENT RESULTS ({settings?.google_sheet_name ?? 'Attempts'})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Synced: <strong className="text-emerald-600 dark:text-emerald-400">{syncSummary.synced}</strong> •
                  Pending: <strong className="text-amber-600 dark:text-amber-400">{syncSummary.pending}</strong> •
                  Failed: <strong className="text-rose-600 dark:text-rose-400">{syncSummary.failed}</strong> •
                  Last Sync:{' '}
                  <strong>
                    {syncSummary.lastSync ? new Date(syncSummary.lastSync).toLocaleString() : 'Never'}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRetryAllSheets}
                disabled={syncingAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
                {syncingAll ? 'Syncing...' : 'Sync Pending / Retry Failed'}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredResults.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>
        </section>

        {/* Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-white/70 bg-white/85 p-6 shadow-sm backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/80">
            <h2 className="text-base font-display font-bold text-fire mb-4">Level-Wise Class Average (out of 10)</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={levelChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avg" radius={[10, 10, 0, 0]}>
                    {levelChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl border border-white/70 bg-white/85 p-6 shadow-sm backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/80">
            <h2 className="text-base font-display font-bold text-fire mb-4">Performance Category Distribution</h2>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                    {categoryChartData.map((entry) => (
                      <Cell key={entry.category} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <section className="rounded-3xl border border-white/70 bg-white/85 p-5 sm:p-6 shadow-sm backdrop-blur space-y-5 dark:border-blue-500/25 dark:bg-zinc-950/80">
          <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto border-b border-slate-200 pb-4 dark:border-slate-800">
            {(
              [
                ['records', `Student Records (${results.length})`],
                ['not_attempted', `Not Attempted (${notAttemptedStudents.length})`],
                ['needs_improvement', `Needs Improvement (${needsImprovementResults.length})`],
                ['question_analytics', `Question Analytics (${questionPerf.length})`],
                ['faculty', `Faculty Team (${teachers.length})`],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  activeTab === tabKey
                    ? 'gradient-brand text-white shadow'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading database records...</div>
          ) : activeTab === 'records' ? (
            <div className="space-y-4">
              {/* Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name or roll number..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="all">All Classes / Semesters</option>
                  {classOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="date_desc">Sort: Latest Attempt</option>
                  <option value="score_desc">Sort: Highest Marks</option>
                  <option value="score_asc">Sort: Lowest Marks</option>
                  <option value="pct_desc">Sort: Highest Percentage</option>
                </select>
              </div>

              {filteredResults.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-700">
                  No student examination attempts match your filters yet.
                </div>
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="md:hidden space-y-3">
                    {filteredResults.map((r) => {
                      const gradeInfo = getGradeInfo(Number(r.percentage));
                      return (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-slate-200 bg-white/80 p-4 space-y-2.5 dark:border-blue-500/20 dark:bg-black/65"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">{r.roll_number}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {r.class_semester} • {r.attempt_date}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${gradeInfo.badgeClass}`}>
                              {gradeInfo.grade}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                r.result_status === 'Pass'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {r.total_score}/30 ({Number(r.percentage).toFixed(1)}%)
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <span className="font-mono">
                            L1: {r.level_1_marks} • L2: {r.level_2_marks} • L3: {r.level_3_marks}
                          </span>
                          <span>{formatDurationSeconds(r.time_taken_seconds)}</span>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-blue-500/15">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Alerts: {r.suspicious_activity_count} • Sheet: {r.google_sheets_sync_status}
                          </span>
                          <div className="flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => setSelectedResult(r)}
                              className="font-bold text-blue-600 dark:text-blue-400"
                            >
                              Inspect
                            </button>
                            {r.google_sheets_sync_status !== 'synced' && (
                              <button
                                type="button"
                                onClick={() => void handleRetrySingleSheet(r.id)}
                                disabled={syncingResultId === r.id}
                                className="font-bold text-emerald-600 dark:text-emerald-400 disabled:opacity-50"
                              >
                                {syncingResultId === r.id ? 'Syncing...' : 'Retry'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );})}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600 dark:border-blue-500/20 dark:text-blue-300/80">
                        <th className="py-3 pr-3">Student</th>
                        <th className="py-3 pr-3">Roll No</th>
                        <th className="py-3 pr-3">Class</th>
                        <th className="py-3 pr-3">Attempt ID</th>
                        <th className="py-3 pr-3">Date</th>
                        <th className="py-3 pr-3">L1/L2/L3</th>
                        <th className="py-3 pr-3">Total</th>
                        <th className="py-3 pr-3">%</th>
                        <th className="py-3 pr-3">Grade</th>
                        <th className="py-3 pr-3">Time</th>
                        <th className="py-3 pr-3">Alerts</th>
                        <th className="py-3 pr-3">Status</th>
                        <th className="py-3 pr-3">Sheet Sync</th>
                        <th className="py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-500/10">
                      {filteredResults.map((r) => {
                        const gradeInfo = getGradeInfo(Number(r.percentage));
                        return (
                        <tr key={r.id} className="hover:bg-slate-100/70 dark:hover:bg-blue-500/5">
                          <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100">{r.student_name}</td>
                          <td className="py-3 pr-3 font-mono">{r.roll_number}</td>
                          <td className="py-3 pr-3">{r.class_semester}</td>
                          <td className="py-3 pr-3 font-mono text-[11px]">{r.attempt_id.slice(0, 8)}</td>
                          <td className="py-3 pr-3">{r.attempt_date}</td>
                          <td className="py-3 pr-3 font-mono">
                            {r.level_1_marks}/{r.level_2_marks}/{r.level_3_marks}
                          </td>
                          <td className="py-3 pr-3 font-bold">{r.total_score}/30</td>
                          <td className="py-3 pr-3 font-bold">{Number(r.percentage).toFixed(1)}%</td>
                          <td className="py-3 pr-3">
                            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${gradeInfo.badgeClass}`}>
                              {gradeInfo.grade}
                            </span>
                          </td>
                          <td className="py-3 pr-3">{formatDurationSeconds(r.time_taken_seconds)}</td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full px-2 py-0.5 font-bold ${
                                r.suspicious_activity_count > 0
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {r.suspicious_activity_count}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-bold ${
                                r.result_status === 'Pass'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {r.result_status}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-bold capitalize ${
                                r.google_sheets_sync_status === 'synced'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : r.google_sheets_sync_status === 'failed'
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {r.google_sheets_sync_status}
                            </span>
                          </td>
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedResult(r)}
                                className="font-bold text-violet-600 hover:underline dark:text-cyan-400"
                              >
                                Inspect
                              </button>
                              {r.google_sheets_sync_status !== 'synced' && (
                                <button
                                  type="button"
                                  onClick={() => void handleRetrySingleSheet(r.id)}
                                  disabled={syncingResultId === r.id}
                                  className="font-bold text-emerald-600 hover:underline disabled:opacity-50"
                                >
                                  {syncingResultId === r.id ? 'Syncing...' : 'Retry'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </>
              )}
            </div>
          ) : activeTab === 'not_attempted' ? (
            notAttemptedStudents.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                All registered students have attempted the quiz.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {notAttemptedStudents.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <p className="font-bold text-sm">{s.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {s.roll_number} • {s.class_semester}
                    </p>
                    <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                      Overview: {s.overview_completed_at ? 'Completed' : 'Not started'}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'needs_improvement' ? (
            needsImprovementResults.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No students currently flagged as needing improvement.
              </p>
            ) : (
              <div className="space-y-3">
                {needsImprovementResults.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/40 p-4 dark:border-rose-900/40 dark:bg-rose-950/20"
                  >
                    <div>
                      <p className="font-bold text-sm">
                        {r.student_name} ({r.roll_number}) — {r.class_semester}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Score: {r.total_score}/30 ({Number(r.percentage).toFixed(1)}%) • L1:{' '}
                        {r.level_1_marks}/10, L2: {r.level_2_marks}/10, L3: {r.level_3_marks}/10
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedResult(r)}
                      className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white self-start sm:self-center"
                    >
                      Review Weaknesses
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'faculty' ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 text-xs text-violet-900 dark:border-violet-800/50 dark:bg-violet-950/30 dark:text-violet-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Teachers sign in directly from the login screen using Teacher Access Key:{' '}
                  <strong className="font-mono">{settings?.teacher_invite_code}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {teachers.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-sm">{t.full_name}</p>
                      <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-violet-700 dark:text-violet-300">
                        {t.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{t.email}</p>
                    <p className="text-xs text-slate-500">{t.class_semester || 'Faculty'}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : questionPerf.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Question-wise analytics will populate once students complete attempts.
            </p>
          ) : (
            <div className="space-y-2.5">
              {questionPerf.map((qp) => {
                const diff = getDifficultyMeta(qp.difficulty_level);
                return (
                  <div
                    key={qp.question_id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${diff.badgeClass}`}>
                          {diff.shortLabel}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">{qp.topic}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-medium">{qp.question_text_snapshot}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-display font-bold">{qp.accuracy_pct}% accuracy</p>
                      <p className="text-[11px] text-slate-500">
                        {qp.total_correct}/{qp.total_seen} correct
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <CreateStudentModal
        open={showCreateStudent}
        onClose={() => setShowCreateStudent(false)}
        onCreated={() => void loadDashboardData()}
      />

      <QuizSettingsModal
        open={showSettingsModal}
        settings={settings}
        onClose={() => setShowSettingsModal(false)}
        onSaved={() => void loadDashboardData()}
      />

      <StudentDetailModal
        result={selectedResult}
        allStudentResults={
          selectedResult ? results.filter((r) => r.student_id === selectedResult.student_id) : []
        }
        onClose={() => setSelectedResult(null)}
      />
    </Layout>
  );
}
