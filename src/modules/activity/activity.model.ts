import { model, Schema, type HydratedDocument, type Types } from 'mongoose';

/** Everything that is recorded, with the text that the owner reads. */
export const ACTIVITY_TITLES = {
  'product.created': 'Created product',
  'product.updated': 'Changed product',
  'product.archived': 'Archived product',
  'category.created': 'Created category',
  'category.updated': 'Changed category',
  'category.deleted': 'Deleted category',
  'category.arranged': 'Changed the order of',
  'home.updated': 'Changed home page',
  'page.created': 'Created page',
  'page.updated': 'Changed page',
  'page.deleted': 'Deleted page',
  'page.arranged': 'Changed the order of',
  'post.created': 'Created blog post',
  'post.updated': 'Changed blog post',
  'post.deleted': 'Deleted blog post',
  'review.approved': 'Approved review',
  'review.rejected': 'Rejected review',
  'coupon.created': 'Created coupon',
  'coupon.updated': 'Changed coupon',
  'coupon.deleted': 'Deleted coupon',
  'settings.updated': 'Changed store settings',
  'assistant.updated': 'Changed the shopping assistant',
  'customer.activated': 'Activated customer',
  'customer.deactivated': 'Deactivated customer',
  'orders.exported': 'Exported orders',
  'newsletter.exported': 'Exported newsletter addresses',
  'subscriber.removed': 'Removed from the newsletter',
  'payment.refunded': 'Refunded payment',
  'integration.saved': 'Changed keys',
  'integration.removed': 'Removed keys',
  'staff.invited': 'Invited',
  'staff.invitationRenewed': 'Renewed invitation',
  'staff.invitationWithdrawn': 'Withdrew invitation',
  'staff.joined': 'Joined the staff',
  'staff.typeChanged': 'Changed access',
  'staff.activated': 'Activated',
  'staff.deactivated': 'Deactivated',
} as const;

export type ActivityAction = keyof typeof ACTIVITY_TITLES;
const ACTIONS = Object.keys(ACTIVITY_TITLES) as ActivityAction[];

/** One changed field in readable text. Long or technical values are left out. */
export interface ActivityChange {
  label: string;
  from: string | null;
  to: string | null;
}

export interface Activity {
  actorId: Types.ObjectId;
  action: ActivityAction;
  /** Name of the changed thing at that time, for example of the product. */
  target: string;
  changes: ActivityChange[];
  createdAt: Date;
}

export type ActivityDocument = HydratedDocument<Activity>;

const activitySchema = new Schema<Activity>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: ACTIONS, required: true },
    target: { type: String, required: true },
    changes: {
      type: [
        {
          _id: false,
          label: { type: String, required: true },
          from: { type: String, default: null },
          to: { type: String, default: null },
        },
      ],
      default: [],
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ actorId: 1, createdAt: -1 });

export const ActivityModel = model<Activity>('Activity', activitySchema, 'activityLog');
