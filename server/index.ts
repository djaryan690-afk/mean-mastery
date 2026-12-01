import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { getOrCreateJwtSecret } from './auth.ts';
import { initDatabase } from './db.ts';
import { processSyncJob } from './googleSheets.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Load .env / .env.local if present (Node 26 doesn't auto-load .env without flag)
for (const envFile of ['.env', '.env.local']) {
  const fullPath = path.join(rootDir, envFile);
  if (fs.existsSync(fullPath)) {
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = val;
        }
      }
    }
  }
}

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, 'data');
const dbPath = path.join(dataDir, 'mean-mastery.db');
const db = initDatabase(dbPath);
const jwtSecret = getOrCreateJwtSecret(dataDir);

const isProd = process.env.NODE_ENV === 'production';
const app = createApp(db, { jwtSecret, serveStatic: isProd });

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`[MEAN MASTERY API] Listening on http://localhost:${port}`);
  console.log(`[MEAN MASTERY DB]  SQLite database at ${dbPath}`);
  console.log(
    `[MEAN MASTERY AUTH] Teacher Access Key: ${process.env.TEACHER_INVITE_CODE || 'MEAN-TEACHER-2026'}`
  );
});

// Background retry worker for failed/pending Google Sheets sync jobs (every 5 minutes)
setInterval(() => {
  const nowIso = new Date().toISOString();
  const dueJobs = db
    .prepare(
      `SELECT id FROM sheet_sync_jobs
       WHERE status IN ('pending', 'failed')
         AND retry_count < max_retries
         AND (next_retry_at IS NULL OR next_retry_at <= ?)
       ORDER BY created_at ASC LIMIT 20`
    )
    .all(nowIso) as Array<{ id: string }>;

  if (dueJobs.length > 0) {
    void (async () => {
      for (const job of dueJobs) {
        await processSyncJob(db, job.id).catch(() => null);
      }
    })();
  }
}, 5 * 60_000).unref();
