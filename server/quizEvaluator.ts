import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export function submitQuizAtomic(
  db: DatabaseSync,
  attemptId: string,
  studentId: string,
  status: 'submitted' | 'timed_out' | 'auto_submitted' = 'submitted'
): { already_submitted: boolean; result: Record<string, unknown>; sync_job_id: string } {
  db.exec('BEGIN IMMEDIATE');
  try {
    const attempt = db
      .prepare('SELECT * FROM quiz_attempts WHERE id = ?')
      .get(attemptId) as
      | {
          id: string;
          student_id: string;
          status: string;
          started_at: string;
          expires_at: string;
          warning_count: number;
        }
      | undefined;

    if (!attempt) {
      throw new Error('Quiz attempt not found');
    }
    if (attempt.student_id !== studentId) {
      throw new Error('Unauthorized attempt submission');
    }

    if (attempt.status !== 'in_progress') {
      const existingResult = db
        .prepare('SELECT * FROM quiz_results WHERE attempt_id = ?')
        .get(attemptId) as Record<string, unknown> | undefined;
      if (existingResult) {
        const job = db
          .prepare('SELECT id FROM sheet_sync_jobs WHERE result_id = ?')
          .get(existingResult.id as string) as { id: string } | undefined;
        db.exec('COMMIT');
        return {
          already_submitted: true,
          result: existingResult,
          sync_job_id: job?.id ?? '',
        };
      }
    }

    const profile = db
      .prepare('SELECT id, full_name, roll_number, class_semester FROM profiles WHERE id = ?')
      .get(studentId) as {
      id: string;
      full_name: string;
      roll_number: string | null;
      class_semester: string | null;
    };

    const settings = db
      .prepare('SELECT passing_percentage, google_spreadsheet_id FROM quiz_settings LIMIT 1')
      .get() as { passing_percentage: number; google_spreadsheet_id: string | null } | undefined;

    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    const attemptQuestions = db
      .prepare(
        'SELECT id, difficulty_level, selected_option_key, correct_option_snapshot FROM attempt_questions WHERE attempt_id = ?'
      )
      .all(attemptId) as Array<{
      id: string;
      difficulty_level: number;
      selected_option_key: string | null;
      correct_option_snapshot: string;
    }>;

    const markStmt = db.prepare('UPDATE attempt_questions SET is_correct = ? WHERE id = ?');
    let l1 = 0;
    let l2 = 0;
    let l3 = 0;
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;

    for (const aq of attemptQuestions) {
      const isCorrect =
        aq.selected_option_key !== null && aq.selected_option_key === aq.correct_option_snapshot;
      markStmt.run(isCorrect ? 1 : 0, aq.id);

      if (aq.selected_option_key === null) {
        unanswered += 1;
      } else if (isCorrect) {
        correct += 1;
        if (aq.difficulty_level === 1) l1 += 1;
        if (aq.difficulty_level === 2) l2 += 1;
        if (aq.difficulty_level === 3) l3 += 1;
      } else {
        incorrect += 1;
      }
    }

    const total = l1 + l2 + l3;
    const percentage = Number(((total / 30) * 100).toFixed(2));

    const category =
      percentage >= 90
        ? 'Outstanding'
        : percentage >= 75
        ? 'Excellent'
        : percentage >= 60
        ? 'Good'
        : percentage >= 40
        ? 'Average'
        : 'Needs Improvement';

    const passingPct = settings?.passing_percentage ?? 40;
    const resultStatus = percentage >= passingPct ? 'Pass' : 'Needs Improvement';

    const feedback =
      percentage >= 90
        ? 'Exceptional command of Arithmetic Mean across foundational, applied, and multi-step analytical problems. Keep sharpening your quantitative intuition!'
        : percentage >= 75
        ? 'Strong mastery of mean calculations and real-life applications. Review any missed Level 3 analytical or missing-observation questions to achieve perfection.'
        : percentage >= 60
        ? 'Good grasp of core average formulas and everyday scenarios. Focus on multi-step problems and carefully checking totals before dividing.'
        : percentage >= 40
        ? 'Satisfactory foundation, with room to grow in intermediate and advanced word problems. Revisit the solved examples and practice missing-observation problems.'
        : 'Needs improvement in applying the Arithmetic Mean formula accurately. Review the Mean Overview examples step by step, especially finding the sum first (Sum = Mean × Count).';

    const startedMs = new Date(attempt.started_at).getTime();
    const expiresMs = new Date(attempt.expires_at).getTime();
    const effectiveEndMs = Math.min(nowMs, expiresMs);
    const timeTakenSeconds = Math.max(1, Math.floor((effectiveEndMs - startedMs) / 1000));

    const eventCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM activity_events WHERE attempt_id = ?')
      .get(attemptId) as { cnt: number };
    const suspiciousCount = Math.max(attempt.warning_count ?? 0, eventCountRow.cnt ?? 0);

    db.prepare(`
      UPDATE quiz_attempts
      SET status = ?, submitted_at = ?, duration_seconds = ?, warning_count = ?, updated_at = ?
      WHERE id = ?
    `).run(status, nowIso, timeTakenSeconds, suspiciousCount, nowIso, attemptId);

    const resultId = crypto.randomUUID();
    const attemptDate = attempt.started_at.slice(0, 10);

    db.prepare(`
      INSERT INTO quiz_results (
        id, attempt_id, student_id, student_name, roll_number, class_semester,
        attempt_date, started_at, submitted_at,
        level_1_marks, level_2_marks, level_3_marks, total_score, percentage,
        correct_answers, incorrect_answers, unanswered_questions,
        time_taken_seconds, suspicious_activity_count,
        performance_category, result_status, feedback, google_sheets_sync_status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
      ON CONFLICT(attempt_id) DO NOTHING
    `).run(
      resultId,
      attemptId,
      studentId,
      profile.full_name,
      profile.roll_number ?? 'N/A',
      profile.class_semester ?? 'General',
      attemptDate,
      attempt.started_at,
      nowIso,
      l1,
      l2,
      l3,
      total,
      percentage,
      correct,
      incorrect,
      unanswered,
      timeTakenSeconds,
      suspiciousCount,
      category,
      resultStatus,
      feedback,
      nowIso,
      nowIso
    );

    const savedResult = db
      .prepare('SELECT * FROM quiz_results WHERE attempt_id = ?')
      .get(attemptId) as Record<string, unknown>;

    const syncJobId = crypto.randomUUID();
    db.prepare(`
      INSERT INTO sheet_sync_jobs (
        id, result_id, attempt_id, status, spreadsheet_id, created_at, updated_at
      ) VALUES (?, ?, ?, 'pending', ?, ?, ?)
      ON CONFLICT(result_id) DO NOTHING
    `).run(
      syncJobId,
      savedResult.id as string,
      attemptId,
      settings?.google_spreadsheet_id ?? null,
      nowIso,
      nowIso
    );

    const savedJob = db
      .prepare('SELECT id FROM sheet_sync_jobs WHERE result_id = ?')
      .get(savedResult.id as string) as { id: string };

    db.exec('COMMIT');
    return {
      already_submitted: false,
      result: savedResult,
      sync_job_id: savedJob.id,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
