import { Router } from 'express';
import type { Logger } from '../../config/logger.js';
import { sendData, sendPage } from '../../shared/http/responses.js';
import { parseIdParam } from '../../shared/validation/common-schemas.js';
import { noteActivity } from '../activity/activity.service.js';
import { asTaka, asText, asYesNo, describeChanges } from '../activity/describe-changes.js';
import { getCurrentUser } from '../auth/authenticate.js';
import {
  createCoupon,
  deleteCoupon,
  getCoupon,
  listCoupons,
  toAdminCoupon,
  updateCoupon,
} from './coupon-admin.service.js';
import { couponQuerySchema, createCouponSchema, updateCouponSchema } from './coupon.schema.js';

const LOGGED_FIELDS = {
  code: { label: 'Code', format: asText },
  type: { label: 'Type', format: asText },
  value: { label: 'Discount' },
  minSubtotal: { label: 'Smallest order', format: asTaka },
  maxDiscount: { label: 'Largest discount', format: asTaka },
  startsOn: { label: 'From', format: asText },
  endsOn: { label: 'Until', format: asText },
  usageLimit: { label: 'Uses in total', format: asText },
  limitPerCustomer: { label: 'Uses for each customer', format: asText },
  isActive: { label: 'Switched on', format: asYesNo },
};

export function createAdminCouponsRouter(logger: Logger): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = couponQuerySchema.parse(req.query);
    const { items, totalItems } = await listCoupons(query);
    sendPage(res, query, { items: items.map(toAdminCoupon), totalItems });
  });

  router.post('/', async (req, res) => {
    const coupon = await createCoupon(createCouponSchema.parse(req.body));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'coupon.created', target: coupon.code },
      logger,
    );
    sendData(res, toAdminCoupon(coupon), 201);
  });

  router.patch('/:id', async (req, res) => {
    const id = parseIdParam(req);
    const input = updateCouponSchema.parse(req.body);
    const before = toAdminCoupon(await getCoupon(id));
    const after = toAdminCoupon(await updateCoupon(id, input));
    await noteActivity(
      {
        actorId: getCurrentUser(req)._id,
        action: 'coupon.updated',
        target: after.code,
        changes: describeChanges(before, after, LOGGED_FIELDS),
      },
      logger,
    );
    sendData(res, after);
  });

  router.delete('/:id', async (req, res) => {
    const { code } = await deleteCoupon(parseIdParam(req));
    await noteActivity(
      { actorId: getCurrentUser(req)._id, action: 'coupon.deleted', target: code },
      logger,
    );
    res.status(204).end();
  });

  return router;
}
