import type { AssistantStore } from './assistant-model.js';

/** A small shop for connection checks and tests, where the real settings do not matter. */
export const SAMPLE_STORE: AssistantStore = {
  name: 'Test',
  about: null,
  today: '2026-01-01',
  openingHours: null,
  contact: { phone: null, email: null, address: null },
  help: null,
  delivery: { charge: '৳60', freeFrom: null, areas: 'everywhere', note: null },
  payment: { cashOnDelivery: true, card: false },
  ordering: { isOpen: true, pausedMessage: null, smallestOrder: null },
  categories: [],
  pages: [],
  ownerNotes: null,
  faqs: [],
  style: { assistantName: 'Shopping assistant', tone: 'brief', language: 'auto' },
};
