import { Router } from 'express';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { dataService } from '../services/dataService.ts';

export const adminRouter = Router();

adminRouter.get('/dashboard', requireAuth, requirePermission('dashboard.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.getDashboard());
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '');
    res.json(await dataService.globalSearch(q));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', requireAuth, requirePermission('admin.users'), async (_req, res, next) => {
  try {
    res.json(await dataService.listUsers());
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/users', requireAuth, requirePermission('admin.users'), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createUser(req.body));
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/users/:id', requireAuth, requirePermission('admin.users'), async (req, res, next) => {
  try {
    res.json(await dataService.updateUser(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/roles', requireAuth, requirePermission('admin.users'), async (_req, res, next) => {
  try {
    res.json(await dataService.listRolesAndPermissions());
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/roles/:id/permissions', requireAuth, requirePermission('admin.users'), async (req, res, next) => {
  try {
    res.json(await dataService.updateRolePermissions(Number(req.params.id), req.body.permissionIds || []));
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', requireAuth, requirePermission('admin.audit'), async (req, res, next) => {
  try {
    res.json(
      await dataService.listAuditLogs({
        table: req.query.table ? String(req.query.table) : undefined,
        action: req.query.action ? String(req.query.action) : undefined,
        from: req.query.from ? String(req.query.from) : undefined,
        to: req.query.to ? String(req.query.to) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/environment', requireAuth, (_req, res) => {
  res.json(dataService.getFirmEnvironment());
});

adminRouter.put('/environment', requireAuth, requirePermission('admin.users'), (req, res) => {
  res.json(dataService.updateFirmEnvironment(req.body || {}));
});
