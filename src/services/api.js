import { API_BASE } from '../config.js?v=29';

const STORAGE_KEY = 'oad_api_session';

export function readSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function refreshSession() {
  const session = readSession();
  if (!session?.refresh_token) return null;

  const response = await fetch(apiUrl('/auth/refresh'), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  const data = await parseResponse(response);
  if (!response.ok || !data?.access_token) {
    clearSession();
    throw new Error(data?.error || 'Session expired. Sign in again.');
  }

  const next = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || session.refresh_token,
    expires_at: Date.now() + Number(data.expires_in || 3600) * 1000,
  };
  saveSession(next);
  return next;
}

export async function api(path, options = {}) {
  let session = readSession();
  if (session?.expires_at && session.expires_at < Date.now() + 30000) {
    session = await refreshSession().catch(() => null);
  }

  if (options.auth && !session?.access_token) {
    throw new Error('Sign in with Google first.');
  }

  const send = (token) => {
    const headers = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(apiUrl(path), {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  };

  let response = await send(session?.access_token);
  if (response.status === 401 && session?.refresh_token && !options.retried) {
    const next = await refreshSession().catch(() => null);
    if (next?.access_token) {
      return api(path, { ...options, retried: true });
    }
    if (!options.auth) {
      response = await send(null);
    }
  }

  const data = await parseResponse(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Request failed.');
  }
  return data;
}
