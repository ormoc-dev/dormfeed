/**
 * Public Supabase keys only (safe for the browser).
 * Secret key stays in .env — never import it here.
 *
 * Enable Google provider:
 * Authentication → Providers → Google
 * and add your site URL under Authentication → URL Configuration.
 */
export const SUPABASE_URL = 'https://rgdxjdipjbvwkaoqgpax.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_zU3LaZhWgjx9tslx7oQbog_8dJiG8qc';

/**
 * Web client ID from Google Cloud (same one used in Supabase → Auth → Google).
 * Leave empty to keep only the Continue with Google button.
 * Authorized JavaScript origin: http://localhost
 */
export const GOOGLE_CLIENT_ID = '';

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
