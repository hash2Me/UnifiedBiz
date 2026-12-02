import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { AppError } from './errorHandler.ts';

export interface AuthUser {
  userId: number;
  roleId: number;
  roleName: string;
  username: string;
  fullName: string;
  email: string;
  permissions: string[];
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function signAuthToken(user: AuthUser): string {
  return jwt.sign(user, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] });
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthUser;
    req.user = decoded;
    next();
  } catch {
    next(new AppError('Session expired or invalid token. Please sign in again.', 401, 'UNAUTHORIZED'));
  }
}

export function requirePermission(permissionCode: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!req.user.permissions.includes(permissionCode)) {
      next(
        new AppError(
          `Permission denied: requires '${permissionCode}'.`,
          403,
          'FORBIDDEN',
        ),
      );
      return;
    }
    next();
  };
}
