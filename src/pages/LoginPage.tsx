import { motion } from 'framer-motion';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Hash,
  KeyRound,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ParticlesBackground } from '../components/ParticlesBackground';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { profile, signInStudent, signInTeacher, loading } = useAuth();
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
    <div className="min-h-screen relative overflow-hidden bg-[#040406] text-orange-50 flex flex-col justify-between px-4 py-5 sm:px-6">
      <ParticlesBackground />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between">
        <BrandLogo size="md" showTagline />
      </div>

      <div className="relative z-10 mx-auto my-4 sm:my-8 grid w-full max-w-6xl grid-cols-1 items-center gap-6 lg:gap-8 lg:grid-cols-12">
        {/* Left Hero Card (appears below Login on mobile) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="order-2 lg:order-1 lg:col-span-7 space-y-5 sm:space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-500/35 bg-orange-500/10 px-4 py-1.5 text-xs font-bold text-orange-300">
            <Sparkles className="h-3.5 w-3.5 text-red-400" />
            Simple Daily-Life Arithmetic Mean Quiz
          </div>

          <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight text-orange-50 leading-[1.12]">
            Master{' '}
            <span className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 bg-clip-text text-transparent">
              Arithmetic Mean
            </span>{' '}
            with Everyday Examples.
          </h1>

          <p className="max-w-xl text-base text-orange-200/80 leading-relaxed">
            Sign in with just your Roll Number and Class / Semester to attempt 30 simple daily-life
            questions equally divided across 3 progressive levels.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {[
              { label: '30 Questions', sub: '10 per Level (L1, L2, L3)' },
              { label: 'Daily Life', sub: 'Unique Set Per Student' },
              { label: 'Teacher Key', sub: 'Instant Faculty Access' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-orange-500/20 bg-zinc-950/75 p-4 shadow-sm backdrop-blur"
              >
                <p className="text-base font-display font-bold text-fire">{stat.label}</p>
                <p className="mt-0.5 text-xs font-medium text-orange-200/75">{stat.sub}</p>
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
          <div className="rounded-3xl border border-orange-500/25 bg-zinc-950/85 p-6 sm:p-8 shadow-2xl shadow-red-950/40 backdrop-blur-xl">
            {/* Mode Switcher */}
            <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-orange-500/20 bg-black/80 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setMode('student');
                  setErrorMsg(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                  mode === 'student'
                    ? 'gradient-brand text-white shadow shadow-orange-600/30'
                    : 'text-orange-200/75 hover:text-orange-100'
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
                    ? 'gradient-brand text-white shadow shadow-orange-600/30'
                    : 'text-orange-200/75 hover:text-orange-100'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Teacher Login
              </button>
            </div>

            {errorMsg && (
              <div className="mb-5 rounded-2xl border border-red-500/40 bg-red-950/60 p-3.5 text-xs font-medium text-red-200">
                {errorMsg}
              </div>
            )}

            {mode === 'student' ? (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-display font-bold text-fire">Student Login</h2>
                  <p className="mt-1 text-xs text-orange-200/75">
                    Enter your Roll Number and Class / Semester.
                  </p>
                </div>

                <form onSubmit={handleStudentLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="student-roll"
                      className="block text-xs font-bold uppercase tracking-wider text-orange-300 mb-1.5"
                    >
                      Roll Number
                    </label>
                    <div className="relative">
                      <Hash className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-orange-400/70" />
                      <input
                        id="student-roll"
                        type="text"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="e.g. BCA26-001"
                        className="w-full rounded-2xl border border-orange-500/25 bg-black/80 py-3 pl-10 pr-4 text-base sm:text-sm uppercase text-orange-50 placeholder:normal-case placeholder:text-orange-200/40 focus:border-orange-500 focus:bg-black focus:outline-none focus:ring-4 focus:ring-orange-500/20"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="student-class"
                      className="block text-xs font-bold uppercase tracking-wider text-orange-300 mb-1.5"
                    >
                      Class / Semester
                    </label>
                    <div className="relative">
                      <GraduationCap className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-orange-400/70" />
                      <input
                        id="student-class"
                        type="text"
                        value={classSemester}
                        onChange={(e) => setClassSemester(e.target.value)}
                        placeholder="e.g. BCA Sem 2"
                        className="w-full rounded-2xl border border-orange-500/25 bg-black/80 py-3 pl-10 pr-4 text-base sm:text-sm text-orange-50 placeholder:text-orange-200/40 focus:border-orange-500 focus:bg-black focus:outline-none focus:ring-4 focus:ring-orange-500/20"
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-2xl gradient-brand py-3.5 text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    {submitting ? 'Signing In...' : 'Enter MEAN MASTERY'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="text-xl font-display font-bold text-fire">Teacher Login</h2>
                  <p className="mt-1 text-xs text-orange-200/75">
                    Enter your Teacher Access Key to open the Teacher Dashboard.
                  </p>
                </div>

                <form onSubmit={handleTeacherLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="teacher-access-key"
                      className="block text-xs font-bold uppercase tracking-wider text-orange-300 mb-1.5"
                    >
                      Teacher Access Key
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-orange-400/70" />
                      <input
                        id="teacher-access-key"
                        type={showKey ? 'text' : 'password'}
                        value={accessKey}
                        onChange={(e) => setAccessKey(e.target.value)}
                        placeholder="Enter Teacher Access Key"
                        className="w-full rounded-2xl border border-orange-500/25 bg-black/80 py-3 pl-10 pr-11 text-base sm:text-sm font-mono text-orange-50 placeholder:font-sans placeholder:text-orange-200/40 focus:border-orange-500 focus:bg-black focus:outline-none focus:ring-4 focus:ring-orange-500/20"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-orange-300/70 hover:text-orange-200"
                        aria-label={showKey ? 'Hide access key' : 'Show access key'}
                      >
                        {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-2xl gradient-brand py-3.5 text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
                  >
                    {submitting ? 'Verifying...' : 'Open Teacher Dashboard'}
                  </button>
                </form>
              </>
            )}
          </div>
        </motion.div>
      </div>

      <footer className="relative z-10 mx-auto w-full max-w-6xl text-center text-xs text-orange-300/60">
        MEAN MASTERY • Simple Arithmetic Mean Quiz
      </footer>
    </div>
  );
}
