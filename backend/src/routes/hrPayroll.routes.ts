import { Router } from 'express';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { dataService } from '../services/dataService.ts';

export const hrPayrollRouter = Router();

hrPayrollRouter.get('/departments', requireAuth, requirePermission('hr.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listDepartments());
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/departments', requireAuth, requirePermission('hr.manage'), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createDepartment(req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/employees', requireAuth, requirePermission('hr.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listEmployees());
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/employees', requireAuth, requirePermission('hr.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createEmployee(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.put('/employees/:id', requireAuth, requirePermission('hr.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await dataService.updateEmployee(req.user!.userId, Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/attendance', requireAuth, requirePermission('hr.view'), async (req, res, next) => {
  try {
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));
    res.json(await dataService.listAttendance(month));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/attendance', requireAuth, requirePermission('hr.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.upsertAttendance(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/loans', requireAuth, requirePermission('hr.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listLoans());
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/loans', requireAuth, requirePermission('hr.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createLoan(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/salary-structures', requireAuth, requirePermission('payroll.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listSalaryStructures());
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.put('/salary-structures/:employeeId', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await dataService.upsertSalaryStructure(req.user!.userId, Number(req.params.employeeId), req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/bonuses', requireAuth, requirePermission('payroll.view'), async (req, res, next) => {
  try {
    res.json(await dataService.listBonuses(req.query.month ? String(req.query.month) : undefined));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/bonuses', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createBonus(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/deductions', requireAuth, requirePermission('payroll.view'), async (req, res, next) => {
  try {
    res.json(await dataService.listDeductions(req.query.month ? String(req.query.month) : undefined));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/deductions', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createDeduction(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.get('/payroll', requireAuth, requirePermission('payroll.view'), async (req, res, next) => {
  try {
    res.json(await dataService.listPayroll(req.query.month ? String(req.query.month) : undefined));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/payroll/generate', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await dataService.generatePayroll(req.user!.userId, String(req.body.pay_month)));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/payroll/:id/approve', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await dataService.transitionPayrollStatus(req.user!.userId, Number(req.params.id), 'approved'));
  } catch (err) {
    next(err);
  }
});

hrPayrollRouter.post('/payroll/:id/lock', requireAuth, requirePermission('payroll.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.json(await dataService.transitionPayrollStatus(req.user!.userId, Number(req.params.id), 'locked'));
  } catch (err) {
    next(err);
  }
});
