import { Check, Copy, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import type { QuizSettings } from '../../types/database';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var payload = JSON.parse(e.postData.contents || '{}');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetName = payload.sheet_name || 'Attempts';
  var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0 && payload.headers) {
    sheet.appendRow(payload.headers);
    sheet.getRange(1, 1, 1, payload.headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  var row = payload.row;
  if (row && row.length) {
    var id = String(row[0] || '');
    var last = sheet.getLastRow();
    if (id && last > 1) {
      var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === id) {
          return ContentService.createTextOutput(JSON.stringify({ ok: true, duplicate: true, rowNumber: i + 2 }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }
    sheet.appendRow(row);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, rowNumber: sheet.getLastRow() }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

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
  const [teacherInviteCode, setTeacherInviteCode] = useState('2026');
  const [appsScriptUrl, setAppsScriptUrl] = useState('');
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [sheetName, setSheetName] = useState('Attempts');
  const [copiedScript, setCopiedScript] = useState(false);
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
    setTeacherInviteCode(settings.teacher_invite_code ?? '2026');
    setAppsScriptUrl(settings.google_apps_script_url ?? '');
    setSpreadsheetId(settings.google_spreadsheet_id ?? '');
    setSheetName(settings.google_sheet_name || 'Attempts');
  }, [settings]);

  if (!open || !settings) return null;

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      notify('success', 'Apps Script copied', 'Paste into Google Sheets → Extensions → Apps Script.');
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      notify('error', 'Copy failed', 'See scripts/google-apps-script.gs in the project.');
    }
  };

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
          teacher_invite_code: teacherInviteCode.trim() || '2026',
          google_apps_script_url: appsScriptUrl.trim() || null,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl max-h-[90vh] overflow-y-auto dark:border-blue-500/30 dark:bg-zinc-950 dark:text-slate-100">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-display font-bold text-fire">
            Examination &amp; Sheet Sync Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-blue-700 dark:text-blue-300/80 mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-700 dark:text-blue-300/80 mb-1">
                Pass Threshold (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={passingPercentage}
                onChange={(e) => setPassingPercentage(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-700 dark:text-blue-300/80 mb-1">
                Anti-Cheat Warning Limit
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={warningLimit}
                onChange={(e) => setWarningLimit(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-700 dark:text-blue-300/80 mb-1">
                Max Attempts / Student
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1 text-slate-800 dark:text-slate-200">
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={isQuizActive}
                onChange={(e) => setIsQuizActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              Examination is currently open for students
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              Allow multiple attempts per student
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={autoSubmitOnLimit}
                onChange={(e) => setAutoSubmitOnLimit(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              Auto-submit attempt when warning limit is reached
            </label>
          </div>

          <div className="border-t border-slate-200 dark:border-blue-500/20 pt-3 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300/80">
              Teacher Login Key
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                Teacher Access Key
              </label>
              <input
                type="text"
                required
                value={teacherInviteCode}
                onChange={(e) => setTeacherInviteCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-blue-500/20 pt-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300/80">
                Google Apps Script (Auto Excel / Sheet Sync)
              </p>
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
              >
                {copiedScript ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedScript ? 'Copied!' : 'Copy Apps Script'}
              </button>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              In Google Sheets → <strong>Extensions → Apps Script</strong>, paste the copied script,
              deploy as <strong>Web app (Anyone)</strong>, and paste the <code>/exec</code> URL below.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                Google Apps Script Web App URL
              </label>
              <input
                type="url"
                value={appsScriptUrl}
                onChange={(e) => setAppsScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Worksheet Tab Name
                </label>
                <input
                  type="text"
                  value={sheetName}
                  onChange={(e) => setSheetName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Spreadsheet ID (Optional Service Acct)
                </label>
                <input
                  type="text"
                  value={spreadsheetId}
                  onChange={(e) => setSpreadsheetId(e.target.value)}
                  placeholder="Optional if using Apps Script"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 dark:border-blue-500/25 dark:bg-black/80 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 dark:border-blue-500/25 dark:text-slate-300"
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
