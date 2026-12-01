import { ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDurationSeconds } from '../../lib/quizUtils';
import { apiFetch } from '../../lib/api';
import type { ActivityEvent, QuizResult } from '../../types/database';

interface StudentDetailModalProps {
  result: QuizResult | null;
  allStudentResults: QuizResult[];
  onClose: () => void;
}

export function StudentDetailModal({
  result,
  allStudentResults,
  onClose,
}: StudentDetailModalProps) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  useEffect(() => {
    if (!result) return;
    let mounted = true;

    apiFetch<{ events: ActivityEvent[] }>(`/api/teacher/attempts/${result.attempt_id}/events`)
      .then((res) => {
        if (!mounted) return;
        setEvents(res.events ?? []);
      })
      .finally(() => {
        if (mounted) setLoadingEvents(false);
      });

    return () => {
      mounted = false;
    };
  }, [result]);

  if (!result) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl font-display font-bold">{result.student_name}</h3>
            <p className="text-xs text-slate-500">
              {result.roll_number} • {result.class_semester}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500">Score</p>
            <p className="text-lg font-display font-bold">{result.total_score}/30</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500">Percentage</p>
            <p className="text-lg font-display font-bold">{Number(result.percentage).toFixed(1)}%</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500">L1 / L2 / L3</p>
            <p className="text-lg font-display font-bold">
              {result.level_1_marks}/{result.level_2_marks}/{result.level_3_marks}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] font-bold text-slate-500">Time Taken</p>
            <p className="text-lg font-display font-bold">
              {formatDurationSeconds(result.time_taken_seconds)}
            </p>
          </div>
        </div>

        {/* Previous Attempts for this student */}
        <div>
          <h4 className="text-sm font-display font-bold mb-2">
            All Attempts by {result.student_name} ({allStudentResults.length})
          </h4>
          <div className="space-y-2">
            {allStudentResults.map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2 text-xs dark:border-slate-800"
              >
                <span>
                  {new Date(att.submitted_at).toLocaleString()} —{' '}
                  <strong>
                    {att.total_score}/30 ({Number(att.percentage).toFixed(1)}%)
                  </strong>{' '}
                  • {att.performance_category}
                </span>
                <Link
                  to={`/result/${att.attempt_id}`}
                  className="font-bold text-violet-600 hover:underline dark:text-cyan-400"
                >
                  Open Answers
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Anti-Cheating Activity Log */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            <h4 className="text-sm font-display font-bold">
              Anti-Cheating Activity Log (Attempt {result.attempt_id.slice(0, 8)})
            </h4>
          </div>

          {loadingEvents ? (
            <p className="text-xs text-slate-500">Loading activity events...</p>
          ) : events.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">
              No suspicious activity events recorded for this attempt.
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2 text-xs dark:border-amber-900/40 dark:bg-amber-950/20"
                >
                  <div>
                    <span className="font-bold uppercase text-amber-800 dark:text-amber-300">
                      {ev.event_type.replace('_', ' ')}
                    </span>
                    {ev.details && <span className="ml-2 text-slate-600 dark:text-slate-300">{ev.details}</span>}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(ev.occurred_at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
