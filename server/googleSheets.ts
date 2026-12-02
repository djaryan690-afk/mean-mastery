import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export const SHEET_HEADERS = [
  'Result ID',
  'Student Name',
  'Roll Number',
  'Class',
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

export function computeLetterGrade(percentage: number): 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'F' {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 40) return 'D';
  return 'F';
}

export interface QuizResultRow {
  id: string;
  attempt_id: string;
  student_name: string;
  roll_number: string;
  class_semester: string;
  attempt_date: string;
  started_at: string;
  submitted_at: string;
  level_1_marks: number;
  level_2_marks: number;
  level_3_marks: number;
  total_score: number;
  percentage: number;
  correct_answers: number;
  incorrect_answers: number;
  unanswered_questions: number;
  time_taken_seconds: number;
  suspicious_activity_count: number;
  result_status: string;
}

function base64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getGoogleAccessToken(serviceAccountEmail: string, privateKeyPem: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: serviceAccountEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${payload}`;
  const normalizedPem = privateKeyPem.replace(/\\n/g, '\n');
  const signature = crypto.createSign('RSA-SHA256').update(unsignedJwt).sign(normalizedPem);
  const jwt = `${unsignedJwt}.${base64Url(signature)}`;

  const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenResp.ok) {
    const errText = await tokenResp.text();
    throw new Error(`Google OAuth token exchange failed (${tokenResp.status}): ${errText}`);
  }

  const tokenData = (await tokenResp.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Google OAuth response did not contain access_token.');
  }
  return tokenData.access_token;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function buildSheetRow(result: QuizResultRow): Array<string | number> {
  return [
    result.id,
    result.student_name,
    result.roll_number,
    result.class_semester,
    result.attempt_id,
    result.attempt_date,
    result.started_at,
    result.submitted_at,
    result.level_1_marks,
    result.level_2_marks,
    result.level_3_marks,
    result.total_score,
    `${Number(result.percentage).toFixed(2)}%`,
    computeLetterGrade(Number(result.percentage)),
    result.correct_answers,
    result.incorrect_answers,
    result.unanswered_questions,
    formatDuration(result.time_taken_seconds),
    result.suspicious_activity_count,
    result.result_status,
    'Synced',
  ];
}

async function ensureSheetHeadersAndCheckDuplicate(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  resultId: string
): Promise<{ alreadyExists: boolean; existingRowNumber?: number }> {
  const encodedRange = encodeURIComponent(`${sheetName}!A:A`);
  const readUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedRange}`;
  const readResp = await fetch(readUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!readResp.ok) {
    const errText = await readResp.text();
    throw new Error(`Failed to read Google Sheet column A (${readResp.status}): ${errText}`);
  }

  const readData = (await readResp.json()) as { values?: string[][] };
  const rows = readData.values ?? [];

  if (rows.length === 0) {
    const headerRange = encodeURIComponent(`${sheetName}!A1:U1`);
    const headerUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${headerRange}?valueInputOption=USER_ENTERED`;
    const headerResp = await fetch(headerUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [SHEET_HEADERS] }),
    });
    if (!headerResp.ok) {
      const errText = await headerResp.text();
      throw new Error(`Failed to write Google Sheet headers (${headerResp.status}): ${errText}`);
    }
    return { alreadyExists: false };
  }

  for (let i = 0; i < rows.length; i++) {
    if (rows[i]?.[0] === resultId) {
      return { alreadyExists: true, existingRowNumber: i + 1 };
    }
  }
  return { alreadyExists: false };
}

async function appendRowToSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  rowValues: Array<string | number>
): Promise<number | null> {
  const range = encodeURIComponent(`${sheetName}!A:U`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values: [rowValues] }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Google Sheets append failed (${resp.status}): ${errText}`);
  }

  const data = (await resp.json()) as { updates?: { updatedRange?: string } };
  const match = data.updates?.updatedRange?.match(/![A-Z]+(\d+):/);
  return match ? Number(match[1]) : null;
}

