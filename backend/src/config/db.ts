import mysql from 'mysql2/promise';
import { env } from './env.ts';

export interface DbStatus {
  engine: 'mysql' | 'preview-mirror';
  connected: boolean;
  database: string;
  message: string;
}

export const pool = mysql.createPool({
  host: env.dbHost,
  port: env.dbPort,
  user: env.dbUser,
  password: env.dbPassword,
  database: env.dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2500,
  decimalNumbers: true,
  timezone: 'Z',
});

let cachedEngine: 'mysql' | 'preview-mirror' | null = null;

export async function checkMySqlConnection(): Promise<DbStatus> {
  if (process.env.VERCEL && !process.env.DB_HOST && env.dbMode === 'auto') {
    cachedEngine = 'preview-mirror';
    return {
      engine: 'preview-mirror',
      connected: true,
      database: env.dbName,
      message: 'Running in-memory relational DBMS mirror on Vercel (DB_MODE=auto)',
    };
  }
  try {
    const conn = await pool.getConnection();
    try {
      await conn.query('SELECT 1 AS ok');
      cachedEngine = 'mysql';
      return {
        engine: 'mysql',
        connected: true,
        database: env.dbName,
        message: `Connected to MySQL 8.0 (${env.dbHost}:${env.dbPort}/${env.dbName})`,
      };
    } finally {
      conn.release();
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Connection failed';
    if (env.dbMode === 'mysql') {
      return {
        engine: 'mysql',
        connected: false,
        database: env.dbName,
        message: errMsg,
      };
    }
    cachedEngine = 'preview-mirror';
    return {
      engine: 'preview-mirror',
      connected: true,
      database: env.dbName,
      message: `MySQL server unreachable (${errMsg}); running in-memory relational DBMS mirror (DB_MODE=auto)`,
    };
  }
}

export function isUsingMySql(): boolean {
  return cachedEngine === 'mysql';
}
