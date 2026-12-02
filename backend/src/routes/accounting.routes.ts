import { Router } from 'express';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { dataService } from '../services/dataService.ts';

export const accountingRouter = Router();

accountingRouter.get('/accounts', requireAuth, requirePermission('accounting.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listAccounts());
  } catch (err) {
    next(err);
  }
});

accountingRouter.post('/accounts', requireAuth, requirePermission('accounting.manage'), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createAccount(req.body));
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/expenses', requireAuth, requirePermission('accounting.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listExpenses());
  } catch (err) {
    next(err);
  }
});

accountingRouter.post('/expenses', requireAuth, requirePermission('accounting.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createExpense(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/journal-entries', requireAuth, requirePermission('accounting.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listJournalEntries());
  } catch (err) {
    next(err);
  }
});

accountingRouter.post('/journal-entries', requireAuth, requirePermission('accounting.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.postManualJournalEntry(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

// Reports
accountingRouter.get('/reports/trial-balance', requireAuth, requirePermission('reports.view'), async (req, res, next) => {
  try {
    const from = String(req.query.from || '2026-01-01');
    const to = String(req.query.to || '2099-12-31');
    res.json(await dataService.getTrialBalance(from, to));
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/reports/profit-loss', requireAuth, requirePermission('reports.view'), async (req, res, next) => {
  try {
    const from = String(req.query.from || '2026-01-01');
    const to = String(req.query.to || '2099-12-31');
    const rows = await dataService.getTrialBalance(from, to);
    const revenue = rows.filter((r) => r.account_type === 'revenue');
    const expenses = rows.filter((r) => r.account_type === 'expense');
    const totalRevenue = revenue.reduce((acc, r) => acc + Number(r.net_balance), 0);
    const totalExpenses = expenses.reduce((acc, r) => acc + Number(r.net_balance), 0);
    res.json({
      from,
      to,
      revenue,
      expenses,
      totalRevenue,
      totalExpenses,
      netProfit: Math.round((totalRevenue - totalExpenses) * 100) / 100,
    });
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/reports/sales', requireAuth, requirePermission('reports.view'), async (req, res, next) => {
  try {
    const from = String(req.query.from || '2026-01-01');
    const to = String(req.query.to || '2099-12-31');
    const invoices = await dataService.listSalesInvoices();
    res.json(invoices.filter((i) => String(i.invoice_date) >= from && String(i.invoice_date) <= to));
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/reports/stock', requireAuth, requirePermission('reports.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listProducts());
  } catch (err) {
    next(err);
  }
});

accountingRouter.get('/reports/payroll', requireAuth, requirePermission('reports.view'), async (req, res, next) => {
  try {
    const month = req.query.month ? String(req.query.month) : undefined;
    res.json(await dataService.listPayroll(month));
  } catch (err) {
    next(err);
  }
});
