import type { QueryFilter } from 'mongoose';
import { notFound } from '../../shared/errors/app-error.js';
import { getSkip, type Page } from '../../shared/http/pagination.js';
import { createSearchFilter } from '../../shared/text/search.js';
import { UserModel, type User, type UserDocument, type UserStatus } from '../users/user.model.js';
import { toProfile } from '../users/user.service.js';
import type { CustomerQuery } from './customer.schema.js';

/** Every query here is limited to customers, so administrators can be neither seen nor changed. */
const CUSTOMERS_ONLY = { role: 'customer' } as const;

export async function listCustomers({
  search,
  status,
  ...request
}: CustomerQuery): Promise<Page<UserDocument>> {
  const filter: QueryFilter<User> = {
    ...CUSTOMERS_ONLY,
    ...createSearchFilter<User>(search, ['name', 'email', 'phone']),
    ...(status && { status }),
  };
  const [items, totalItems] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(getSkip(request))
      .limit(request.limit),
    UserModel.countDocuments(filter),
  ]);
  return { items, totalItems };
}

export async function getCustomer(id: string): Promise<UserDocument> {
  const customer = await UserModel.findOne({ ...CUSTOMERS_ONLY, _id: id });
  if (!customer) throw notFound('This customer does not exist.');
  return customer;
}

/** An inactive customer loses access with the next request. Existing orders continue. */
export async function setCustomerStatus(id: string, status: UserStatus): Promise<UserDocument> {
  const customer = await getCustomer(id);
  customer.status = status;
  return customer.save();
}

export function toCustomer(customer: UserDocument) {
  return { ...toProfile(customer), status: customer.status };
}
