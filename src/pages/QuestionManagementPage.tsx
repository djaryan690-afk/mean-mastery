import {
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Layout } from '../components/Layout';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import { getDifficultyMeta } from '../lib/quizUtils';
import type { DifficultyLevel, OptionKey, QuestionBankItem } from '../types/database';

interface QuestionFormState {
  id?: string;
  difficulty_level: DifficultyLevel;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation: string;
  is_active: boolean;
}

const EMPTY_FORM: QuestionFormState = {
  difficulty_level: 1,
  topic: 'Basic Calculations',
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  explanation: '',
  is_active: true,
};

export function QuestionManagementPage() {
  const { notify } = useToast();
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [levelTab, setLevelTab] = useState<'all' | DifficultyLevel>('all');
  const [search, setSearch] = useState('');

  const [editingForm, setEditingForm] = useState<QuestionFormState | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadQuestions = useCallback(async () => {
    try {
      const data = await apiFetch<{ questions: QuestionBankItem[] }>('/api/questions');
      setQuestions(data.questions ?? []);
    } catch (err) {
      notify('error', 'Failed to load questions', err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const counts = useMemo(() => {
    const activeByLevel = { 1: 0, 2: 0, 3: 0 };
    questions.forEach((q) => {
      if (q.is_active) activeByLevel[q.difficulty_level] += 1;
    });
    return activeByLevel;
  }, [questions]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (levelTab !== 'all' && q.difficulty_level !== levelTab) return false;
      if (
        term &&
        !q.question_text.toLowerCase().includes(term) &&
        !q.topic.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [levelTab, questions, search]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingForm) return;
    setSaving(true);

    try {
      const payload = {
        difficulty_level: editingForm.difficulty_level,
        topic: editingForm.topic.trim(),
        question_text: editingForm.question_text.trim(),
        option_a: editingForm.option_a.trim(),
        option_b: editingForm.option_b.trim(),
        option_c: editingForm.option_c.trim(),
        option_d: editingForm.option_d.trim(),
        correct_option: editingForm.correct_option,
        explanation: editingForm.explanation.trim(),
        is_active: editingForm.is_active,
      };

      if (editingForm.id) {
        await apiFetch(`/api/questions/${editingForm.id}`, {
          method: 'PUT',
          body: payload,
        });
        notify('success', 'Question updated');
      } else {
        await apiFetch('/api/questions', {
          method: 'POST',
          body: payload,
        });
        notify('success', 'New question added to bank');
      }

      setEditingForm(null);
      setPreviewMode(false);
      await loadQuestions();
    } catch (err) {
      notify('error', 'Save failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (q: QuestionBankItem) => {
    try {
      await apiFetch(`/api/questions/${q.id}`, {
        method: 'PUT',
        body: { is_active: !q.is_active },
      });
      notify('success', q.is_active ? 'Question deactivated' : 'Question activated');
      await loadQuestions();
    } catch (err) {
      notify('error', 'Failed to update status', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDelete = async (q: QuestionBankItem) => {
    try {
      await apiFetch(`/api/questions/${q.id}`, { method: 'DELETE' });
      notify('success', 'Question deleted');
      await loadQuestions();
    } catch (err) {
      notify(
        'warning',
        'Cannot delete used question',
        err instanceof Error
          ? err.message
          : 'This question is referenced in existing attempt snapshots. Deactivate it instead.'
      );
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-3xl border border-white/70 bg-white/85 p-5 backdrop-blur-md shadow-lg dark:border-white/15 dark:bg-zinc-950/80">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-fire">Question Bank Manager</h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Active Pool: Level 1 ({counts[1]}), Level 2 ({counts[2]}), Level 3 ({counts[3]}). Minimum
              10 active questions per level required.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setPreviewMode(false);
              setEditingForm({ ...EMPTY_FORM });
            }}
            className="inline-flex items-center gap-2 rounded-2xl gradient-brand px-5 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Add New Question
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `All (${questions.length})`],
                [1, `Level 1 Beginner (${counts[1]} active)`],
                [2, `Level 2 Intermediate (${counts[2]} active)`],
                [3, `Level 3 Advanced (${counts[3]} active)`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={String(key)}
                type="button"
                onClick={() => setLevelTab(key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  levelTab === key
                    ? 'gradient-brand text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic or question..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Question List */}
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Loading question bank...</div>
        ) : (
          <div className="space-y-3">
            {filtered.map((q) => {
              const diff = getDifficultyMeta(q.difficulty_level);
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-5 transition ${
                    q.is_active
                      ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      : 'border-slate-200/60 bg-slate-100/70 opacity-70 dark:border-slate-800/60 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-lg border px-2.5 py-0.5 text-[11px] font-bold ${diff.badgeClass}`}>
                          {diff.label}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
                          {q.topic}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            q.is_active
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-300/60 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {q.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {q.question_text}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        {(['A', 'B', 'C', 'D'] as const).map((k) => {
                          const text = q[`option_${k.toLowerCase()}` as keyof QuestionBankItem] as string;
                          const isCorrect = q.correct_option === k;
                          return (
                            <div
                              key={k}
                              className={`rounded-xl border px-3 py-2 ${
                                isCorrect
                                  ? 'border-emerald-500/50 bg-emerald-500/10 font-bold text-emerald-800 dark:text-emerald-300'
                                  : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50'
                              }`}
                            >
                              {k}. {text}
                            </div>
                          );
                        })}
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    </div>

                    <div className="flex sm:flex-col gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewMode(false);
                          setEditingForm({ ...q });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleActive(q)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {q.is_active ? 'Deactivate' : 'Activate'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(q)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add/Edit + Preview Modal */}
      {editingForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 max-h-[92vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-display font-bold">
                {editingForm.id ? 'Edit Question' : 'Add New Question'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold dark:border-slate-700"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {previewMode ? 'Back to Editor' : 'Preview Student View'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingForm(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {previewMode ? (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-violet-600 px-2.5 py-1 text-xs font-bold text-white">
                    Level {editingForm.difficulty_level}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">{editingForm.topic}</span>
                </div>
                <p className="text-base font-display font-bold">
                  {editingForm.question_text || 'Question text preview...'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {(['A', 'B', 'C', 'D'] as const).map((k) => (
                    <div
                      key={k}
                      className={`flex items-center gap-3 rounded-xl border bg-white p-3 text-sm dark:bg-slate-900 ${
                        editingForm.correct_option === k
                          ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span className="font-bold">{k}.</span>
                      <span>
                        {editingForm[`option_${k.toLowerCase()}` as keyof QuestionFormState] as string}
                      </span>
                      {editingForm.correct_option === k && (
                        <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-500" />
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Solution:</strong> {editingForm.explanation}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      Difficulty Level
                    </label>
                    <select
                      value={editingForm.difficulty_level}
                      onChange={(e) =>
                        setEditingForm({
                          ...editingForm,
                          difficulty_level: Number(e.target.value) as DifficultyLevel,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value={1}>Level 1 — Beginner</option>
                      <option value={2}>Level 2 — Intermediate</option>
                      <option value={3}>Level 3 — Advanced</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Topic</label>
                    <input
                      type="text"
                      required
                      value={editingForm.topic}
                      onChange={(e) => setEditingForm({ ...editingForm, topic: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Question Text
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={editingForm.question_text}
                    onChange={(e) =>
                      setEditingForm({ ...editingForm, question_text: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['A', 'B', 'C', 'D'] as const).map((k) => {
                    const field = `option_${k.toLowerCase()}` as
                      | 'option_a'
                      | 'option_b'
                      | 'option_c'
                      | 'option_d';
                    return (
                      <div key={k}>
                        <label className="block text-xs font-bold text-slate-500 mb-1">
                          Option {k}
                        </label>
                        <input
                          type="text"
                          required
                          value={editingForm[field]}
                          onChange={(e) =>
                            setEditingForm({ ...editingForm, [field]: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">
                      Correct Option
                    </label>
                    <select
                      value={editingForm.correct_option}
                      onChange={(e) =>
                        setEditingForm({
                          ...editingForm,
                          correct_option: e.target.value as OptionKey,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="A">Option A</option>
                      <option value="B">Option B</option>
                      <option value="C">Option C</option>
                      <option value="D">Option D</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2 text-sm font-semibold pt-4">
                    <input
                      type="checkbox"
                      checked={editingForm.is_active}
                      onChange={(e) =>
                        setEditingForm({ ...editingForm, is_active: e.target.checked })
                      }
                      className="h-4 w-4 accent-violet-600"
                    />
                    Question is active in randomizer pool
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1">
                    Mathematical Solution / Explanation
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={editingForm.explanation}
                    onChange={(e) =>
                      setEditingForm({ ...editingForm, explanation: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingForm(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl gradient-brand px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Publish Question'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
