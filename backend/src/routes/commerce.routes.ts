import { Router } from 'express';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { dataService } from '../services/dataService.ts';

export const commerceRouter = Router();

// Suppliers & Purchasing
commerceRouter.get('/suppliers', requireAuth, requirePermission('purchasing.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listSuppliers());
  } catch (err) {
    next(err);
  }
});

commerceRouter.post('/suppliers', requireAuth, requirePermission('purchasing.manage'), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createSupplier(req.body));
  } catch (err) {
    next(err);
  }
});

commerceRouter.get('/purchases', requireAuth, requirePermission('purchasing.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listPurchases());
  } catch (err) {
    next(err);
  }
});

commerceRouter.post('/purchases', requireAuth, requirePermission('purchasing.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createPurchase(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

// Customers, Sales Invoices & Payments
commerceRouter.get('/customers', requireAuth, requirePermission('sales.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listCustomers());
  } catch (err) {
    next(err);
  }
});

commerceRouter.post('/customers', requireAuth, requirePermission('sales.manage'), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createCustomer(req.body));
  } catch (err) {
    next(err);
  }
});

commerceRouter.get('/sales', requireAuth, requirePermission('sales.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listSalesInvoices());
  } catch (err) {
    next(err);
  }
});

commerceRouter.post('/sales', requireAuth, requirePermission('sales.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.createSalesInvoice(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});

commerceRouter.get('/payments', requireAuth, requirePermission('sales.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listPayments());
  } catch (err) {
    next(err);
  }
});

commerceRouter.post('/payments', requireAuth, requirePermission('sales.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    res.status(201).json(await dataService.recordPayment(req.user!.userId, req.body));
  } catch (err) {
    next(err);
  }
});
