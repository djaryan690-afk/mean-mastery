import type { DifficultyLevel, PerformanceCategory, QuizResult } from '../types/database';

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function formatCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export type LetterGrade = 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'F';
export type ResultAnimationTier = 'celebration' | 'sparkle' | 'steady' | 'support';

export function getGradeInfo(percentage: number): {
  grade: LetterGrade;
  title: string;
  subtitle: string;
  tier: ResultAnimationTier;
  badgeClass: string;
  glowClass: string;
} {
  if (percentage >= 90) {
    return {
      grade: 'A+',
      title: 'Outstanding Mastery!',
      subtitle: 'Top-tier distinction across everyday Arithmetic Mean problems.',
      tier: 'celebration',
      badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-500/40 dark:bg-amber-400/20 dark:text-amber-200 dark:border-amber-300/60',
      glowClass: 'shadow-amber-500/40',
    };
  }
  if (percentage >= 80) {
    return {
      grade: 'A',
      title: 'Excellent Distinction!',
      subtitle: 'Strong command across Beginner, Intermediate, and Advanced tiers.',
      tier: 'celebration',
      badgeClass: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:bg-emerald-400/20 dark:text-emerald-200 dark:border-emerald-300/60',
      glowClass: 'shadow-emerald-500/40',
    };
  }
  if (percentage >= 70) {
    return {
      grade: 'B+',
      title: 'Very Good Performance!',
      subtitle: 'Great accuracy! Review a few missed items to reach Grade A.',
      tier: 'sparkle',
      badgeClass: 'bg-blue-500/15 text-blue-700 border-blue-500/40 dark:bg-blue-400/20 dark:text-blue-200 dark:border-blue-300/60',
      glowClass: 'shadow-blue-500/35',
    };
  }
  if (percentage >= 60) {
    return {
      grade: 'B',
      title: 'Good Progress!',
      subtitle: 'Solid foundation in daily-life mean calculations.',
      tier: 'sparkle',
      badgeClass: 'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:bg-sky-400/20 dark:text-sky-200 dark:border-sky-300/60',
      glowClass: 'shadow-sky-500/30',
    };
  }
  if (percentage >= 50) {
    return {
      grade: 'C',
      title: 'Steady Momentum!',
      subtitle: 'You passed! Practice Level 2 and Level 3 scenarios to level up.',
      tier: 'steady',
      badgeClass: 'bg-amber-500/15 text-amber-700 border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/50',
      glowClass: 'shadow-amber-500/25',
    };
  }
  if (percentage >= 40) {
    return {
      grade: 'D',
      title: 'Assessment Passed!',
      subtitle: 'Minimum pass cleared — review the step-by-step solutions below.',
      tier: 'steady',
      badgeClass: 'bg-orange-500/15 text-orange-700 border-orange-500/40 dark:bg-orange-500/20 dark:text-orange-200 dark:border-orange-400/50',
      glowClass: 'shadow-orange-500/25',
    };
  }
  return {
    grade: 'F',
    title: 'Keep Practicing!',
    subtitle: 'Review the solved explanations below and try another attempt.',
    tier: 'support',
    badgeClass: 'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:bg-rose-500/25 dark:text-rose-200 dark:border-rose-400/60',
    glowClass: 'shadow-rose-600/35',
  };
}

export function getPerformanceCategory(percentage: number): PerformanceCategory {
  if (percentage >= 90) return 'Outstanding';
  if (percentage >= 75) return 'Excellent';
  if (percentage >= 60) return 'Good';
  if (percentage >= 40) return 'Average';
  return 'Needs Improvement';
}

export function getCategoryStyles(category: PerformanceCategory): {
  badge: string;
  gradient: string;
  text: string;
} {
  switch (category) {
    case 'Outstanding':
      return {
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        gradient: 'from-emerald-500 via-teal-500 to-cyan-500',
        text: 'text-emerald-600 dark:text-emerald-400',
      };
    case 'Excellent':
      return {
        badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
        gradient: 'from-blue-600 via-cyan-500 to-teal-400',
        text: 'text-cyan-600 dark:text-cyan-400',
      };
    case 'Good':
      return {
        badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
        gradient: 'from-violet-600 via-blue-600 to-cyan-500',
        text: 'text-blue-600 dark:text-blue-400',
      };
    case 'Average':
      return {
        badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        gradient: 'from-amber-500 via-orange-500 to-yellow-500',
        text: 'text-amber-600 dark:text-amber-400',
      };
    case 'Needs Improvement':
      return {
        badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
        gradient: 'from-rose-600 via-pink-600 to-orange-500',
        text: 'text-rose-600 dark:text-rose-400',
      };
  }
}

