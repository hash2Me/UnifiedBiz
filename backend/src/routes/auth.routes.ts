import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { dataService } from '../services/dataService.ts';

export const authRouter = Router();

authRouter.post('/login', async (req, res, next) => {
  try {
    const identifier = String(req.body?.email || req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      throw new AppError('Email/username and password are required.', 400, 'VALIDATION_ERROR');
    }

    const user = await dataService.findUserForLogin(identifier);
    if (!user || !user.isActive) {
      throw new AppError('Invalid credentials or inactive account.', 401, 'INVALID_CREDENTIALS');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError('Invalid credentials or inactive account.', 401, 'INVALID_CREDENTIALS');
    }

    const authUser = {
      userId: user.userId,
      roleId: user.roleId,
      roleName: user.roleName,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      permissions: user.permissions,
    };

    const token = signAuthToken(authUser);
    res.json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user, environment: dataService.getFirmEnvironment() });
});

authRouter.post('/register-firm', async (req, res, next) => {
  try {
    const result = await dataService.registerFirm(req.body || {});
    if (!result.authUser) {
      throw new AppError('Unable to load newly created admin user.', 500, 'INTERNAL_ERROR');
    }
    const authUser = {
      userId: result.authUser.userId,
      roleId: result.authUser.roleId,
      roleName: result.authUser.roleName,
      username: result.authUser.username,
      fullName: result.authUser.fullName,
      email: result.authUser.email,
      permissions: result.authUser.permissions,
    };
    const token = signAuthToken(authUser);
    res.status(201).json({ token, user: authUser, environment: result.environment });
  } catch (err) {
    next(err);
  }
});
