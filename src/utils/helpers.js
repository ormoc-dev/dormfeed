export function qs(selector, scope = document) {
  return scope.querySelector(selector);
}

export function qsa(selector, scope = document) {
  return Array.from(scope.querySelectorAll(selector));
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

export function displayName(profile, fallbackEmail) {
  if (profile?.full_name) return profile.full_name;
  const email = profile?.email || fallbackEmail;
  if (!email) return 'Resident';
  return email.split('@')[0];
}

export function avgLabel(value) {
  const n = Number(value || 0);
  if (!n) return '—';
  return n.toFixed(1);
}

export function initials(name) {
  const parts = String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'U';
}