export function getDifficultyMeta(level: DifficultyLevel): {
  label: string;
  shortLabel: string;
  badgeClass: string;
} {
  switch (level) {
    case 1:
      return {
        label: 'Level 1 — Beginner',
        shortLabel: 'L1 Beginner',
        badgeClass: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-300',
      };
    case 2:
      return {
        label: 'Level 2 — Intermediate',
        shortLabel: 'L2 Intermediate',
        badgeClass: 'bg-blue-500/15 text-blue-700 border-blue-500/35 dark:text-blue-300',
      };
    case 3:
      return {
        label: 'Level 3 — Advanced',
        shortLabel: 'L3 Advanced',
        badgeClass: 'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-300',
      };
  }
}

export function getLevelStrengthsAnalysis(result: QuizResult): Array<{
  level: string;
  marks: number;
  status: 'Strong' | 'Moderate' | 'Focus Needed';
  tip: string;
}> {
  const levels = [
    {
      level: 'Level 1 — Beginner',
      marks: result.level_1_marks,
      strongTip: 'Solid grasp of foundational mean formulas, daily expenses, and marks calculations.',
      moderateTip: 'Good base, though watch for small addition errors on straightforward problems.',
      weakTip: 'Review Mean = Sum / Count and practice summing 4–6 small numbers accurately.',
    },
    {
      level: 'Level 2 — Intermediate',
      marks: result.level_2_marks,
      strongTip: 'Confident applying arithmetic mean to cricket scores, shopping bills, temperatures, and travel.',
      moderateTip: 'Read unit labels and multi-item totals carefully before dividing by total count.',
      weakTip: 'Practice converting word scenarios (rates × quantities) into total sum before finding the mean.',
    },
    {
      level: 'Level 3 — Advanced',
      marks: result.level_3_marks,
      strongTip: 'Excellent analytical reasoning on missing observations, combined means, and weighted comparisons.',
      moderateTip: 'Double-check reverse calculations (Sum = Mean × Count) when an item is added or removed.',
      weakTip: 'Master the reverse formula Sum = Mean × n first; it unlocks all missing-observation problems.',
    },
  ];

  return levels.map((item) => {
    const status = item.marks >= 8 ? 'Strong' : item.marks >= 5 ? 'Moderate' : 'Focus Needed';
    const tip = status === 'Strong' ? item.strongTip : status === 'Moderate' ? item.moderateTip : item.weakTip;
    return { level: item.level, marks: item.marks, status, tip };
  });
}

export function normalizeLoginIdentifier(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return `${slug}@meanmastery.edu`;
}

export function exportResultsToCsv(results: QuizResult[]): string {
  const headers = [
    'Result ID',
    'Student Name',
    'Roll Number',
    'Class / Semester',
    'Attempt ID',
    'Attempt Date',
    'Start Time',
    'Submission Time',
    'Level 1 Marks',
    'Level 2 Marks',
    'Level 3 Marks',
    'Total Score',
    'Percentage',
    'Grade',
    'Correct Answers',
    'Incorrect Answers',
    'Unanswered Questions',
    'Time Taken',
    'Suspicious Activity Count',
    'Result Status',
    'Sync Status',
  ];

  const esc = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = results.map((r) => [
    r.id,
    r.student_name,
    r.roll_number,
    r.class_semester,
    r.attempt_id,
    r.attempt_date,
    r.started_at,
    r.submitted_at,
    r.level_1_marks,
    r.level_2_marks,
    r.level_3_marks,
    r.total_score,
    `${Number(r.percentage).toFixed(2)}%`,
    getGradeInfo(Number(r.percentage)).grade,
    r.correct_answers,
    r.incorrect_answers,
    r.unanswered_questions,
    formatDurationSeconds(r.time_taken_seconds),
    r.suspicious_activity_count,
    r.result_status,
    r.google_sheets_sync_status,
  ]);

  return [headers.map(esc).join(','), ...rows.map((row) => row.map(esc).join(','))].join('\n');
}
