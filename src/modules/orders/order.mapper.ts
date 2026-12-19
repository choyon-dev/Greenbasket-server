import type { OrderDocument } from './order.model.js';

export function toOrderSummary(order: OrderDocument) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    itemCount: order.items.reduce((count, { quantity }) => count + quantity, 0),
    grandTotal: order.grandTotal,
    paymentExpiresAt: order.paymentExpiresAt,
    createdAt: order.createdAt,
  };
}

export function toOrderDetails(order: OrderDocument) {
  const { delivery } = order;
  return {
    ...toOrderSummary(order),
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
    deliveryCharge: order.deliveryCharge,
    statusHistory: order.statusHistory.map(({ status, changedAt, reason }) => ({
      status,
      changedAt,
      reason,
    })),
  };
}
