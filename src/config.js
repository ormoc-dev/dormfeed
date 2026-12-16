/**
 * Backend address comes from dormfeed/.env (API_BASE).
 * Supabase keys stay on the API server.
 */
export let API_BASE = '';

export async function loadEnv() {
  const response = await fetch(new URL('../.env', import.meta.url));
  if (!response.ok) {
    throw new Error('Missing .env. Set API_BASE to the backend address.');
  }

  const values = {};
  for (const line of (await response.text()).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const splitAt = trimmed.indexOf('=');
    if (splitAt === -1) continue;
    const key = trimmed.slice(0, splitAt).trim();
    let value = trimmed.slice(splitAt + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }

  const base = (values.API_BASE || '').replace(/\/+$/, '');
  if (!base) {
    throw new Error('API_BASE is missing from .env.');
  }
  API_BASE = base;
}

/**
 * Web client ID from Google Cloud (same one used in Supabase → Auth → Google).
 * Leave empty to keep only the Continue with Google button.
 * Authorized JavaScript origin: http://localhost
 */
export const GOOGLE_CLIENT_ID = '';

export async function loadSite() {
  try {
    const response = await fetch(`${API_BASE}/site`, { headers: { Accept: 'application/json' } });
    if (!response.ok) return;
    applySite(await response.json());
  } catch {
    // Keep the built-in hero and photos when the API is unavailable.
  }
}

export function applySite(content) {
  if (!content || typeof content !== 'object') return;
  for (const key of [
    'location',
    'name',
    'shortName',
    'description',
    'address',
    'phone',
    'phoneTel',
    'galleryTitle',
    'galleryDescription',
    'eventsTitle',
    'historyTitle',
  ]) {
    if (typeof content[key] === 'string' && content[key].trim() !== '') {
      SITE[key] = content[key];
    }
  }
  for (const key of ['eventsDescription', 'historyDescription']) {
    if (typeof content[key] === 'string') SITE[key] = content[key];
  }
  if (Number.isFinite(Number(content.latitude))) SITE.latitude = Number(content.latitude);
  if (Number.isFinite(Number(content.longitude))) SITE.longitude = Number(content.longitude);
  if (Array.isArray(content.photos)) {
    SITE.photos = content.photos
      .filter((photo) => photo && typeof photo.src === 'string' && photo.src)
      .map((photo) => ({
        src: photo.src,
        alt: typeof photo.alt === 'string' ? photo.alt : '',
      }));
  }
  if (Array.isArray(content.eventPhotos)) {
    SITE.eventPhotos = content.eventPhotos
      .filter((photo) => photo && typeof photo.src === 'string' && photo.src)
      .map((photo) => ({
        src: photo.src,
        alt: typeof photo.alt === 'string' ? photo.alt : '',
      }));
  }
  if (Array.isArray(content.history)) {
    SITE.history = content.history
      .filter((entry) => entry && typeof entry.title === 'string' && entry.title.trim())
      .map((entry) => ({
        year: typeof entry.year === 'string' ? entry.year : '',
        title: entry.title,
        body: typeof entry.body === 'string' ? entry.body : '',
        src: typeof entry.src === 'string' ? entry.src : '',
      }));
  }
}

export const SITE = {
  name: "Ormoc Athlete's Dormitory",
  shortName: "Athlete's Dorm",
  location: 'Ormoc City, Leyte',
  address: '2J56+4MF, Carlos Tan St, Brgy. East, Ormoc City, 6541 Leyte',
  latitude: 11.007813,
  longitude: 124.611688,
  phone: '0924 402 4500',
  phoneTel: '+639244024500',
  description:
    'We value your feedback. Your feedback helps us improve, grow, and serve you better every time. It only takes a minute!',
  galleryTitle: 'Photos',
  galleryDescription: 'Rooms, lobby, bathroom, and the court beside the dormitory.',
  eventsTitle: 'Events',
  eventsDescription: 'Photos from dormitory events.',
  historyTitle: 'Sports history',
  historyDescription: 'Moments from the athletes who have stayed here.',
  eventPhotos: [],
  history: [],
  placeUrl:
    'https://www.google.com/searchviewer/10?output=search&svid=CCYSGioYOhYweDA6MHhmMmU4MjgxNjA5YjExMGZkGAo&hl=en&gl=PH',
  photos: [
    { src: './public/images/03.jpg', alt: 'Ormoc Athlete’s Dormitory building beside the sports court' },
    { src: './public/images/01.jpg', alt: 'Dormitory exterior, lawn, and seating area' },
    { src: './public/images/05.jpg', alt: 'Front desk in the dormitory lobby' },
    { src: './public/images/04.jpg', alt: 'Bunk beds inside a dorm room' },
    { src: './public/images/02.jpg', alt: 'Private bathroom with shower, sink, and toilet' },
    { src: './public/images/06.jpg', alt: 'Lobby trophy wall, Home of the Champions' },
  ],
};
