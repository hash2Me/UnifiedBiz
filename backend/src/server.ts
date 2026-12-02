import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.ts';
import { checkMySqlConnection } from './config/db.ts';
import { env } from './config/env.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

async function start() {
  const dbStatus = await checkMySqlConnection();
  console.log(`[UnifiedBiz] ${dbStatus.message}`);

  const app = createApp();

  app.get('/erd-print', (_req, res) => {
    res.sendFile(path.join(rootDir, 'docs/erd_printable.html'));
  });

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.join(rootDir, 'frontend/vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(rootDir, 'frontend/dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[UnifiedBiz] Server listening on http://0.0.0.0:${env.port}`);
  });
}

start();
