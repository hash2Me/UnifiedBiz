import cors from 'cors';
import express from 'express';
import { checkMySqlConnection } from './config/db.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { accountingRouter } from './routes/accounting.routes.ts';
import { adminRouter } from './routes/admin.routes.ts';
import { authRouter } from './routes/auth.routes.ts';
import { commerceRouter } from './routes/commerce.routes.ts';
import { hrPayrollRouter } from './routes/hrPayroll.routes.ts';
import { inventoryRouter } from './routes/inventory.routes.ts';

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

  app.use('/api/auth', authRouter);
  app.use('/api', inventoryRouter);
  app.use('/api', commerceRouter);
  app.use('/api', hrPayrollRouter);
  app.use('/api', accountingRouter);
  app.use('/api', adminRouter);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
