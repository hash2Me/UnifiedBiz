import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

// Deterministic fallback secret on Vercel when JWT_SECRET is omitted so all serverless instances share the same key;
// random ephemeral secret otherwise (always set JWT_SECRET in production).
const fallbackJwtSecret = process.env.VERCEL
  ? crypto
      .createHash('sha256')
      .update(process.env.VERCEL_PROJECT_ID || 'unifiedbiz-vercel-demo-secret')
      .digest('hex')
  : crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  dbHost: process.env.DB_HOST || '127.0.0.1',
  dbPort: Number(process.env.DB_PORT) || 3306,
  dbUser: process.env.DB_USER || 'unifiedbiz_app',
  dbPassword: process.env.DB_PASSWORD || '',
  dbName: process.env.DB_NAME || 'unifiedbiz',
  dbMode: (process.env.DB_MODE || 'auto') as 'auto' | 'mysql',
  jwtSecret: process.env.JWT_SECRET || fallbackJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
};
