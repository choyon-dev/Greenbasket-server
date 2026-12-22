import type { RequestHandler } from 'express';
import { getSettings } from './settings.service.js';

/** The colour of the browser bar and the start screen. The same green as index.html. */
const THEME_COLOUR = '#17633a';
const BACKGROUND_COLOUR = '#ffffff';
/** Names longer than this are cut on the home screen of a phone. */
const SHORT_NAME_LENGTH = 12;

/** The default icons are files of the client, at the same address as the shop. */
const DEFAULT_ICONS = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
  { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

/** Lets visitors install the shop as an app, with the name and description of the settings. */
export const sendWebManifest: RequestHandler = async (_req, res) => {
  const settings = await getSettings();
  const { storeName, shortDescription } = settings;
  res
    .type('application/manifest+json')
    .set('Cache-Control', 'public, max-age=3600')
    .json({
      id: '/',
      name: storeName,
      short_name:
        storeName.length > SHORT_NAME_LENGTH ? storeName.slice(0, SHORT_NAME_LENGTH) : storeName,
      description: shortDescription ?? `Groceries from ${storeName}, delivered to your door.`,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: THEME_COLOUR,
      background_color: BACKGROUND_COLOUR,
      icons: DEFAULT_ICONS,
      categories: ['food', 'shopping'],
    });
};
