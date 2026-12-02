import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Coins,
  Compass,
  Lightbulb,
  ShoppingBag,
  Thermometer,
  Trophy,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface DailyLifeExample {
  id: string;
  title: string;
  icon: typeof Wallet;
  color: string;
  values: number[];
  unit: string;
  context: string;
}

const DAILY_EXAMPLES: DailyLifeExample[] = [
  {
    id: 'expenditure',
    title: 'Average Daily Expenditure',
    icon: Wallet,
    color: 'from-violet-600 to-indigo-600',
    values: [60, 80, 70, 90, 100],
    unit: '₹',
    context: 'Campus canteen & travel spending over 5 weekdays',
  },
  {
    id: 'marks',
    title: 'Average Examination Marks',
    icon: Award,
    color: 'from-blue-600 to-cyan-500',
    values: [78, 84, 90, 72, 86],
    unit: 'marks',
    context: '5 semester subject scores out of 100',
  },
  {
    id: 'cricket',
    title: 'Average Cricket Scores',
    icon: Trophy,
    color: 'from-emerald-500 to-teal-500',
    values: [45, 62, 38, 75, 50],
    unit: 'runs',
    context: 'Batting scores across 5 college tournament innings',
  },
  {
    id: 'temperature',
    title: 'Average Temperature',
    icon: Thermometer,
    color: 'from-amber-500 to-orange-500',
    values: [28, 31, 29, 33, 34],
    unit: '°C',
    context: 'Noon temperature readings recorded over 5 days',
  },
  {
    id: 'shopping',
    title: 'Average Shopping Expenses',
    icon: ShoppingBag,
    color: 'from-pink-600 to-rose-500',
    values: [420, 680, 540, 760],
    unit: '₹',
    context: 'Weekend bills across 4 retail stores',
  },
  {
    id: 'travel',
    title: 'Average Travel Time',
    icon: Compass,
    color: 'from-cyan-600 to-sky-500',
    values: [32, 40, 35, 45, 38],
    unit: 'min',
    context: 'Daily commute duration to college over 5 days',
  },
  {
    id: 'pocket',
    title: 'Average Pocket Money',
    icon: Coins,
    color: 'from-purple-600 to-fuchsia-500',
    values: [200, 250, 300, 250],
    unit: '₹',
    context: 'Weekly allowance among 4 hostel friends',
  },
];

const SOLVED_EXAMPLES = [
  {
    title: 'Example 1: Average Examination Marks (Direct Formula)',
    problem:
      'A student scored 74, 82, 68, 90, and 86 in five college assessments. Find the arithmetic mean.',
    steps: [
      'Identify observations: 74, 82, 68, 90, 86 (Total count n = 5).',
      'Compute the sum: 74 + 82 + 68 + 90 + 86 = 400.',
      'Apply the formula: Mean = Sum / n = 400 / 5 = 80 marks.',
    ],
    answer: '80 marks',
  },
  {
    title: 'Example 2: Weighted Shopping Cost (Two-Step Sum)',
    problem:
      'Riya bought 3 notebooks at ₹50 each and 2 pens at ₹25 each. What is the mean price per item?',
    steps: [
      'Find total cost: (3 × ₹50) + (2 × ₹25) = ₹150 + ₹50 = ₹200.',
      'Find total number of items: 3 + 2 = 5 items.',
      'Divide total cost by total items: Mean = ₹200 / 5 = ₹40 per item.',
    ],
    answer: '₹40 per item',
  },
  {
    title: 'Example 3: Finding a Missing Observation (Reverse Mean)',
    problem:
      'The mean of 4 daily expenses is ₹120. If three days were ₹100, ₹130, and ₹110, find the 4th day expense.',
    steps: [
      'Use Sum = Mean × Count: Total for 4 days = ₹120 × 4 = ₹480.',
      'Add the 3 known expenses: ₹100 + ₹130 + ₹110 = ₹340.',
      'Subtract from the total: 4th day = ₹480 − ₹340 = ₹140.',
    ],
    answer: '₹140',
  },
];

