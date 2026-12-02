import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { hashPassword, signJwt, verifyJwt } from './auth.ts';
import { processSyncJob } from './googleSheets.ts';
import { submitQuizAtomic } from './quizEvaluator.ts';
import { buildRandomizedAttemptQuestions, type BankQuestionRow } from './quizRandomizer.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface ProfileRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  roll_number: string | null;
  class_semester: string | null;
  role: 'student' | 'teacher' | 'admin';
  must_change_password: number;
  is_active: number;
  overview_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AuthedRequest extends Request {
  authProfile?: ProfileRow;
}

function sanitizeProfile(row: ProfileRow) {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    roll_number: row.roll_number,
    class_semester: row.class_semester,
    role: row.role,
    must_change_password: Boolean(row.must_change_password),
    is_active: Boolean(row.is_active),
    overview_completed_at: row.overview_completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const ALLOWED_EVENTS = new Set([
  'tab_switch',
  'window_blur',
  'copy_attempt',
  'paste_attempt',
  'context_menu',
  'shortcut_blocked',
  'fullscreen_exit',
]);

export function createApp(
  db: DatabaseSync,
  options?: { jwtSecret?: string; serveStatic?: boolean }
) {
  const app = express();
  const jwtSecret = options?.jwtSecret || 'dev-jwt-secret-change-in-production';

  app.use(cors());
  const jsonParser = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    // Vercel Node runtime may pre-parse JSON into req.body before invoking Express
    if (req.body !== undefined) {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = header.slice(7).trim();
    const payload = verifyJwt(token, jwtSecret);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }

    let row = db
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(payload.sub) as unknown as ProfileRow | undefined;

    // Rehydrate student profile on ephemeral serverless containers (e.g., Vercel /tmp cold starts)
    if (!row && payload.role === 'student' && payload.roll_number && payload.class_semester) {
      const roll = payload.roll_number.trim().toUpperCase();
      const cls = payload.class_semester.trim();
      const byRoll = db
        .prepare("SELECT * FROM profiles WHERE roll_number = ? AND role = 'student' LIMIT 1")
        .get(roll) as unknown as ProfileRow | undefined;
      if (byRoll) {
        row = byRoll;
      } else {
        const now = new Date().toISOString();
        const slug = roll.toLowerCase().replace(/[^a-z0-9._-]/g, '') || payload.sub.slice(0, 8);
        const baseEmail = `${slug}@meanmastery.edu`;
        const emailTaken = db.prepare('SELECT id FROM profiles WHERE email = ?').get(baseEmail);
        const email = emailTaken ? `${slug}-${payload.sub.slice(0, 6)}@meanmastery.edu` : baseEmail;
        db.prepare(`
          INSERT INTO profiles (
            id, email, password_hash, full_name, roll_number, class_semester,
            role, must_change_password, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'student', 0, 1, ?, ?)
        `).run(
          payload.sub,
          email,
          hashPassword(crypto.randomBytes(16).toString('hex')),
          roll,
          roll,
          cls,
          now,
          now
        );
        row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(payload.sub) as unknown as ProfileRow | undefined;
      }
    }

    if (!row) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    if (!row.is_active) {
      res.status(403).json({ error: 'Your account has been deactivated.' });
      return;
    }

    req.authProfile = row;
    next();
  };

  const requireStaff = (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      if (req.authProfile?.role !== 'teacher' && req.authProfile?.role !== 'admin') {
        res.status(403).json({ error: 'Teacher or Administrator access required.' });
        return;
      }
      next();
    });
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'mean-mastery-api' });
  });

  // AUTH: Student login with Roll Number and Class / Semester only
  app.post('/api/auth/student-login', (req, res) => {
    const rollNumber = String(req.body?.roll_number ?? '').trim().toUpperCase();
    const classSemester = String(req.body?.class_semester ?? '').trim();

    if (!rollNumber || !classSemester) {
      res.status(400).json({ error: 'Roll Number and Class / Semester are required.' });
      return;
    }

    const now = new Date().toISOString();
    let user = db
      .prepare("SELECT * FROM profiles WHERE roll_number = ? AND role = 'student' LIMIT 1")
      .get(rollNumber) as ProfileRow | undefined;

    if (user) {
      if (!user.is_active) {
        res.status(403).json({ error: 'Account is inactive. Contact your instructor.' });
        return;
      }
      if (user.class_semester !== classSemester) {
        db.prepare('UPDATE profiles SET class_semester = ?, updated_at = ? WHERE id = ?').run(
          classSemester,
          now,
          user.id
        );
        user = db.prepare('SELECT * FROM profiles WHERE id = ?').get(user.id) as unknown as ProfileRow;
      }
    } else {
      const id = crypto.randomUUID();
      const slug = rollNumber.toLowerCase().replace(/[^a-z0-9._-]/g, '') || id.slice(0, 8);
      const baseEmail = `${slug}@meanmastery.edu`;
      const emailTaken = db.prepare('SELECT id FROM profiles WHERE email = ?').get(baseEmail);
      const email = emailTaken ? `${slug}-${id.slice(0, 6)}@meanmastery.edu` : baseEmail;

      db.prepare(`
        INSERT INTO profiles (
          id, email, password_hash, full_name, roll_number, class_semester,
          role, must_change_password, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'student', 0, 1, ?, ?)
      `).run(
        id,
        email,
        hashPassword(crypto.randomBytes(16).toString('hex')),
        rollNumber,
        rollNumber,
        classSemester,
        now,
        now
      );

      user = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as unknown as ProfileRow;
    }

    const token = signJwt(
      {
        sub: user.id,
        role: user.role,
        roll_number: user.roll_number,
        class_semester: user.class_semester,
      },
      jwtSecret
    );
    res.json({ token, profile: sanitizeProfile(user) });
  });

  // AUTH: Teacher login with Teacher Access Key only
  app.post('/api/auth/teacher-login', (req, res) => {
    const accessKey = String(req.body?.access_key ?? '').trim();
    if (!accessKey) {
      res.status(400).json({ error: 'Teacher Access Key is required.' });
      return;
    }

    const settings = db
      .prepare('SELECT teacher_invite_code FROM quiz_settings LIMIT 1')
      .get() as { teacher_invite_code: string } | undefined;

    if (!settings || accessKey !== settings.teacher_invite_code) {
      res.status(401).json({ error: 'Invalid Teacher Access Key.' });
      return;
    }

    const staff = db
      .prepare(
        "SELECT * FROM profiles WHERE role IN ('teacher', 'admin') AND is_active = 1 ORDER BY created_at ASC LIMIT 1"
      )
      .get() as ProfileRow | undefined;

    if (!staff) {
      res.status(500).json({ error: 'Teacher account is not initialized.' });
      return;
    }

    const token = signJwt({ sub: staff.id, role: staff.role }, jwtSecret);
    res.json({ token, profile: sanitizeProfile(staff) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ profile: sanitizeProfile(req.authProfile!) });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const newPassword = String(req.body?.new_password ?? '');
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      'UPDATE profiles SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?'
    ).run(hashPassword(newPassword), now, req.authProfile!.id);

    const updated = db
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(req.authProfile!.id) as unknown as ProfileRow;
    res.json({ profile: sanitizeProfile(updated) });
  });

  app.post('/api/auth/overview-complete', requireAuth, (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (profile.overview_completed_at) {
      res.json({ profile: sanitizeProfile(profile) });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE profiles SET overview_completed_at = ?, updated_at = ? WHERE id = ?').run(
      now,
      now,
      profile.id
    );
    const updated = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profile.id) as unknown as ProfileRow;
    res.json({ profile: sanitizeProfile(updated) });
  });

  // STUDENT DASHBOARD DATA (Strictly scoped to own records)
  app.get('/api/student/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const studentId = req.authProfile!.id;
    const results = db
      .prepare('SELECT * FROM quiz_results WHERE student_id = ? ORDER BY submitted_at DESC')
      .all(studentId);
    const activeAttempt = db
      .prepare("SELECT * FROM quiz_attempts WHERE student_id = ? AND status = 'in_progress'")
      .get(studentId);
    const settings = db
      .prepare(
        'SELECT id, title, duration_minutes, passing_percentage, warning_limit, is_quiz_active FROM quiz_settings LIMIT 1'
      )
      .get();

    res.json({
      results,
      active_attempt: activeAttempt ?? null,
      settings: settings ?? null,
    });
  });

  // QUIZ START / RESTORE (Server-side randomization + snapshot isolation)
  app.post('/api/quiz/start', requireAuth, async (req: AuthedRequest, res) => {
    const profile = req.authProfile!;
    if (profile.role !== 'student') {
      res.status(403).json({ error: 'Only student accounts can attempt the examination.' });
      return;
    }

    const settings = db.prepare('SELECT * FROM quiz_settings LIMIT 1').get() as {
      duration_minutes: number;
      warning_limit: number;
      auto_submit_on_warning_limit: number;
      allow_multiple_attempts: number;
      max_attempts_per_student: number;
      is_quiz_active: number;
    };

    if (!settings?.is_quiz_active) {
      res.status(403).json({ error: 'The examination is currently paused by the instructor.' });
      return;
    }

    const activeAttempt = db
      .prepare("SELECT * FROM quiz_attempts WHERE student_id = ? AND status = 'in_progress'")
      .get(profile.id) as
      | {
          id: string;
          student_id: string;
          attempt_number: number;
          status: string;
          started_at: string;
          expires_at: string;
          warning_count: number;
          warning_limit: number;
        }
      | undefined;

    if (activeAttempt) {
      if (Date.now() >= new Date(activeAttempt.expires_at).getTime()) {
        const submitData = submitQuizAtomic(db, activeAttempt.id, profile.id, 'timed_out');
        if (submitData.sync_job_id) {
          await processSyncJob(db, submitData.sync_job_id).catch(() => null);
        }
        res.json({ timed_out: true, attempt_id: activeAttempt.id, result: submitData.result });
        return;
      }

      const rawQuestions = db
        .prepare(
          `SELECT id, question_order, difficulty_level, topic, question_text_snapshot,
                  options_snapshot_json, selected_option_key, answered_at
           FROM attempt_questions
           WHERE attempt_id = ?
           ORDER BY question_order ASC`
        )
        .all(activeAttempt.id) as Array<{
        id: string;
        question_order: number;
        difficulty_level: number;
        topic: string;
        question_text_snapshot: string;
        options_snapshot_json: string;
        selected_option_key: string | null;
        answered_at: string | null;
      }>;

      res.json({
        restored: true,
        server_now: new Date().toISOString(),
        attempt: activeAttempt,
        settings: {
          duration_minutes: settings.duration_minutes,
          warning_limit: activeAttempt.warning_limit,
          auto_submit_on_warning_limit: Boolean(settings.auto_submit_on_warning_limit),
        },
        questions: rawQuestions.map((q) => ({
          id: q.id,
          question_order: q.question_order,
          difficulty_level: q.difficulty_level,
          topic: q.topic,
          question_text_snapshot: q.question_text_snapshot,
          options_snapshot: JSON.parse(q.options_snapshot_json),
          selected_option_key: q.selected_option_key,
          answered_at: q.answered_at,
        })),
      });
      return;
    }

    const pastCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM quiz_attempts WHERE student_id = ?')
      .get(profile.id) as { cnt: number };
    const completedCount = pastCountRow.cnt ?? 0;

    if (!settings.allow_multiple_attempts && completedCount >= 1) {
      res.status(403).json({ error: 'Multiple attempts are disabled for this examination.' });
      return;
    }
    if (completedCount >= settings.max_attempts_per_student) {
      res
        .status(403)
        .json({ error: `Maximum attempt limit (${settings.max_attempts_per_student}) reached.` });
      return;
    }

    const bankQuestions = db
      .prepare(
        `SELECT id, difficulty_level, topic, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
         FROM question_bank WHERE is_active = 1`
      )
      .all() as unknown as BankQuestionRow[];

    let randomized;
    try {
      randomized = buildRandomizedAttemptQuestions(bankQuestions);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Question bank error' });
      return;
    }

    const attemptId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + settings.duration_minutes * 60_000).toISOString();
    const nextAttemptNumber = completedCount + 1;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`
        INSERT INTO quiz_attempts (
          id, student_id, attempt_number, status, started_at, expires_at,
          warning_count, warning_limit, question_ids_json, created_at, updated_at
        ) VALUES (?, ?, ?, 'in_progress', ?, ?, 0, ?, ?, ?, ?)
      `).run(
        attemptId,
        profile.id,
        nextAttemptNumber,
        nowIso,
        expiresAt,
        settings.warning_limit,
        JSON.stringify(randomized.questionIds),
        nowIso,
        nowIso
      );

      const insertSnap = db.prepare(`
        INSERT INTO attempt_questions (
          id, attempt_id, question_id, question_order, difficulty_level, topic,
          question_text_snapshot, options_snapshot_json, correct_option_snapshot,
          explanation_snapshot, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const snap of randomized.snapshots) {
        insertSnap.run(
          crypto.randomUUID(),
          attemptId,
          snap.question_id,
          snap.question_order,
          snap.difficulty_level,
          snap.topic,
          snap.question_text_snapshot,
          JSON.stringify(snap.options_snapshot),
          snap.correct_option_snapshot,
          snap.explanation_snapshot,
          nowIso
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const createdAttempt = db.prepare('SELECT * FROM quiz_attempts WHERE id = ?').get(attemptId);
    const sanitized = randomized.snapshots.map((s) => ({
      id: `${attemptId}-${s.question_order}`,
      question_order: s.question_order,
      difficulty_level: s.difficulty_level,
      topic: s.topic,
      question_text_snapshot: s.question_text_snapshot,
      options_snapshot: s.options_snapshot,
      selected_option_key: null,
      answered_at: null,
    }));

    res.json({
      restored: false,
      server_now: new Date().toISOString(),
      attempt: createdAttempt,
      settings: {
        duration_minutes: settings.duration_minutes,
        warning_limit: settings.warning_limit,
        auto_submit_on_warning_limit: Boolean(settings.auto_submit_on_warning_limit),
      },
      questions: sanitized,
    });
  });

  // SAVE ANSWER
  app.post('/api/quiz/save-answer', requireAuth, async (req: AuthedRequest, res) => {
    const studentId = req.authProfile!.id;
    const attemptId = String(req.body?.attempt_id ?? '').trim();
    const questionOrder = Number(req.body?.question_order);
    const selectedOptionKey =
      req.body?.selected_option_key === null || req.body?.selected_option_key === undefined
        ? null
        : String(req.body.selected_option_key).toUpperCase();

    if (!attemptId || !Number.isInteger(questionOrder) || questionOrder < 1 || questionOrder > 30) {
      res.status(400).json({ error: 'Valid attempt_id and question_order (1-30) are required.' });
      return;
    }
    if (selectedOptionKey !== null && !['A', 'B', 'C', 'D'].includes(selectedOptionKey)) {
      res.status(400).json({ error: 'selected_option_key must be A, B, C, D, or null.' });
      return;
    }

    const attempt = db
      .prepare('SELECT id, student_id, status, expires_at FROM quiz_attempts WHERE id = ?')
      .get(attemptId) as
      | { id: string; student_id: string; status: string; expires_at: string }
      | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Quiz attempt not found.' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Unauthorized attempt access.' });
      return;
    }
    if (attempt.status !== 'in_progress') {
      res.status(409).json({ error: 'Examination already submitted.', already_submitted: true });
      return;
    }

    if (Date.now() > new Date(attempt.expires_at).getTime() + 2000) {
      const submitData = submitQuizAtomic(db, attemptId, studentId, 'timed_out');
      if (submitData.sync_job_id) {
        await processSyncJob(db, submitData.sync_job_id).catch(() => null);
      }
      res.status(409).json({ timed_out: true, result: submitData.result });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      'UPDATE attempt_questions SET selected_option_key = ?, answered_at = ? WHERE attempt_id = ? AND question_order = ?'
    ).run(selectedOptionKey, selectedOptionKey ? nowIso : null, attemptId, questionOrder);

    res.json({
      saved: true,
      question_order: questionOrder,
      selected_option_key: selectedOptionKey,
      answered_at: selectedOptionKey ? nowIso : null,
    });
  });

  // RECORD ANTI-CHEAT ACTIVITY
  app.post('/api/quiz/activity', requireAuth, async (req: AuthedRequest, res) => {
    const studentId = req.authProfile!.id;
    const attemptId = String(req.body?.attempt_id ?? '').trim();
    const eventType = String(req.body?.event_type ?? '').trim();
    const details = req.body?.details ? String(req.body.details).slice(0, 300) : null;

    if (!attemptId || !ALLOWED_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Valid attempt_id and allowed event_type are required.' });
      return;
    }

    const attempt = db
      .prepare('SELECT id, student_id, status, warning_count, warning_limit FROM quiz_attempts WHERE id = ?')
      .get(attemptId) as
      | {
          id: string;
          student_id: string;
          status: string;
          warning_count: number;
          warning_limit: number;
        }
      | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Quiz attempt not found.' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Unauthorized attempt access.' });
      return;
    }
    if (attempt.status !== 'in_progress') {
      res.json({ recorded: false, already_submitted: true });
      return;
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      'INSERT INTO activity_events (id, attempt_id, student_id, event_type, details, occurred_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), attemptId, studentId, eventType, details, nowIso);

    const newCount = (attempt.warning_count ?? 0) + 1;
    db.prepare('UPDATE quiz_attempts SET warning_count = ?, updated_at = ? WHERE id = ?').run(
      newCount,
      nowIso,
      attemptId
    );

    const settings = db
      .prepare('SELECT auto_submit_on_warning_limit FROM quiz_settings LIMIT 1')
      .get() as { auto_submit_on_warning_limit: number } | undefined;

    let autoSubmitted = false;
    let result = null;

    if (settings?.auto_submit_on_warning_limit && newCount >= attempt.warning_limit) {
      const submitData = submitQuizAtomic(db, attemptId, studentId, 'auto_submitted');
      autoSubmitted = true;
      result = submitData.result;
      if (submitData.sync_job_id) {
        await processSyncJob(db, submitData.sync_job_id).catch(() => null);
      }
    }

    res.json({
      recorded: true,
      warning_count: newCount,
      warning_limit: attempt.warning_limit,
      limit_exceeded: newCount >= attempt.warning_limit,
      auto_submitted: autoSubmitted,
      result,
    });
  });

  // SUBMIT QUIZ
  app.post('/api/quiz/submit', requireAuth, async (req: AuthedRequest, res) => {
    const studentId = req.authProfile!.id;
    const attemptId = String(req.body?.attempt_id ?? '').trim();
    const requestedReason = String(req.body?.reason ?? 'submitted');
    if (!attemptId) {
      res.status(400).json({ error: 'attempt_id is required.' });
      return;
    }

    const attempt = db
      .prepare('SELECT id, student_id, expires_at FROM quiz_attempts WHERE id = ?')
      .get(attemptId) as { id: string; student_id: string; expires_at: string } | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Quiz attempt not found.' });
      return;
    }
    if (attempt.student_id !== studentId) {
      res.status(403).json({ error: 'Unauthorized attempt submission.' });
      return;
    }

    const isExpired = Date.now() > new Date(attempt.expires_at).getTime() + 5000;
    const status = isExpired
      ? 'timed_out'
      : requestedReason === 'timed_out'
      ? 'timed_out'
      : 'submitted';

    const submitData = submitQuizAtomic(db, attemptId, studentId, status);
    let syncOutcome: { status: string; error?: string } = { status: 'pending' };
    if (submitData.sync_job_id) {
      syncOutcome = await processSyncJob(db, submitData.sync_job_id);
    }

    const updatedResult = db
      .prepare('SELECT * FROM quiz_results WHERE id = ?')
      .get(submitData.result.id as string);

    res.json({
      already_submitted: submitData.already_submitted,
      result: updatedResult ?? submitData.result,
      sync: syncOutcome,
    });
  });

  // POST-SUBMISSION ATTEMPT REVIEW (Student sees own, Staff sees all)
  app.get('/api/results/:attemptId/review', requireAuth, (req: AuthedRequest, res) => {
    const attemptId = String(req.params.attemptId);
    const attempt = db
      .prepare('SELECT * FROM quiz_attempts WHERE id = ?')
      .get(attemptId) as { id: string; student_id: string; status: string } | undefined;

    if (!attempt) {
      res.status(404).json({ error: 'Attempt not found.' });
      return;
    }

    const isStaff = req.authProfile!.role === 'teacher' || req.authProfile!.role === 'admin';
    if (attempt.student_id !== req.authProfile!.id && !isStaff) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (attempt.status === 'in_progress') {
      res.status(403).json({ error: 'Solutions cannot be viewed while the examination is in progress.' });
      return;
    }

    const result = db.prepare('SELECT * FROM quiz_results WHERE attempt_id = ?').get(attemptId);
    const rows = db
      .prepare(
        `SELECT id, question_order, difficulty_level, topic, question_text_snapshot,
                options_snapshot_json, selected_option_key, correct_option_snapshot,
                is_correct, explanation_snapshot
         FROM attempt_questions
         WHERE attempt_id = ?
         ORDER BY question_order ASC`
      )
      .all(attemptId) as Array<{
      id: string;
      question_order: number;
      difficulty_level: number;
      topic: string;
      question_text_snapshot: string;
      options_snapshot_json: string;
      selected_option_key: string | null;
      correct_option_snapshot: string;
      is_correct: number;
      explanation_snapshot: string;
    }>;

    res.json({
      attempt,
      result,
      questions: rows.map((r) => ({
        id: r.id,
        question_order: r.question_order,
        difficulty_level: r.difficulty_level,
        topic: r.topic,
        question_text: r.question_text_snapshot,
        options: JSON.parse(r.options_snapshot_json),
        selected_option_key: r.selected_option_key,
        correct_option_key: r.correct_option_snapshot,
        is_correct: Boolean(r.is_correct),
        explanation: r.explanation_snapshot,
      })),
    });
  });

  // TEACHER DASHBOARD DATA (All teachers/admins can access)
  app.get('/api/teacher/dashboard', requireStaff, (_req, res) => {
    const students = db
      .prepare("SELECT * FROM profiles WHERE role = 'student' ORDER BY full_name ASC")
      .all() as unknown as ProfileRow[];
    const teachers = db
      .prepare("SELECT * FROM profiles WHERE role IN ('teacher', 'admin') ORDER BY full_name ASC")
      .all() as unknown as ProfileRow[];
    const results = db
      .prepare('SELECT * FROM quiz_results ORDER BY submitted_at DESC')
      .all();
    const syncJobs = db
      .prepare('SELECT * FROM sheet_sync_jobs ORDER BY updated_at DESC')
      .all();
    const settings = db.prepare('SELECT * FROM quiz_settings LIMIT 1').get() as Record<string, unknown>;
    const attemptQuestionRows = db
      .prepare(
        `SELECT question_id, difficulty_level, topic, question_text_snapshot, is_correct
         FROM attempt_questions WHERE is_correct IS NOT NULL`
      )
      .all() as Array<{
      question_id: string;
      difficulty_level: 1 | 2 | 3;
      topic: string;
      question_text_snapshot: string;
      is_correct: number;
    }>;

    const perfMap = new Map<
      string,
      {
        question_id: string;
        difficulty_level: 1 | 2 | 3;
        topic: string;
        question_text_snapshot: string;
        total_seen: number;
        total_correct: number;
        accuracy_pct: number;
      }
    >();

    for (const row of attemptQuestionRows) {
      const existing = perfMap.get(row.question_id) ?? {
        question_id: row.question_id,
        difficulty_level: row.difficulty_level,
        topic: row.topic,
        question_text_snapshot: row.question_text_snapshot,
        total_seen: 0,
        total_correct: 0,
        accuracy_pct: 0,
      };
      existing.total_seen += 1;
      if (row.is_correct) existing.total_correct += 1;
      existing.accuracy_pct = Math.round((existing.total_correct / existing.total_seen) * 100);
      perfMap.set(row.question_id, existing);
    }

    res.json({
      students: students.map(sanitizeProfile),
      teachers: teachers.map(sanitizeProfile),
      results,
      sync_jobs: syncJobs,
      settings: settings
        ? {
            ...settings,
            auto_submit_on_warning_limit: Boolean(settings.auto_submit_on_warning_limit),
            allow_multiple_attempts: Boolean(settings.allow_multiple_attempts),
            is_quiz_active: Boolean(settings.is_quiz_active),
          }
        : null,
      question_performance: Array.from(perfMap.values()).sort(
        (a, b) => a.accuracy_pct - b.accuracy_pct
      ),
    });
  });

  // CREATE STUDENT(S) — Staff only
  app.post('/api/teacher/students', requireStaff, (req: AuthedRequest, res) => {
    const inputs = Array.isArray(req.body?.students) ? req.body.students : [req.body];
    if (inputs.length === 0 || inputs.length > 100) {
      res.status(400).json({ error: 'Provide between 1 and 100 student records.' });
      return;
    }

    const created: Array<ReturnType<typeof sanitizeProfile>> = [];
    const errors: Array<{ roll_number: string; error: string }> = [];
    const now = new Date().toISOString();

    for (const item of inputs) {
      const rollNumber = String(item?.roll_number ?? '').trim().toUpperCase();
      const classSemester = String(item?.class_semester ?? '').trim();
      const fullName = String(item?.full_name ?? '').trim() || rollNumber;
      const password = String(item?.password ?? '') || crypto.randomBytes(16).toString('hex');
      const slug = rollNumber.toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const email = String(item?.email ?? '').trim().toLowerCase() || `${slug}@meanmastery.edu`;

      if (!rollNumber || !classSemester) {
        errors.push({
          roll_number: rollNumber || '(missing)',
          error: 'Roll number and class/semester are required.',
        });
        continue;
      }

      const dup = db
        .prepare('SELECT id FROM profiles WHERE roll_number = ? OR email = ?')
        .get(rollNumber, email);
      if (dup) {
        errors.push({
          roll_number: rollNumber,
          error: `Roll number ${rollNumber} or email ${email} already exists.`,
        });
        continue;
      }

      const id = crypto.randomUUID();
      db.prepare(`
        INSERT INTO profiles (
          id, email, password_hash, full_name, roll_number, class_semester,
          role, must_change_password, is_active, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'student', 0, 1, ?, ?, ?)
      `).run(
        id,
        email,
        hashPassword(password),
        fullName,
        rollNumber,
        classSemester,
        req.authProfile!.id,
        now,
        now
      );

      const saved = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as unknown as ProfileRow;
      created.push(sanitizeProfile(saved));
    }

    if (created.length === 0 && errors.length > 0 && !Array.isArray(req.body?.students)) {
      res.status(400).json({ error: errors[0].error, errors });
      return;
    }

    res.status(created.length > 0 ? 201 : 400).json({ created, errors });
  });

  // CREATE TEACHER — Staff can add any fellow teachers directly
  app.post('/api/teacher/teachers', requireStaff, (req: AuthedRequest, res) => {
    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const department = String(req.body?.department ?? 'Mathematics Faculty').trim();
    const password = String(req.body?.password ?? '');

    if (fullName.length < 2 || !email.includes('@') || password.length < 8) {
      res.status(400).json({
        error: 'Full name, valid email, and password (minimum 8 characters) are required.',
      });
      return;
    }

    const dup = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email);
    if (dup) {
      res.status(409).json({ error: `A user with email ${email} already exists.` });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO profiles (
        id, email, password_hash, full_name, roll_number, class_semester,
        role, must_change_password, is_active, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, ?, 'teacher', 1, 1, ?, ?, ?)
    `).run(id, email, hashPassword(password), fullName, department, req.authProfile!.id, now, now);

    const saved = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as unknown as ProfileRow;
    res.status(201).json({ teacher: sanitizeProfile(saved) });
  });

  // UPDATE QUIZ SETTINGS — Staff only
  app.put('/api/teacher/settings', requireStaff, (req: AuthedRequest, res) => {
    const existing = db.prepare('SELECT id FROM quiz_settings LIMIT 1').get() as { id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Settings record not found.' });
      return;
    }

    const durationMinutes = Number(req.body?.duration_minutes ?? 30);
    const passingPercentage = Number(req.body?.passing_percentage ?? 40);
    const warningLimit = Number(req.body?.warning_limit ?? 3);
    const autoSubmitOnLimit = req.body?.auto_submit_on_warning_limit ? 1 : 0;
    const allowMultiple = req.body?.allow_multiple_attempts ? 1 : 0;
    const maxAttempts = Number(req.body?.max_attempts_per_student ?? 5);
    const isQuizActive = req.body?.is_quiz_active ? 1 : 0;
    const teacherInviteCode = String(req.body?.teacher_invite_code ?? '2026').trim() || '2026';
    const spreadsheetId = String(req.body?.google_spreadsheet_id ?? '').trim() || null;
    const sheetName = String(req.body?.google_sheet_name ?? 'Attempts').trim() || 'Attempts';
    const appsScriptUrl = String(req.body?.google_apps_script_url ?? '').trim() || null;

    db.prepare(`
      UPDATE quiz_settings
      SET duration_minutes = ?, passing_percentage = ?, warning_limit = ?,
          auto_submit_on_warning_limit = ?, allow_multiple_attempts = ?,
          max_attempts_per_student = ?, is_quiz_active = ?,
          teacher_invite_code = ?, google_spreadsheet_id = ?, google_sheet_name = ?,
          google_apps_script_url = ?, updated_by = ?, updated_at = ?
      WHERE id = ?
    `).run(
      durationMinutes,
      passingPercentage,
      warningLimit,
      autoSubmitOnLimit,
      allowMultiple,
      maxAttempts,
      isQuizActive,
      teacherInviteCode,
      spreadsheetId,
      sheetName,
      appsScriptUrl,
      req.authProfile!.id,
      new Date().toISOString(),
      existing.id
    );

    const updated = db.prepare('SELECT * FROM quiz_settings WHERE id = ?').get(existing.id);
    res.json({ settings: updated });
  });

  // ANTI-CHEATING EVENTS FOR AN ATTEMPT — Staff only
  app.get('/api/teacher/attempts/:attemptId/events', requireStaff, (req, res) => {
    const attemptId = String(req.params.attemptId);
    const events = db
      .prepare('SELECT * FROM activity_events WHERE attempt_id = ? ORDER BY occurred_at DESC')
      .all(attemptId);
    res.json({ events });
  });

  // QUESTION MANAGEMENT — Staff only
  app.get('/api/questions', requireStaff, (_req, res) => {
    const raw = db
      .prepare('SELECT * FROM question_bank ORDER BY difficulty_level ASC, created_at ASC')
      .all() as Array<Record<string, unknown>>;
    res.json({
      questions: raw.map((q) => ({ ...q, is_active: Boolean(q.is_active) })),
    });
  });

  app.post('/api/questions', requireStaff, (req: AuthedRequest, res) => {
    const level = Number(req.body?.difficulty_level);
    const topic = String(req.body?.topic ?? '').trim();
    const questionText = String(req.body?.question_text ?? '').trim();
    const optionA = String(req.body?.option_a ?? '').trim();
    const optionB = String(req.body?.option_b ?? '').trim();
    const optionC = String(req.body?.option_c ?? '').trim();
    const optionD = String(req.body?.option_d ?? '').trim();
    const correctOption = String(req.body?.correct_option ?? '').toUpperCase();
    const explanation = String(req.body?.explanation ?? '').trim();
    const isActive = req.body?.is_active === false ? 0 : 1;

    if (
      ![1, 2, 3].includes(level) ||
      topic.length < 2 ||
      questionText.length < 10 ||
      !optionA ||
      !optionB ||
      !optionC ||
      !optionD ||
      !['A', 'B', 'C', 'D'].includes(correctOption) ||
      explanation.length < 5
    ) {
      res.status(400).json({ error: 'All question fields, 4 options, correct option, and explanation are required.' });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO question_bank (
        id, difficulty_level, topic, question_text,
        option_a, option_b, option_c, option_d,
        correct_option, explanation, is_active, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      level,
      topic,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      explanation,
      isActive,
      req.authProfile!.id,
      now,
      now
    );

    const saved = db.prepare('SELECT * FROM question_bank WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ question: { ...saved, is_active: Boolean(saved.is_active) } });
  });

  app.put('/api/questions/:id', requireStaff, (req, res) => {
    const questionId = String(req.params.id);
    const existing = db
      .prepare('SELECT * FROM question_bank WHERE id = ?')
      .get(questionId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const level = Number(req.body?.difficulty_level ?? existing.difficulty_level);
    const topic = String(req.body?.topic ?? existing.topic).trim();
    const questionText = String(req.body?.question_text ?? existing.question_text).trim();
    const optionA = String(req.body?.option_a ?? existing.option_a).trim();
    const optionB = String(req.body?.option_b ?? existing.option_b).trim();
    const optionC = String(req.body?.option_c ?? existing.option_c).trim();
    const optionD = String(req.body?.option_d ?? existing.option_d).trim();
    const correctOption = String(req.body?.correct_option ?? existing.correct_option).toUpperCase();
    const explanation = String(req.body?.explanation ?? existing.explanation).trim();
    const isActive =
      req.body?.is_active !== undefined ? (req.body.is_active ? 1 : 0) : Number(existing.is_active);

    db.prepare(`
      UPDATE question_bank
      SET difficulty_level = ?, topic = ?, question_text = ?,
          option_a = ?, option_b = ?, option_c = ?, option_d = ?,
          correct_option = ?, explanation = ?, is_active = ?, updated_at = ?
      WHERE id = ?
    `).run(
      level,
      topic,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctOption,
      explanation,
      isActive,
      new Date().toISOString(),
      questionId
    );

    const updated = db.prepare('SELECT * FROM question_bank WHERE id = ?').get(questionId) as Record<string, unknown>;
    res.json({ question: { ...updated, is_active: Boolean(updated.is_active) } });
  });

  app.delete('/api/questions/:id', requireStaff, (req, res) => {
    try {
      const info = db.prepare('DELETE FROM question_bank WHERE id = ?').run(String(req.params.id));
      if (info.changes === 0) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch {
      res.status(409).json({
        error:
          'This question is referenced in existing attempt snapshots. Deactivate it instead to preserve grading integrity.',
      });
    }
  });

  // GOOGLE SHEETS SYNC (Manual trigger & retry all — Staff only)
  app.post('/api/sheets/sync', requireStaff, async (req, res) => {
    const jobId = req.body?.job_id ? String(req.body.job_id) : null;
    const resultId = req.body?.result_id ? String(req.body.result_id) : null;
    const retryAll = Boolean(req.body?.retry_all);

    let jobsToRun: Array<{ id: string }> = [];
    if (jobId) {
      jobsToRun = [{ id: jobId }];
    } else if (resultId) {
      const job = db
        .prepare('SELECT id FROM sheet_sync_jobs WHERE result_id = ?')
        .get(resultId) as { id: string } | undefined;
      if (!job) {
        res.status(404).json({ error: 'Sync job not found for this result.' });
        return;
      }
      jobsToRun = [job];
    } else if (retryAll) {
      jobsToRun = db
        .prepare(
          "SELECT id FROM sheet_sync_jobs WHERE status IN ('pending', 'failed') ORDER BY created_at ASC LIMIT 50"
        )
        .all() as Array<{ id: string }>;
    }

    const outcomes: Array<{ job_id: string; status: string; error?: string }> = [];
    for (const job of jobsToRun) {
      const outcome = await processSyncJob(db, job.id);
      outcomes.push({ job_id: job.id, ...outcome });
    }

    res.json({
      processed: outcomes.length,
      synced_count: outcomes.filter((o) => o.status === 'synced').length,
      failed_count: outcomes.filter((o) => o.status === 'failed').length,
      outcomes,
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve built frontend in production
  const distDir = path.resolve(__dirname, '..', 'dist');
  if (options?.serveStatic && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
