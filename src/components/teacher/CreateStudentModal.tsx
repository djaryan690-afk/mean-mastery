import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';

interface CreateStudentModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateStudentModal({ open, onClose, onCreated }: CreateStudentModalProps) {
  const { notify } = useToast();
  const [rollNumber, setRollNumber] = useState('');
  const [classSemester, setClassSemester] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        created: Array<{ roll_number: string; class_semester: string }>;
      }>('/api/teacher/students', {
        method: 'POST',
        body: {
          roll_number: rollNumber,
          class_semester: classSemester,
        },
      });

      const createdStudent = res.created?.[0];
      notify(
        'success',
        'Student added',
        createdStudent
          ? `${createdStudent.roll_number} • ${createdStudent.class_semester}`
          : 'Student ready.'
      );
      setRollNumber('');
      setClassSemester('');
      onCreated();
      onClose();
    } catch (err) {
      notify('error', 'Could not add student', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-display font-bold">Add Student</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Roll Number
            </label>
            <input
              type="text"
              required
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. BCA26-014"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm uppercase dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Class / Semester
            </label>
            <input
              type="text"
              required
              value={classSemester}
              onChange={(e) => setClassSemester(e.target.value)}
              placeholder="e.g. BCA Sem 2"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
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
              disabled={submitting}
              className="rounded-xl gradient-brand px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-60"
            >
              {submitting ? 'Adding...' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