export async function processSyncJob(
  db: DatabaseSync,
  jobId: string
): Promise<{ status: 'synced' | 'failed'; error?: string; rowNumber?: number | null }> {
  const job = db.prepare('SELECT * FROM sheet_sync_jobs WHERE id = ?').get(jobId) as
    | {
        id: string;
        result_id: string;
        status: string;
        retry_count: number;
        max_retries: number;
        spreadsheet_id: string | null;
        sheet_row_number: number | null;
      }
    | undefined;

  if (!job) {
    throw new Error(`Sync job ${jobId} not found.`);
  }
  if (job.status === 'synced') {
    return { status: 'synced', rowNumber: job.sheet_row_number };
  }

  const nowIso = new Date().toISOString();
  db.prepare(
    "UPDATE sheet_sync_jobs SET status = 'processing', last_error = NULL, updated_at = ? WHERE id = ?"
  ).run(nowIso, jobId);

  try {
    const result = db
      .prepare('SELECT * FROM quiz_results WHERE id = ?')
      .get(job.result_id) as QuizResultRow | undefined;

    if (!result) {
      throw new Error(`Quiz result ${job.result_id} not found.`);
    }

    const settings = db
      .prepare('SELECT google_spreadsheet_id, google_sheet_name, google_apps_script_url FROM quiz_settings LIMIT 1')
      .get() as
      | {
          google_spreadsheet_id: string | null;
          google_sheet_name: string;
          google_apps_script_url: string | null;
        }
      | undefined;

    const sheetName =
      settings?.google_sheet_name?.trim() ||
      process.env.GOOGLE_SHEET_NAME?.trim() ||
      'Attempts';

    const appsScriptUrl =
      settings?.google_apps_script_url?.trim() || process.env.GOOGLE_APPS_SCRIPT_URL?.trim();

    if (appsScriptUrl) {
      const grade = computeLetterGrade(Number(result.percentage));
      const scriptResp = await fetch(appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        body: JSON.stringify({
          sheet_name: sheetName,
          headers: SHEET_HEADERS,
          row: buildSheetRow(result),
          result: { ...result, grade },
        }),
      });

      if (!scriptResp.ok) {
        const errText = await scriptResp.text();
        throw new Error(`Google Apps Script webhook failed (${scriptResp.status}): ${errText}`);
      }

      const rawText = await scriptResp.text();
      let rowNumber: number | null = null;
      try {
        const parsed = JSON.parse(rawText) as { ok?: boolean; error?: string; rowNumber?: number };
        if (parsed.ok === false) {
          throw new Error(parsed.error || 'Google Apps Script returned an error.');
        }
        rowNumber = parsed.rowNumber ?? null;
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.message !== 'Unexpected token' && rawText.trim().startsWith('{')) {
          throw parseErr;
        }
      }

      const syncedAt = new Date().toISOString();
      db.prepare(`
        UPDATE sheet_sync_jobs
        SET status = 'synced', spreadsheet_id = ?, sheet_row_number = ?, synced_at = ?,
            last_error = NULL, next_retry_at = NULL, updated_at = ?
        WHERE id = ?
      `).run('apps-script', rowNumber, syncedAt, syncedAt, jobId);

      db.prepare(
        "UPDATE quiz_results SET google_sheets_sync_status = 'synced', updated_at = ? WHERE id = ?"
      ).run(syncedAt, result.id);

      return { status: 'synced', rowNumber };
    }

    const spreadsheetId =
      settings?.google_spreadsheet_id?.trim() ||
      job.spreadsheet_id?.trim() ||
      process.env.GOOGLE_SPREADSHEET_ID?.trim();

    const serviceAccountEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
    const privateKeyPem = process.env.GOOGLE_PRIVATE_KEY;

    if (!serviceAccountEmail || !privateKeyPem || !spreadsheetId) {
      throw new Error(
        'Configure Google Apps Script Web App URL in Quiz Settings (recommended), or set Google Service Account credentials.'
      );
    }

    const accessToken = await getGoogleAccessToken(serviceAccountEmail, privateKeyPem);
    const dupCheck = await ensureSheetHeadersAndCheckDuplicate(
      accessToken,
      spreadsheetId,
      sheetName,
      result.id
    );

    let rowNumber: number | null = dupCheck.existingRowNumber ?? null;
    if (!dupCheck.alreadyExists) {
      rowNumber = await appendRowToSheet(
        accessToken,
        spreadsheetId,
        sheetName,
        buildSheetRow(result)
      );
    }

    const syncedAt = new Date().toISOString();
    db.prepare(`
      UPDATE sheet_sync_jobs
      SET status = 'synced', spreadsheet_id = ?, sheet_row_number = ?, synced_at = ?,
          last_error = NULL, next_retry_at = NULL, updated_at = ?
      WHERE id = ?
    `).run(spreadsheetId, rowNumber, syncedAt, syncedAt, jobId);

    db.prepare(
      "UPDATE quiz_results SET google_sheets_sync_status = 'synced', updated_at = ? WHERE id = ?"
    ).run(syncedAt, result.id);

    return { status: 'synced', rowNumber };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const nextRetryCount = (job.retry_count ?? 0) + 1;
    const backoffMinutes = Math.min(60, Math.pow(2, nextRetryCount));
    const nextRetryAt =
      nextRetryCount < (job.max_retries ?? 5)
        ? new Date(Date.now() + backoffMinutes * 60_000).toISOString()
        : null;
    const failIso = new Date().toISOString();

    db.prepare(`
      UPDATE sheet_sync_jobs
      SET status = 'failed', retry_count = ?, last_error = ?, next_retry_at = ?, updated_at = ?
      WHERE id = ?
    `).run(nextRetryCount, message, nextRetryAt, failIso, jobId);

    db.prepare(
      "UPDATE quiz_results SET google_sheets_sync_status = 'failed', updated_at = ? WHERE id = ?"
    ).run(failIso, job.result_id);

    return { status: 'failed', error: message };
  }
}
