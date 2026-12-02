import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.ts';
import { initDatabase } from '../server/db.ts';
import { buildSheetRow, SHEET_HEADERS } from '../server/googleSheets.ts';
import {
  exportResultsToCsv,
  formatDurationSeconds,
  getGradeInfo,
  getPerformanceCategory,
  normalizeLoginIdentifier,
} from '../src/lib/quizUtils';
import type { QuizResult } from '../src/types/database';

let server: http.Server;
let baseUrl: string;

async function reqJson<T = Record<string, unknown>>(
  path: string,
  options?: { method?: string; token?: string; body?: unknown }
): Promise<{ status: number; data: T }> {
  const resp = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = (await resp.json()) as T;
  return { status: resp.status, data };
}

beforeAll(async () => {
  const db = initDatabase(':memory:');
  const app = createApp(db, { jwtSecret: 'test-jwt-secret-key-for-vitest-run' });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('End-to-End Simple Login & 30-Question Assessment API', () => {
  let teacherToken = '';
  const studentTokens: Array<{ roll: string; token: string; attemptId?: string }> = [];

  it('allows teacher login using ONLY Teacher Access Key and rejects wrong keys', async () => {
    const badKey = await reqJson('/api/auth/teacher-login', {
      method: 'POST',
      body: { access_key: 'WRONG-KEY' },
    });
    expect(badKey.status).toBe(401);

    const emptyKey = await reqJson('/api/auth/teacher-login', {
      method: 'POST',
      body: { access_key: '' },
    });
    expect(emptyKey.status).toBe(400);

    const goodKey = await reqJson<{ token: string; profile: { role: string } }>(
      '/api/auth/teacher-login',
      {
        method: 'POST',
        body: { access_key: '2026' },
      }
    );
    expect(goodKey.status).toBe(200);
    expect(['teacher', 'admin']).toContain(goodKey.data.profile.role);
    teacherToken = goodKey.data.token;

    const dashRes = await reqJson<{ teachers: Array<{ email: string }> }>('/api/teacher/dashboard', {
      token: teacherToken,
    });
    expect(dashRes.status).toBe(200);
    expect(dashRes.data.teachers.length).toBeGreaterThanOrEqual(1);
  });

  it('logs in 5 students using ONLY Roll Number and Class / Semester and enforces RBAC', async () => {
    const missingClass = await reqJson('/api/auth/student-login', {
      method: 'POST',
      body: { roll_number: 'BCA26-001', class_semester: '' },
    });
    expect(missingClass.status).toBe(400);

    for (let i = 1; i <= 5; i++) {
      const roll = `BCA26-00${i}`;
      const loginRes = await reqJson<{
        token: string;
        profile: { role: string; roll_number: string; class_semester: string };
      }>('/api/auth/student-login', {
        method: 'POST',
        body: { roll_number: roll, class_semester: 'BCA Sem 2' },
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.data.profile.role).toBe('student');
      expect(loginRes.data.profile.roll_number).toBe(roll);
      expect(loginRes.data.profile.class_semester).toBe('BCA Sem 2');
      studentTokens.push({ roll, token: loginRes.data.token });
    }

    // Returning student updates class/semester cleanly if needed
    const repeatLogin = await reqJson<{
      profile: { roll_number: string; class_semester: string };
    }>('/api/auth/student-login', {
      method: 'POST',
      body: { roll_number: 'bca26-001', class_semester: 'BCA Sem 3' },
    });
    expect(repeatLogin.status).toBe(200);
    expect(repeatLogin.data.profile.roll_number).toBe('BCA26-001');
    expect(repeatLogin.data.profile.class_semester).toBe('BCA Sem 3');

    // Student cannot access teacher routes or question bank
    const blockedDash = await reqJson('/api/teacher/dashboard', { token: studentTokens[0].token });
    expect(blockedDash.status).toBe(403);
    const blockedBank = await reqJson('/api/questions', { token: studentTokens[0].token });
    expect(blockedBank.status).toBe(403);
  });

  it('generates 30-question randomized sets (10 per level) with different questions per student, saves, restores, and scores securely', async () => {
    const questionSequences = new Set<string>();
    const questionTextSets = new Set<string>();

    for (const st of studentTokens) {
      const startRes = await reqJson<{
        restored: boolean;
        attempt: { id: string };
        questions: Array<{
          question_order: number;
          difficulty_level: number;
          question_text_snapshot: string;
          options_snapshot: Array<{ key: string; text: string }>;
          correct_option_snapshot?: string;
          explanation_snapshot?: string;
        }>;
      }>('/api/quiz/start', { method: 'POST', token: st.token });

      expect(startRes.status).toBe(200);
      expect(startRes.data.restored).toBe(false);
      expect(startRes.data.questions).toHaveLength(30);
      expect(startRes.data.questions.filter((q) => q.difficulty_level === 1)).toHaveLength(10);
      expect(startRes.data.questions.filter((q) => q.difficulty_level === 2)).toHaveLength(10);
      expect(startRes.data.questions.filter((q) => q.difficulty_level === 3)).toHaveLength(10);

      // Correct answers and explanations must NEVER be exposed during the exam, and every question has 4 distinct options
      for (const q of startRes.data.questions) {
        expect(q.correct_option_snapshot).toBeUndefined();
        expect(q.explanation_snapshot).toBeUndefined();
        expect(new Set(q.options_snapshot.map((o) => o.text)).size).toBe(4);
      }

      st.attemptId = startRes.data.attempt.id;
      questionSequences.add(startRes.data.questions.map((q) => q.question_text_snapshot).join('|'));
      questionTextSets.add(
        [...startRes.data.questions.map((q) => q.question_text_snapshot)].sort().join('|')
      );

      // Save an answer for Q1 & record an anti-cheat warning
      const saveRes = await reqJson('/api/quiz/save-answer', {
        method: 'POST',
        token: st.token,
        body: { attempt_id: st.attemptId, question_order: 1, selected_option_key: 'B' },
      });
      expect(saveRes.status).toBe(200);

      const actRes = await reqJson<{ warning_count: number }>('/api/quiz/activity', {
        method: 'POST',
        token: st.token,
        body: { attempt_id: st.attemptId, event_type: 'tab_switch', details: 'Switched tab' },
      });
      expect(actRes.status).toBe(200);
      expect(actRes.data.warning_count).toBe(1);

      // Verify refresh restoration preserves saved answer on Q1
      const restoreRes = await reqJson<{
        restored: boolean;
        questions: Array<{ question_order: number; selected_option_key: string | null }>;
      }>('/api/quiz/start', { method: 'POST', token: st.token });
      expect(restoreRes.data.restored).toBe(true);
      expect(restoreRes.data.questions[0].selected_option_key).toBe('B');

      // Submit quiz
      const submitRes = await reqJson<{
        result: QuizResult;
      }>('/api/quiz/submit', {
        method: 'POST',
        token: st.token,
        body: { attempt_id: st.attemptId },
      });
      expect(submitRes.status).toBe(200);
      expect(submitRes.data.result.suspicious_activity_count).toBe(1);
      expect(
        submitRes.data.result.correct_answers +
          submitRes.data.result.incorrect_answers +
          submitRes.data.result.unanswered_questions
      ).toBe(30);
    }

    // All 5 students received distinct randomized question sequences AND distinct question text sets
    expect(questionSequences.size).toBe(5);
    expect(questionTextSets.size).toBe(5);

    // Student 0 cannot inspect Student 1's review
    const crossReview = await reqJson(`/api/results/${studentTokens[1].attemptId}/review`, {
      token: studentTokens[0].token,
    });
    expect(crossReview.status).toBe(403);

    // Teacher sees all 5 results and sync jobs in dashboard
    const finalDash = await reqJson<{
      students: unknown[];
      results: QuizResult[];
      sync_jobs: Array<{ result_id: string }>;
    }>('/api/teacher/dashboard', { token: teacherToken });
    expect(finalDash.status).toBe(200);
    expect(finalDash.data.students).toHaveLength(5);
    expect(finalDash.data.results).toHaveLength(5);
    expect(finalDash.data.sync_jobs).toHaveLength(5);
  });

  it('validates performance brackets, grade system, identifier normalization, Google Sheets 21-column row, and CSV export', () => {
    expect(getPerformanceCategory(95)).toBe('Outstanding');
    expect(getPerformanceCategory(80)).toBe('Excellent');
    expect(getPerformanceCategory(65)).toBe('Good');
    expect(getPerformanceCategory(45)).toBe('Average');
    expect(getPerformanceCategory(20)).toBe('Needs Improvement');

    expect(getGradeInfo(95)).toMatchObject({ grade: 'A+', tier: 'celebration' });
    expect(getGradeInfo(82)).toMatchObject({ grade: 'A', tier: 'celebration' });
    expect(getGradeInfo(74)).toMatchObject({ grade: 'B+', tier: 'sparkle' });
    expect(getGradeInfo(62)).toMatchObject({ grade: 'B', tier: 'sparkle' });
    expect(getGradeInfo(52)).toMatchObject({ grade: 'C', tier: 'steady' });
    expect(getGradeInfo(42)).toMatchObject({ grade: 'D', tier: 'steady' });
    expect(getGradeInfo(25)).toMatchObject({ grade: 'F', tier: 'support' });

    expect(normalizeLoginIdentifier('BCA26-001')).toBe('bca26-001@meanmastery.edu');
    expect(normalizeLoginIdentifier('Teacher@College.EDU')).toBe('teacher@college.edu');

    expect(SHEET_HEADERS).toHaveLength(21);
    const sampleResult: QuizResult = {
      id: 'res-uuid-001',
      attempt_id: 'att-uuid-001',
      student_id: 'stu-uuid-001',
      student_name: 'Aarav Sharma',
      roll_number: 'BCA26-001',
      class_semester: 'BCA Sem 2',
      attempt_date: '2026-12-01',
      started_at: '2026-12-01T10:00:00.000Z',
      submitted_at: '2026-12-01T10:18:45.000Z',
      level_1_marks: 9,
      level_2_marks: 8,
      level_3_marks: 7,
      total_score: 24,
      percentage: 80,
      correct_answers: 24,
      incorrect_answers: 4,
      unanswered_questions: 2,
      time_taken_seconds: 1125,
      suspicious_activity_count: 1,
      performance_category: 'Excellent',
      result_status: 'Pass',
      feedback: 'Strong mastery of mean calculations.',
      google_sheets_sync_status: 'synced',
      created_at: '2026-12-01T10:18:45.000Z',
    };

    const row = buildSheetRow(sampleResult);
    expect(row).toHaveLength(21);
    expect(row[13]).toBe('A');
    expect(row[17]).toBe(formatDurationSeconds(1125));
    expect(row[20]).toBe('Synced');

    const csv = exportResultsToCsv([sampleResult]);
    expect(csv.split('\n')).toHaveLength(2);
    expect(csv).toContain('Aarav Sharma');
    expect(csv).toContain(',A,');
  });

  it('automatically syncs quiz results to Google Apps Script webhook when configured', async () => {
    const receivedPayloads: Array<{ sheet_name: string; row: unknown[]; result: { grade: string } }> = [];
    const hookServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        receivedPayloads.push(JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, rowNumber: 2 }));
      });
    });

    await new Promise<void>((resolve) => hookServer.listen(0, '127.0.0.1', () => resolve()));
    try {
      const addr = hookServer.address() as AddressInfo;
      const hookUrl = `http://127.0.0.1:${addr.port}/exec`;

      // Configure Apps Script URL in settings as teacher
      const setRes = await reqJson('/api/teacher/settings', {
        method: 'PUT',
        token: teacherToken,
        body: {
          teacher_invite_code: '2026',
          google_apps_script_url: hookUrl,
          google_sheet_name: 'ExamResults',
        },
      });
      expect(setRes.status).toBe(200);

      // Retry all pending/failed sync jobs -> should push 5 results to Apps Script webhook
      const syncRes = await reqJson<{ processed: number; synced_count: number }>('/api/sheets/sync', {
        method: 'POST',
        token: teacherToken,
        body: { retry_all: true },
      });
      expect(syncRes.status).toBe(200);
      expect(syncRes.data.synced_count).toBe(5);
      expect(receivedPayloads).toHaveLength(5);
      expect(receivedPayloads[0].sheet_name).toBe('ExamResults');
      expect(receivedPayloads[0].row).toHaveLength(21);
      expect(receivedPayloads[0].result.grade).toBeTruthy();
    } finally {
      await new Promise<void>((resolve) => hookServer.close(() => resolve()));
    }
  });
});
