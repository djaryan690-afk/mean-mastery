import { X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import type { QuizSettings } from '../../types/database';

interface QuizSettingsModalProps {
  open: boolean;
  settings: QuizSettings | null;
  onClose: () => void;
  onSaved: () => void;
}

export function QuizSettingsModal({ open, settings, onClose, onSaved }: QuizSettingsModalProps) {
  const { notify } = useToast();
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passingPercentage, setPassingPercentage] = useState(40);
  const [warningLimit, setWarningLimit] = useState(3);
  const [autoSubmitOnLimit, setAutoSubmitOnLimit] = useState(false);
  const [allowMultiple, setAllowMultiple] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState(5);
  const [isQuizActive, setIsQuizActive] = useState(true);
  const [teacherInviteCode, setTeacherInviteCode] = useState('MEAN-TEACHER-2026');
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [sheetName, setSheetName] = useState('Attempts');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setDurationMinutes(settings.duration_minutes);
    setPassingPercentage(settings.passing_percentage);
    setWarningLimit(settings.warning_limit);
    setAutoSubmitOnLimit(settings.auto_submit_on_warning_limit);
    setAllowMultiple(settings.allow_multiple_attempts);
    setMaxAttempts(settings.max_attempts_per_student);
    setIsQuizActive(settings.is_quiz_active);
    setTeacherInviteCode(settings.teacher_invite_code ?? 'MEAN-TEACHER-2026');
    setSpreadsheetId(settings.google_spreadsheet_id ?? '');
    setSheetName(settings.google_sheet_name || 'Attempts');
  }, [settings]);

  if (!open || !settings) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/teacher/settings', {
        method: 'PUT',
        body: {
          duration_minutes: durationMinutes,
          passing_percentage: passingPercentage,
          warning_limit: warningLimit,
          auto_submit_on_warning_limit: autoSubmitOnLimit,
          allow_multiple_attempts: allowMultiple,
          max_attempts_per_student: maxAttempts,
          is_quiz_active: isQuizActive,
          teacher_invite_code: teacherInviteCode.trim() || 'MEAN-TEACHER-2026',
          google_spreadsheet_id: spreadsheetId.trim() || null,
          google_sheet_name: sheetName.trim() || 'Attempts',
        },
      });
      notify('success', 'Quiz settings updated');
      onSaved();
      onClose();
    } catch (err) {
      notify('error', 'Failed to save settings', err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[90vh] overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-display font-bold">Examination &amp; Faculty Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Pass Threshold (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={passingPercentage}
                onChange={(e) => setPassingPercentage(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Anti-Cheat Warning Limit
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={warningLimit}
                onChange={(e) => setWarningLimit(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Max Attempts / Student
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={isQuizActive}
                onChange={(e) => setIsQuizActive(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Examination is currently open for students
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Allow multiple attempts per student
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={autoSubmitOnLimit}
                onChange={(e) => setAutoSubmitOnLimit(e.target.checked)}
                className="h-4 w-4 accent-violet-600"
              />
              Auto-submit attempt when warning limit is reached
            </label>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Teacher Login Key
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Teacher Access Key
              </label>
              <input
                type="text"
                required
                value={teacherInviteCode}
                onChange={(e) => setTeacherInviteCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Google Sheets Destination
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Google Spreadsheet ID
              </label>
              <input
                type="text"
                value={spreadsheetId}
                onChange={(e) => setSpreadsheetId(e.target.value)}
                placeholder="Paste Spreadsheet ID from docs.google.com/spreadsheets/d/<ID>/edit"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Worksheet Tab Name
              </label>
              <input
                type="text"
                value={sheetName}
                onChange={(e) => setSheetName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl gradient-brand px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
