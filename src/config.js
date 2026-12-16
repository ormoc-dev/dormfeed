/**
 * Supabase keys live on the API server, not in this file.
 * Local XAMPP uses the API in this project. Every other host uses production.
 */
const localHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
export const API_BASE = localHost
  ? `${location.origin}/oad_feedback/api-dormfeed`
  : 'https://api2.ejeepdev.site';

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
