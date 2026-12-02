import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface SeedQuestion {
  difficulty_level: 1 | 2 | 3;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export function initDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      roll_number TEXT UNIQUE,
      class_semester TEXT,
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
      must_change_password INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      overview_completed_at TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);
    CREATE INDEX IF NOT EXISTS idx_profiles_roll_number ON profiles(roll_number);

    CREATE TABLE IF NOT EXISTS quiz_settings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes BETWEEN 5 AND 180),
      passing_percentage INTEGER NOT NULL DEFAULT 40 CHECK (passing_percentage BETWEEN 1 AND 100),
      warning_limit INTEGER NOT NULL DEFAULT 3 CHECK (warning_limit BETWEEN 1 AND 20),
      auto_submit_on_warning_limit INTEGER NOT NULL DEFAULT 0,
      allow_multiple_attempts INTEGER NOT NULL DEFAULT 1,
      max_attempts_per_student INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts_per_student BETWEEN 1 AND 50),
      is_quiz_active INTEGER NOT NULL DEFAULT 1,
      teacher_invite_code TEXT NOT NULL DEFAULT '2026',
      google_spreadsheet_id TEXT,
      google_sheet_name TEXT NOT NULL DEFAULT 'Attempts',
      google_apps_script_url TEXT,
      updated_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS question_bank (
      id TEXT PRIMARY KEY,
      difficulty_level INTEGER NOT NULL CHECK (difficulty_level IN (1, 2, 3)),
      topic TEXT NOT NULL,
      question_text TEXT NOT NULL,
      option_a TEXT NOT NULL,
      option_b TEXT NOT NULL,
      option_c TEXT NOT NULL,
      option_d TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
      explanation TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_question_bank_level_active ON question_bank(difficulty_level, is_active);

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      attempt_number INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'timed_out', 'auto_submitted')),
      started_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      submitted_at TEXT,
      duration_seconds INTEGER,
      warning_count INTEGER NOT NULL DEFAULT 0,
      warning_limit INTEGER NOT NULL DEFAULT 3,
      question_ids_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (student_id, attempt_number)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_one_in_progress_attempt_per_student
      ON quiz_attempts(student_id)
      WHERE status = 'in_progress';

    CREATE TABLE IF NOT EXISTS attempt_questions (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES question_bank(id) ON DELETE RESTRICT,
      question_order INTEGER NOT NULL CHECK (question_order BETWEEN 1 AND 30),
      difficulty_level INTEGER NOT NULL CHECK (difficulty_level IN (1, 2, 3)),
      topic TEXT NOT NULL,
      question_text_snapshot TEXT NOT NULL,
      options_snapshot_json TEXT NOT NULL,
      correct_option_snapshot TEXT NOT NULL CHECK (correct_option_snapshot IN ('A', 'B', 'C', 'D')),
      explanation_snapshot TEXT NOT NULL,
      selected_option_key TEXT CHECK (selected_option_key IS NULL OR selected_option_key IN ('A', 'B', 'C', 'D')),
      is_correct INTEGER,
      answered_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (attempt_id, question_order),
      UNIQUE (attempt_id, question_id)
    );

    CREATE INDEX IF NOT EXISTS idx_attempt_questions_attempt_order ON attempt_questions(attempt_id, question_order);

    CREATE TABLE IF NOT EXISTS quiz_results (
      id TEXT PRIMARY KEY,
      attempt_id TEXT UNIQUE NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      student_name TEXT NOT NULL,
      roll_number TEXT NOT NULL,
      class_semester TEXT NOT NULL,
      attempt_date TEXT NOT NULL,
      started_at TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      level_1_marks INTEGER NOT NULL CHECK (level_1_marks BETWEEN 0 AND 10),
      level_2_marks INTEGER NOT NULL CHECK (level_2_marks BETWEEN 0 AND 10),
      level_3_marks INTEGER NOT NULL CHECK (level_3_marks BETWEEN 0 AND 10),
      total_score INTEGER NOT NULL CHECK (total_score BETWEEN 0 AND 30),
      percentage REAL NOT NULL CHECK (percentage BETWEEN 0 AND 100),
      correct_answers INTEGER NOT NULL CHECK (correct_answers BETWEEN 0 AND 30),
      incorrect_answers INTEGER NOT NULL CHECK (incorrect_answers BETWEEN 0 AND 30),
      unanswered_questions INTEGER NOT NULL CHECK (unanswered_questions BETWEEN 0 AND 30),
      time_taken_seconds INTEGER NOT NULL CHECK (time_taken_seconds >= 0),
      suspicious_activity_count INTEGER NOT NULL DEFAULT 0,
      performance_category TEXT NOT NULL CHECK (performance_category IN ('Outstanding', 'Excellent', 'Good', 'Average', 'Needs Improvement')),
      result_status TEXT NOT NULL CHECK (result_status IN ('Pass', 'Needs Improvement')),
      feedback TEXT NOT NULL,
      google_sheets_sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (google_sheets_sync_status IN ('pending', 'synced', 'failed')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_quiz_results_student_id ON quiz_results(student_id);

    CREATE TABLE IF NOT EXISTS activity_events (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL CHECK (event_type IN ('tab_switch', 'window_blur', 'copy_attempt', 'paste_attempt', 'context_menu', 'shortcut_blocked', 'fullscreen_exit')),
      details TEXT,
      occurred_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_events_attempt_id ON activity_events(attempt_id);

    CREATE TABLE IF NOT EXISTS sheet_sync_jobs (
      id TEXT PRIMARY KEY,
      result_id TEXT UNIQUE NOT NULL REFERENCES quiz_results(id) ON DELETE CASCADE,
      attempt_id TEXT UNIQUE NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'synced', 'failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      max_retries INTEGER NOT NULL DEFAULT 5,
      next_retry_at TEXT,
      last_error TEXT,
      spreadsheet_id TEXT,
      sheet_row_number INTEGER,
      synced_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Ensure schema upgrades for existing databases
  const settingsCols = db.prepare('PRAGMA table_info(quiz_settings)').all() as Array<{ name: string }>;
  if (!settingsCols.some((c) => c.name === 'google_apps_script_url')) {
    db.exec('ALTER TABLE quiz_settings ADD COLUMN google_apps_script_url TEXT;');
  }

  seedDefaults(db);
  return db;
}

function seedDefaults(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // 1. Seed default quiz_settings
  const existingSettings = db
    .prepare('SELECT id, teacher_invite_code FROM quiz_settings LIMIT 1')
    .get() as { id: string; teacher_invite_code: string } | undefined;
  if (!existingSettings) {
    const inviteCode = process.env.TEACHER_INVITE_CODE?.trim() || '2026';
    db.prepare(`
      INSERT INTO quiz_settings (
        id, title, duration_minutes, passing_percentage, warning_limit,
        auto_submit_on_warning_limit, allow_multiple_attempts, max_attempts_per_student,
        is_quiz_active, teacher_invite_code, google_spreadsheet_id, google_sheet_name,
        google_apps_script_url, created_at, updated_at
      ) VALUES (?, ?, 30, 40, 3, 0, 1, 5, 1, ?, ?, 'Attempts', ?, ?, ?)
    `).run(
      '00000000-0000-4000-8000-000000000001',
      'MEAN MASTERY — Arithmetic Mean Assessment',
      inviteCode,
      process.env.GOOGLE_SPREADSHEET_ID?.trim() || null,
      process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || null,
      now,
      now
    );
  } else if (existingSettings.teacher_invite_code === 'MEAN-TEACHER-2026') {
    const updatedKey = process.env.TEACHER_INVITE_CODE?.trim() || '2026';
    db.prepare('UPDATE quiz_settings SET teacher_invite_code = ?, updated_at = ? WHERE id = ?').run(
      updatedKey,
      now,
      existingSettings.id
    );
  }

  // 2. Seed initial Teacher/Admin account so first-run setup works immediately
  const existingStaff = db
    .prepare("SELECT id FROM profiles WHERE role IN ('teacher', 'admin') LIMIT 1")
    .get();
  if (!existingStaff) {
    const defaultEmail = process.env.DEFAULT_TEACHER_EMAIL?.trim().toLowerCase() || 'teacher@meanmastery.edu';
    const defaultPassword = process.env.DEFAULT_TEACHER_PASSWORD || 'Teacher@123';
    db.prepare(`
      INSERT INTO profiles (
        id, email, password_hash, full_name, roll_number, class_semester,
        role, must_change_password, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, 'Mathematics Faculty', 'admin', 0, 1, ?, ?)
    `).run(
      '00000000-0000-4000-8000-000000000010',
      defaultEmail,
      hashPassword(defaultPassword),
      'Head Instructor',
      now,
      now
    );
  }

  // 3. Seed 30 daily-life Arithmetic Mean questions (10 per level)
  const qCountRow = db.prepare('SELECT COUNT(*) as cnt FROM question_bank').get() as { cnt: number };
  const aqCountRow = db.prepare('SELECT COUNT(*) as cnt FROM attempt_questions').get() as { cnt: number };
  if (qCountRow.cnt === 90 && aqCountRow.cnt === 0) {
    db.exec("DELETE FROM question_bank WHERE id LIKE '00000000-0000-4000-8000-000000001%';");
  }

  const remainingQCount = db.prepare('SELECT COUNT(*) as cnt FROM question_bank').get() as { cnt: number };
  if (remainingQCount.cnt === 0) {
    const localDataPath = path.join(__dirname, 'data', 'question-bank-data.json');
    const cwdDataPath = path.resolve(process.cwd(), 'server', 'data', 'question-bank-data.json');
    const dataPath = fs.existsSync(localDataPath) ? localDataPath : cwdDataPath;
    const questions = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as SeedQuestion[];
    const insertStmt = db.prepare(`
      INSERT INTO question_bank (
        id, difficulty_level, topic, question_text,
        option_a, option_b, option_c, option_d,
        correct_option, explanation, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    db.exec('BEGIN');
    try {
      questions.forEach((q, idx) => {
        const id = `00000000-0000-4000-8000-000000001${String(idx + 1).padStart(3, '0')}`;
        insertStmt.run(
          id,
          q.difficulty_level,
          q.topic,
          q.question_text,
          q.option_a,
          q.option_b,
          q.option_c,
          q.option_d,
          q.correct_option,
          q.explanation,
          now,
          now
        );
      });
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}
