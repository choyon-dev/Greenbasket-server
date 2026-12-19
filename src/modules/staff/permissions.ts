export const STAFF_TYPES = ['owner', 'store_manager', 'content_manager', 'order_staff'] as const;
export type StaffType = (typeof STAFF_TYPES)[number];

export const PERMISSIONS = [
  'dashboard.view',
  'orders.view',
  'orders.advance',
  'orders.cancel',
  'orders.collectCash',
  'orders.note',
  'orders.export',
  'payments.view',
  'payments.refund',
  'catalogue.view',
  'catalogue.edit',
  'stock.edit',
  'content.edit',
  'reviews.moderate',
  'coupons.edit',
  'customers.view',
  'customers.edit',
  'settings.edit',
  'integrations.edit',
  'staff.manage',
  'activity.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

interface StaffTypeDescription {
  label: string;
  description: string;
  permissions: readonly Permission[];
}

/**
 * What each type of staff may do. This is the only place that connects types with permissions:
 * everything else asks for a permission.
 */
export const STAFF_TYPE_DESCRIPTIONS: Record<StaffType, StaffTypeDescription> = {
  owner: {
    label: 'Owner',
    description: 'Can do everything, including refunds, store settings, service keys and staff.',
    permissions: PERMISSIONS,
  },
  store_manager: {
    label: 'Store manager',
    description: 'Runs the daily business: orders, products, stock and sales figures.',
    permissions: [
      'dashboard.view',
      'orders.view',
      'orders.advance',
      'orders.cancel',
      'orders.collectCash',
      'orders.note',
      'orders.export',
      'payments.view',
      'catalogue.view',
      'catalogue.edit',
      'stock.edit',
      'content.edit',
      'reviews.moderate',
      'coupons.edit',
      'customers.view',
    ],
  },
  content_manager: {
    label: 'Content manager',
    description: 'Looks after products, prices, images, categories and the pages of the shop.',
    permissions: ['catalogue.view', 'catalogue.edit', 'content.edit', 'reviews.moderate'],
  },
  order_staff: {
    label: 'Order staff',
    description: 'Prepares orders and hands them to delivery.',
    permissions: ['orders.view', 'orders.advance', 'orders.note', 'catalogue.view'],
  },
};

interface Person {
  role: string;
  staffType?: StaffType | null;
}

/** Customers, and administrators without a type, have no permissions. */
export function getPermissions({ role, staffType }: Person): readonly Permission[] {
  if (role !== 'admin' || !staffType) return [];
  return STAFF_TYPE_DESCRIPTIONS[staffType].permissions;
}

export function hasPermission(person: Person, permission: Permission): boolean {
  return getPermissions(person).includes(permission);
}
