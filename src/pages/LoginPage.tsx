import { motion } from 'framer-motion';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  KeyRound,
  Moon,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ParticlesBackground } from '../components/ParticlesBackground';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { profile, signInStudent, signInTeacher, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'student' | 'teacher'>('student');

  // Student Login state (Roll No + Class / Semester only)
  const [rollNumber, setRollNumber] = useState('');
  const [classSemester, setClassSemester] = useState('');

  // Teacher Login state (Teacher Access Key only)
  const [accessKey, setAccessKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!loading && profile) {
    return (
      <Navigate
        to={profile.role === 'teacher' || profile.role === 'admin' ? '/teacher' : '/dashboard'}
        replace
      />
    );
  }

  const handleStudentLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!rollNumber.trim() || !classSemester.trim()) {
      setErrorMsg('Please enter both your Roll Number and Class / Semester.');
      return;
    }

    setSubmitting(true);
    try {
      const signedProfile = await signInStudent(rollNumber, classSemester);
      notify('success', `Welcome, ${signedProfile.roll_number}`);
      navigate('/dashboard');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in.';
      setErrorMsg(message);
      notify('error', 'Sign in failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!accessKey.trim()) {
      setErrorMsg('Please enter the Teacher Access Key.');
      return;
    }

    setSubmitting(true);
    try {
      await signInTeacher(accessKey);
      notify('success', 'Welcome to Teacher Dashboard');
      navigate('/teacher');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid Teacher Access Key.';
      setErrorMsg(message);
      notify('error', 'Teacher login failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-transparent text-slate-900 dark:text-slate-50 flex flex-col justify-between px-4 py-5 sm:px-6">
      <ParticlesBackground />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
        <div className="rounded-2xl border border-white/70 bg-white/85 px-4 py-2 backdrop-blur-md shadow-lg dark:border-white/15 dark:bg-zinc-950/80">
          <BrandLogo size="md" showTagline />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/70 bg-white/85 px-3.5 py-2.5 text-xs font-bold text-slate-800 shadow-lg backdrop-blur-md hover:bg-white dark:border-white/15 dark:bg-zinc-950/80 dark:text-blue-300 dark:hover:bg-zinc-900 transition"
          aria-label="Toggle light or dark theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </div>

      <div className="relative z-10 mx-auto my-4 sm:my-8 grid w-full max-w-6xl grid-cols-1 items-center gap-6 lg:gap-8 lg:grid-cols-12">
        {/* Left Hero Card (appears below Login on mobile) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="order-2 lg:order-1 lg:col-span-7 space-y-5 sm:space-y-6 rounded-3xl border border-white/70 bg-white/85 p-6 sm:p-8 backdrop-blur-xl shadow-2xl dark:border-white/15 dark:bg-zinc-950/80"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            Simple Daily-Life Arithmetic Mean Quiz
          </div>

          <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.12]">
            Master{' '}
            <span className="text-fire">Arithmetic Mean</span>{' '}
            with Everyday Examples.
          </h1>

          <p className="max-w-xl text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Sign in with just your Roll Number and Class / Semester to attempt 30 simple daily-life
            questions equally divided across 3 progressive levels.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {[
              { label: '30 Questions', sub: '10 per Level (L1, L2, L3)', border: 'border-blue-500/35' },
              { label: 'Daily Life', sub: 'Unique Set Per Student', border: 'border-emerald-500/35' },
              { label: 'Teacher Key', sub: 'Instant Faculty Access', border: 'border-rose-500/35' },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`rounded-2xl border ${stat.border} bg-white/80 p-4 shadow-sm backdrop-blur dark:bg-zinc-900/80`}
              >
                <p className="text-base font-display font-bold text-fire">{stat.label}</p>
                <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  {stat.sub}
                </p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Auth Card (appears first on mobile) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1 }}
          className="order-1 lg:order-2 lg:col-span-5"
        >
          <div className="rounded-3xl border border-white/70 bg-white/90 p-6 sm:p-8 shadow-2xl shadow-blue-950/20 backdrop-blur-xl dark:border-blue-500/25 dark:bg-zinc-950/85 dark:shadow-blue-950/40">
            {/* Mode Switcher */}
            <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5 dark:border-blue-500/20 dark:bg-black/80">
              <button
                type="button"
                onClick={() => {
                  setMode('student');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                  mode === 'student'
                    ? 'gradient-brand text-white shadow shadow-blue-600/30'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Student Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('teacher');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                  mode === 'teacher'
                    ? 'gradient-brand text-white shadow shadow-blue-600/30'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Teacher Login
              </button>
            </div>

            {errorMsg && (
              <div className="mb-5 rounded-2xl border border-rose-400 bg-rose-50 p-3.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            {mode === 'student' ? (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-display font-bold text-fire">Student Login</h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Enter your Roll Number and Class / Semester.
                  </p>
                </div>

                <form onSubmit={handleStudentLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="student-roll"
                      className="block text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-1.5"
                    >
                      Roll Number
                    </label>
                    <div className="relative">
                      <Hash className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600 dark:text-emerald-400/80" />
                      <input
                        id="student-roll"
                        type="text"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="e.g. BCA26-001"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-4 text-base sm:text-sm uppercase text-slate-900 placeholder:normal-case placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20 dark:border-blue-500/30 dark:bg-black/80 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:bg-black"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student-class"
                      className="block text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-1.5"
                    >
                      Class / Semester
                    </label>
                    <div className="relative">
                      <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600 dark:text-emerald-400/80" />
                      <input
                        id="student-class"
                        type="text"
                        value={classSemester}
                        onChange={(e) => setClassSemester(e.target.value)}
                        placeholder="e.g. BCA Sem 2"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-4 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/20 dark:border-blue-500/30 dark:bg-black/80 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-emerald-400 dark:focus:bg-black"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-2xl gradient-brand py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    {submitting ? 'Signing In...' : 'Enter MEAN MASTERY'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-display font-bold text-fire">Teacher Login</h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Enter your Teacher Access Key to open the Teacher Dashboard.
                  </p>
                </div>

                <form onSubmit={handleTeacherLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="teacher-access-key"
                      className="block text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 mb-1.5"
                    >
                      Teacher Access Key
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-500 dark:text-rose-400/80" />
                      <input
                        id="teacher-access-key"
                        type={showKey ? 'text' : 'password'}
                        value={accessKey}
                        onChange={(e) => setAccessKey(e.target.value)}
                        placeholder="Enter Teacher Access Key"
                        className="w-full rounded-2xl border border-slate-300 bg-slate-50 py-3 pl-10 pr-11 text-base sm:text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-rose-500/20 dark:border-blue-500/30 dark:bg-black/80 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-rose-400 dark:focus:bg-black"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                        aria-label={showKey ? 'Hide access key' : 'Show access key'}
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-2xl gradient-brand py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    {submitting ? 'Verifying...' : 'Open Teacher Dashboard'}
                  </button>
                </form>
              </>
            )}
          </div>
        </motion.div>
      </div>

      <footer className="relative z-10 mx-auto w-full max-w-6xl text-center">
        <span className="inline-block rounded-full border border-white/60 bg-white/80 px-4 py-1.5 text-xs font-medium text-slate-700 backdrop-blur dark:border-white/15 dark:bg-zinc-950/75 dark:text-slate-200">
          MEAN MASTERY • Simple Arithmetic Mean Quiz
        </span>
      </footer>
    </div>
  );
}
