import { Types } from 'mongoose';
import { conflict, notFound } from '../../shared/errors/app-error.js';
import type { SavedAddress, UserDocument } from './user.model.js';
import { MAX_SAVED_ADDRESSES, type SavedAddressInput } from './saved-address.schema.js';

export function toSavedAddress({ _id, label, name, phone, addressLine, area, city }: SavedAddress) {
  return { id: _id.toString(), label, name, phone, addressLine, area, city };
}

function findAddress(user: UserDocument, id: string): SavedAddress {
  const address = user.savedAddresses.find(({ _id }) => _id.toString() === id);
  if (!address) throw notFound('This address does not exist.');
  return address;
}

export async function addAddress(user: UserDocument, input: SavedAddressInput) {
  if (user.savedAddresses.length >= MAX_SAVED_ADDRESSES) {
    throw conflict(
      `You can save up to ${MAX_SAVED_ADDRESSES} addresses. Remove one first.`,
      'ADDRESS_BOOK_FULL',
    );
  }
  user.savedAddresses.push({ _id: new Types.ObjectId(), ...input });
  await user.save();
  return user.savedAddresses.map(toSavedAddress);
}

export async function changeAddress(user: UserDocument, id: string, input: SavedAddressInput) {
  Object.assign(findAddress(user, id), input);
  await user.save();
  return user.savedAddresses.map(toSavedAddress);
}

export async function removeAddress(user: UserDocument, id: string) {
  findAddress(user, id);
  user.savedAddresses = user.savedAddresses.filter(({ _id }) => _id.toString() !== id);
  await user.save();
  return user.savedAddresses.map(toSavedAddress);
}

/** The address of the profile is the one that each order starts with. */
export async function makeDefault(user: UserDocument, id: string) {
  const { phone, addressLine, area, city } = findAddress(user, id);
  user.phone = phone;
  user.address = { addressLine, area, city };
  await user.save();
  return user;
}
