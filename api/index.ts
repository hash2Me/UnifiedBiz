import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response } from 'express';
import { createApp } from '../backend/src/app.ts';
import { checkMySqlConnection } from '../backend/src/config/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const erdPrintablePath = path.resolve(__dirname, '../docs/erd_printable.html');

const app = createApp();
app.get('/erd-print', (_req, res) => {
  res.sendFile(erdPrintablePath);
});

let dbInitPromise: Promise<unknown> | null = null;
function ensureDbReady() {
  if (!dbInitPromise) {
    dbInitPromise = checkMySqlConnection();
  }
  return dbInitPromise;
}

export default async function handler(req: Request, res: Response) {
  if (!req.url?.startsWith('/erd-print')) {
    await ensureDbReady();
  }
  return app(req, res);
}
