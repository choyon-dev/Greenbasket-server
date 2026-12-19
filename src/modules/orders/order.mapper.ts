import { canCustomerCancel, canPayOnline, getAdminActions } from './order-actions.js';
import type { OrderDocument } from './order.model.js';

const PREVIEW_ITEMS = 4;

export function toOrderSummary(order: OrderDocument) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    itemCount: order.items.reduce((count, { quantity }) => count + quantity, 0),
    /** The first products, for small pictures in lists. */
    previewItems: order.items
      .slice(0, PREVIEW_ITEMS)
      .map(({ name, imageUrl }) => ({ name, imageUrl })),
    productCount: order.items.length,
    grandTotal: order.grandTotal,
    paymentExpiresAt: order.paymentExpiresAt,
    createdAt: order.createdAt,
  };
}

export function toOrderDetails(order: OrderDocument) {
  const { delivery } = order;
  return {
    ...toOrderSummary(order),
    canCustomerCancel: canCustomerCancel(order),
    canPayOnline: canPayOnline(order),
    items: order.items.map((item) => ({
      productId: item.productId.toString(),
      name: item.name,
      imageUrl: item.imageUrl,
      unit: item.unit,
      regularPrice: item.regularPrice,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    delivery: {
      name: delivery.name,
      phone: delivery.phone,
      addressLine: delivery.addressLine,
      area: delivery.area,
      city: delivery.city,
      note: delivery.note,
    },
    itemsSubtotal: order.itemsSubtotal,
    productSavings: order.productSavings,
    discount: order.discount,
    couponCode: order.couponCode,
    deliveryCharge: order.deliveryCharge,
    statusHistory: order.statusHistory.map(({ status, changedAt, reason }) => ({
      status,
      changedAt,
      reason,
    })),
  };
}

/** The summary together with the customer, for lists of the administrator. */
export function toAdminOrderSummary(order: OrderDocument) {
  return {
    ...toOrderSummary(order),
    actions: getAdminActions(order),
    customerName: order.delivery.name,
    customerEmail: order.customerEmail,
    area: order.delivery.area,
  };
}