export function MeanOverviewPage() {
  const { profile, markOverviewCompleted } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [selectedExampleId, setSelectedExampleId] = useState<string>(DAILY_EXAMPLES[0].id);
  const [revealedSteps, setRevealedSteps] = useState<Record<number, number>>({ 0: 3, 1: 1, 2: 1 });
  const [practiceAnswer, setPracticeAnswer] = useState('');
  const [practiceChecked, setPracticeChecked] = useState<'correct' | 'wrong' | null>(null);
  const [startingQuiz, setStartingQuiz] = useState(false);

  // Interactive sandbox numbers
  const [sandboxValues, setSandboxValues] = useState<number[]>([20, 40, 60, 80]);
  const sandboxSum = sandboxValues.reduce((a, b) => a + b, 0);
  const sandboxMean = sandboxSum / sandboxValues.length;

  const activeExample =
    DAILY_EXAMPLES.find((ex) => ex.id === selectedExampleId) ?? DAILY_EXAMPLES[0];
  const activeSum = activeExample.values.reduce((a, b) => a + b, 0);
  const activeMean = activeSum / activeExample.values.length;

  const checkPractice = () => {
    const val = Number(practiceAnswer.trim());
    if (val === 45) {
      setPracticeChecked('correct');
    } else {
      setPracticeChecked('wrong');
    }
  };

  const handleStartQuiz = async () => {
    setStartingQuiz(true);
    try {
      await markOverviewCompleted();
      navigate('/quiz');
    } catch (err) {
      notify(
        'error',
        'Could not save progress',
        err instanceof Error ? err.message : 'Please check your connection.'
      );
    } finally {
      setStartingQuiz(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 space-y-8">
        {/* Title & Definition Hero */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-white/70 bg-white/85 p-6 sm:p-8 shadow-xl backdrop-blur dark:border-blue-500/25 dark:bg-zinc-950/85"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/15 border border-blue-500/30 px-3.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
                <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Pre-Assessment Interactive Concept Module
              </div>
              <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight text-fire">
                Understanding Arithmetic Mean
              </h1>
              <p className="text-base sm:text-lg text-slate-700 dark:text-slate-200 leading-relaxed">
                <strong>Arithmetic Mean</strong> is the average value of a given set of
                observations. It represents a single central value that summarizes the entire data
                set evenly.
              </p>
            </div>

            {/* Formula Presentation */}
            <div className="rounded-3xl gradient-brand p-6 text-white shadow-xl shadow-blue-950/40 lg:min-w-[340px]">
              <p className="text-xs font-bold uppercase tracking-widest text-white/80">
                Core Formula
              </p>
              <div className="mt-3 flex items-center gap-3 font-display">
                <span className="text-xl sm:text-2xl font-bold">Mean (x̄) =</span>
                <div className="flex flex-col items-center text-center">
                  <span className="border-b-2 border-white/80 px-2 pb-1 text-sm sm:text-base font-bold">
                    Sum of all observations
                  </span>
                  <span className="pt-1 text-sm sm:text-base font-bold">
                    Total number of observations
                  </span>
                </div>
              </div>
              <p className="mt-3 text-xs text-white/85">
                Reverse rule: <strong>Sum = Mean × Total Observations</strong>
              </p>
            </div>
          </div>
        </motion.section>

        {/* Interactive Daily-Life Examples (7 Scenarios) */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-white/70 bg-white/85 p-4 backdrop-blur-md dark:border-white/15 dark:bg-zinc-950/80">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-fire">
              Daily-Life Applications of Arithmetic Mean
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Select any real-life card below to inspect how the mean is computed step by step.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {DAILY_EXAMPLES.map((ex) => {
              const Icon = ex.icon;
              const isSelected = ex.id === selectedExampleId;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setSelectedExampleId(ex.id)}
                  className={`flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-violet-500 bg-violet-500/10 shadow-md dark:border-cyan-400 dark:bg-cyan-500/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${ex.color} text-white shadow-sm`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold leading-snug text-slate-900 dark:text-white">
                    {ex.title}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.div
            key={activeExample.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-display font-bold">{activeExample.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{activeExample.context}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeExample.values.map((v, i) => (
                    <span
                      key={`${activeExample.id}-${i}`}
                      className="rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-sm font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {activeExample.unit === '₹' ? `₹${v}` : `${v} ${activeExample.unit}`}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl gradient-brand-soft border border-violet-300/50 dark:border-violet-700/40 p-4 md:min-w-[280px]">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Sum = {activeExample.values.join(' + ')} = <strong>{activeSum}</strong>
                </p>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                  Observations (n) = <strong>{activeExample.values.length}</strong>
                </p>
                <p className="mt-2 text-lg font-display font-bold text-violet-700 dark:text-cyan-300">
                  Mean = {activeSum} / {activeExample.values.length} ={' '}
                  {activeExample.unit === '₹'
                    ? `₹${activeMean}`
                    : `${activeMean} ${activeExample.unit}`}
                </p>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Interactive Mean Balance Sandbox */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
            <h2 className="text-lg font-display font-bold">
              Interactive Mean Explorer — Adjust Values &amp; Watch the Mean Shift
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sandboxValues.map((val, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span>Observation #{idx + 1}</span>
                  <span className="font-mono text-violet-600 dark:text-cyan-300">{val}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={val}
                  onChange={(e) => {
                    const next = [...sandboxValues];
                    next[idx] = Number(e.target.value);
                    setSandboxValues(next);
                  }}
                  className="w-full accent-violet-600"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800/70">
            <span className="text-sm font-semibold">
              Sum = <strong className="font-mono">{sandboxSum}</strong> • Count ={' '}
              <strong className="font-mono">{sandboxValues.length}</strong>
            </span>
            <span className="text-base font-display font-bold text-blue-700 dark:text-cyan-300">
              Live Arithmetic Mean = {sandboxMean.toFixed(2)}
            </span>
          </div>
        </section>

        {/* 3 Step-by-Step Solved Examples */}
        <section className="space-y-4">
          <div className="inline-block rounded-2xl border border-white/70 bg-white/85 px-4 py-2.5 backdrop-blur-md dark:border-white/15 dark:bg-zinc-950/80">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-fire">
              Step-by-Step Solved Examples
            </h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {SOLVED_EXAMPLES.map((ex, idx) => {
              const stepCount = revealedSteps[idx] ?? 1;
              return (
                <div
                  key={ex.title}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-3">
                    <span className="inline-block rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-700 dark:text-cyan-300">
                      Solved Example {idx + 1}
                    </span>
                    <h3 className="text-base font-display font-bold">{ex.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {ex.problem}
                    </p>

                    <div className="space-y-2 pt-1">
                      {ex.steps.slice(0, stepCount).map((step, sIdx) => (
                        <div
                          key={sIdx}
                          className="rounded-xl bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                        >
                          <strong className="text-violet-600 dark:text-cyan-400">
                            Step {sIdx + 1}:
                          </strong>{' '}
                          {step}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    {stepCount < ex.steps.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedSteps((prev) => ({ ...prev, [idx]: stepCount + 1 }))
                        }
                        className="text-xs font-bold text-violet-600 hover:underline dark:text-cyan-400"
                      >
                        Reveal Next Step ({stepCount}/{ex.steps.length})
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        Answer: {ex.answer}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick Practice Warmup + Start Quiz CTA */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              <h2 className="text-lg font-display font-bold">Quick Warm-Up Practice</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              A student scored <strong>35, 45, 50, and 50</strong> runs in 4 cricket innings. What
              is the student&apos;s batting mean?
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="number"
                value={practiceAnswer}
                onChange={(e) => {
                  setPracticeAnswer(e.target.value);
                  setPracticeChecked(null);
                }}
                placeholder="Enter your answer"
                className="w-44 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={checkPractice}
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 transition"
              >
                Check Answer
              </button>
            </div>
            {practiceChecked === 'correct' && (
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                Correct! (35 + 45 + 50 + 50) / 4 = 180 / 4 = 45 runs.
              </p>
            )}
            {practiceChecked === 'wrong' && (
              <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                Not quite. Hint: Add all 4 numbers first (180) and divide by 4.
              </p>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl gradient-brand p-6 text-white shadow-xl shadow-red-950/40">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Ready for Assessment?
              </p>
              <h2 className="text-xl font-display font-bold">
                Launch Your 30-Question Examination
              </h2>
              <p className="text-xs text-white/85 leading-relaxed">
                10 Level 1 + 10 Level 2 + 10 Level 3 daily-life questions. Unique question set
                generated per student with auto-save and instant scoring.
              </p>
            </div>

            <button
              type="button"
              onClick={handleStartQuiz}
              disabled={startingQuiz}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-black/90 border border-orange-400/40 px-5 py-3.5 text-sm font-bold text-orange-300 shadow-lg hover:bg-black disabled:opacity-60 transition"
            >
              {startingQuiz
                ? 'Preparing Quiz...'
                : profile?.overview_completed_at
                ? 'Start Quiz Now'
                : 'Complete Overview & Start Quiz'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </Layout>
  );
}
