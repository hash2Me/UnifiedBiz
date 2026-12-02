import cors from 'cors';
import express from 'express';
import { checkMySqlConnection } from './config/db.ts';
import { errorHandler } from './middleware/errorHandler.ts';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: true,
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res, next) => {
    try {
      const dbStatus = await checkMySqlConnection();
      res.status(dbStatus.connected ? 200 : 503).json({
        status: dbStatus.connected ? 'ok' : 'degraded',
        service: 'UnifiedBiz API',
        timestamp: new Date().toISOString(),
        database: dbStatus,
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);
  return app;
}
