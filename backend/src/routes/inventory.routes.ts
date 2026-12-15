import { Router } from 'express';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware/auth.ts';
import { dataService } from '../services/dataService.ts';

export const inventoryRouter = Router();

inventoryRouter.get('/categories', requireAuth, requirePermission('inventory.view'), async (_req, res, next) => {
  try {
    res.json(await dataService.listCategories());
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post('/categories', requireAuth, requirePermission('inventory.manage'), async (req, res, next) => {
  try {
    const created = await dataService.createCategory(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

inventoryRouter.get('/products', requireAuth, requirePermission('inventory.view'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const products = await dataService.listProducts();
    const canSeeCost =
      req.user?.permissions.includes('inventory.manage') ||
      req.user?.permissions.includes('accounting.view');
    if (!canSeeCost) {
      res.json(
        (products as Array<Record<string, unknown>>).map(({ cost_price: _cp, stock_value: _sv, reorder_level: _rl, ...rest }) => rest),
      );
      return;
    }
    res.json(products);
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post('/products', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const created = await dataService.createProduct(req.user!.userId, req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

inventoryRouter.put('/products/:id', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const updated = await dataService.updateProduct(req.user!.userId, Number(req.params.id), req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

inventoryRouter.get('/stock', requireAuth, requirePermission('inventory.view'), async (req, res, next) => {
  try {
    const pid = req.query.productId ? Number(req.query.productId) : undefined;
    res.json(await dataService.listStockMovements(pid));
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post('/stock/adjust', requireAuth, requirePermission('inventory.manage'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const result = await dataService.adjustStock(req.user!.userId, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});
