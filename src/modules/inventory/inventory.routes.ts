import { Router } from 'express';
import mongoose from 'mongoose';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { getCurrentUser } from '../auth/authenticate.js';
import { toAdminProduct } from '../products/product.mapper.js';
import { adjustStockSchema, stockMovementQuerySchema } from './inventory.schema.js';
import { changeStock, listStockMovements, toStockMovement } from './inventory.service.js';

/** Mounted below the administrator products path. */
export function createAdminInventoryRouter(): Router {
  const router = Router();

  router.get('/:id/stock-movements', async (req, res) => {
    const id = parseIdParam(req);
    const query = stockMovementQuerySchema.parse(req.query);
    const { items, totalItems } = await listStockMovements(id, query);
    sendPage(res, query, { items: items.map(toStockMovement), totalItems });
  });

  router.post('/:id/stock', async (req, res) => {
    const productId = parseIdParam(req);
    const { change, note } = adjustStockSchema.parse(req.body);
    const actorId = getCurrentUser(req)._id;

    const product = await mongoose.connection.transaction((session) =>
      changeStock({ productId, change, note, actorId, reason: 'adjustment' }, session),
    );
    sendData(res, toAdminProduct(product));
  });

  return router;
}
