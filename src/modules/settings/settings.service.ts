import { AppError } from '../../shared/errors/app-error.js';
import { SETTINGS_ID, SettingsModel, type SettingsDocument } from './settings.model.js';
import type { UpdateSettingsInput } from './settings.schema.js';

/** Returns the settings and creates them with safe defaults on first use. */
export async function getSettings(): Promise<SettingsDocument> {
  const existing = await SettingsModel.findById(SETTINGS_ID);
  if (existing) return existing;

  // An upsert, so that simultaneous first requests still create one document.
  return SettingsModel.findByIdAndUpdate(
    SETTINGS_ID,
    {},
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
}

export async function updateSettings(input: UpdateSettingsInput): Promise<SettingsDocument> {
  const settings = await getSettings();
  settings.set(input);
  if (!settings.acceptsCashOnDelivery && !settings.acceptsCardPayment) {
    throw new AppError(
      422,
      'NO_PAYMENT_METHOD',
      'Keep at least one way to pay, or pause orders instead.',
    );
  }
  return settings.save();
}

/** The settings that every visitor may see. */
export function toPublicSettings(settings: SettingsDocument) {
  const { contact } = settings;
  return {
    storeName: settings.storeName,
    shortDescription: settings.shortDescription,
    logoUrl: settings.logoUrl,
    brandColour: settings.brandColour,
    contact: { email: contact.email, phone: contact.phone, address: contact.address },
    businessHours: settings.businessHours,
    supportInfo: settings.supportInfo,
    socialLinks: settings.socialLinks.map(({ label, url }) => ({ label, url })),
    deliveryCharge: settings.deliveryCharge,
    freeDeliveryThreshold: settings.freeDeliveryThreshold,
    deliveryAreas: [...settings.deliveryAreas],
    deliveryNote: settings.deliveryNote,
    acceptsCashOnDelivery: settings.acceptsCashOnDelivery,
    acceptsCardPayment: settings.acceptsCardPayment,
    isAcceptingOrders: settings.isAcceptingOrders,
    pausedMessage: settings.pausedMessage,
    minimumOrderAmount: settings.minimumOrderAmount,
    currency: settings.currency,
  };
}

export function toAdminSettings(settings: SettingsDocument) {
  return {
    ...toPublicSettings(settings),
    defaultLowStockThreshold: settings.defaultLowStockThreshold,
    notificationEmail: settings.notificationEmail,
  };
}

export async function getStoreName(): Promise<string> {
  return (await getSettings()).storeName;
}
