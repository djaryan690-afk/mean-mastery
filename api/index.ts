import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.ts';
import { getOrCreateJwtSecret } from '../server/auth.ts';
import { initDatabase } from '../server/db.ts';

let cachedApp: ReturnType<typeof createApp> | null = null;

function getApp() {
  if (cachedApp) return cachedApp;

  const dataDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : process.env.VERCEL
    ? '/tmp/mean-mastery-data'
    : path.resolve(process.cwd(), 'data');

  const dbPath = path.join(dataDir, 'mean-mastery.db');
  const db = initDatabase(dbPath);
  const jwtSecret = getOrCreateJwtSecret(dataDir);

  if (process.env.VERCEL && !process.env.JWT_SECRET) {
    console.warn(
      '[MEAN MASTERY AUTH] JWT_SECRET is not set in environment variables. Sessions may not persist across serverless instances.'
    );
  }

  cachedApp = createApp(db, { jwtSecret, serveStatic: false });
  return cachedApp;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const app = getApp();
  return app(req, res);
}
