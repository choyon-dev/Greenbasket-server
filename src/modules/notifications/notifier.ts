import type { Types } from 'mongoose';
import type { Logger } from '../../config/logger.js';
import type { Services } from '../integrations/services.js';
import { OrderModel } from '../orders/order.model.js';
import { ProductModel, type ProductDocument } from '../products/product.model.js';
import { getSettings } from '../settings/settings.service.js';
import { createOrderEmail, getDueEmail } from './order-emails.js';

interface NotifierOptions {
  services: Pick<Services, 'getEmailSender'>;
  logger: Logger;
  clientUrl: string;
}

/**
 * Sends emails about changes that are already saved. The methods return at once: a slow or broken
 * email service never delays or breaks an order. Each email is marked in the database before it is
 * sent, so calling a method again for the same change sends nothing twice.
 */
export class Notifier {
  constructor(private readonly options: NotifierOptions) {}

  orderChanged(orderId: Types.ObjectId | string): void {
    this.runInBackground(this.emailCustomer(orderId));
  }

  stockTaken(productIds: Types.ObjectId[]): void {
    this.runInBackground(this.warnAboutLowStock(productIds));
  }

  private runInBackground(work: Promise<void>): void {
    work.catch((error: unknown) => {
      this.options.logger.error({ err: error }, 'Notification could not be sent');
    });
  }

  private async emailCustomer(orderId: Types.ObjectId | string): Promise<void> {
    const sender = await this.options.services.getEmailSender();
    if (!sender) return;
    const order = await OrderModel.findById(orderId);
    const kind = order && getDueEmail(order);
    if (!kind) return;

    const claim = await OrderModel.updateOne(
      { _id: order._id, emailsSent: { $ne: kind } },
      { $addToSet: { emailsSent: kind } },
    );
    if (claim.modifiedCount === 0) return;

    try {
      const { storeName } = await getSettings();
      const orderUrl = `${this.options.clientUrl}/account/orders/${order.id}`;
      await sender.send({
        to: order.customerEmail,
        fromName: storeName,
        ...createOrderEmail(kind, order, orderUrl),
      });
    } catch (error) {
      // Open again, so that the next change or notification can repeat it.
      await OrderModel.updateOne({ _id: order._id }, { $pull: { emailsSent: kind } });
      throw error;
    }
  }

  /** Marks the products that are low and that nobody was told about yet. */
  private async claimLowProducts(productIds: Types.ObjectId[]): Promise<ProductDocument[]> {
    const products: ProductDocument[] = [];
    for (const _id of productIds) {
      const product = await ProductModel.findOneAndUpdate(
        {
          _id,
          archivedAt: null,
          lowStockNotifiedAt: null,
          $expr: { $lte: ['$stock', '$lowStockThreshold'] },
        },
        { lowStockNotifiedAt: new Date() },
        { returnDocument: 'after', timestamps: false },
      );
      if (product) products.push(product);
    }
    return products;
  }

  private async warnAboutLowStock(productIds: Types.ObjectId[]): Promise<void> {
    const [sender, settings] = await Promise.all([
      this.options.services.getEmailSender(),
      getSettings(),
    ]);
    if (!sender || !settings.notificationEmail) return;

    const products = await this.claimLowProducts(productIds);
    if (products.length === 0) return;

    try {
      const list = products.map(({ name, unit, stock }) => `${name} (${unit}): ${stock} left`);
      await sender.send({
        to: settings.notificationEmail,
        fromName: settings.storeName,
        subject:
          products.length === 1 && products[0]
            ? `Low stock: ${products[0].name}`
            : `Low stock: ${products.length} products`,
        text: `${list.join('\n')}\n\nRestock: ${this.options.clientUrl}/admin/products?stockStatus=needs_restock`,
      });
    } catch (error) {
      await ProductModel.updateMany(
        { _id: { $in: products.map(({ _id }) => _id) } },
        { lowStockNotifiedAt: null },
        { timestamps: false },
      );
      throw error;
    }
  }
}
