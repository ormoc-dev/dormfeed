import { GOOGLE_CLIENT_ID, API_BASE } from '../config.js?v=29';
import { api, clearSession, readSession, refreshSession, saveSession } from './api.js?v=29';

const listeners = new Set();
let currentUser = null;
let currentProfile = null;
let ready = false;
let skipOneTap = false;

function notify() {
  listeners.forEach((listener) =>
    listener({ user: currentUser, profile: currentProfile, ready })
  );
}

function restoreHash(next) {
  const route = typeof next === 'string' && next.startsWith('#') ? next : '#/';
  window.history.replaceState({}, document.title, window.location.pathname + window.location.search + route);
}

function captureAuthHash() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (!params.has('access_token') && !params.has('error')) return null;

  const next = params.get('next') || '#/';
  const error = params.get('error');
  if (params.get('access_token')) {
    saveSession({
      access_token: params.get('access_token'),
      refresh_token: params.get('refresh_token') || '',
      expires_at: Date.now() + Number(params.get('expires_in') || 3600) * 1000,
    });
  }
  restoreHash(next);
  return error;
}

async function loadAccount() {
  const me = await api('/me', { auth: true });
  currentUser = me?.user ?? null;
  currentProfile = me?.profile ?? null;
}

export const auth = {
  async init() {
    const hashError = captureAuthHash();

    let session = readSession();
    if (session?.expires_at && session.expires_at < Date.now() + 30000) {
      session = await refreshSession().catch(() => null);
    }

    if (session?.access_token) {
      try {
        await loadAccount();
      } catch (err) {
        console.error(err);
        clearSession();
        currentUser = null;
        currentProfile = null;
      }
    }

    ready = true;
    notify();

    if (hashError) {
      window.alert(hashError);
    }

    return { user: currentUser, profile: currentProfile };
  },

  getUser() {
    return currentUser;
  },

  getProfile() {
    return currentProfile;
  },

  isReady() {
    return ready;
  },

  isAdmin() {
    return currentProfile?.role === 'admin';
  },

  isLoggedIn() {
    return Boolean(currentUser);
  },

  /**
   * Google OAuth — browsers cannot silently use Gmail.
   * User must click once; session is remembered afterward.
   */
  async signInWithGoogle() {
    const returnTo = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    const next = window.location.hash.startsWith('#/') ? window.location.hash : '#/';
    window.location.assign(
      `${API_BASE}/auth/google?return_to=${encodeURIComponent(returnTo)}&next=${encodeURIComponent(next)}`
    );
  },

  /**
   * Shows the Gmail already signed in on Chrome.
   * First visit: one tap. Later visits: can sign in on its own.
   */
  async promptGoogleOneTap() {
    if (skipOneTap || !GOOGLE_CLIENT_ID || this.isLoggedIn()) return;

    const [nonce, hashedNonce] = await createGoogleNonce();
    await loadGoogleIdentityScript();
    if (!window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashedNonce,
      auto_select: true,
      cancel_on_tap_outside: true,
      context: 'signin',
      itp_support: true,
      use_fedcm_for_prompt: true,
      callback: async (response) => {
        if (!response?.credential) return;
        try {
          const token = await api('/auth/google-id-token', {
            method: 'POST',
            body: { credential: response.credential, nonce },
          });
          saveSession({
            access_token: token.access_token,
            refresh_token: token.refresh_token || '',
            expires_at: Date.now() + Number(token.expires_in || 3600) * 1000,
          });
          await loadAccount();
          ready = true;
          notify();
        } catch (err) {
          console.error('Google One Tap failed:', err.message);
        }
      },
    });

    window.google.accounts.id.prompt();
  },

  async signOut() {
    skipOneTap = true;
    window.google?.accounts?.id?.disableAutoSelect?.();
    try {
      await api('/auth/logout', { method: 'POST', auth: true });
    } catch {
      // Local session is cleared either way.
    }
    clearSession();
    currentUser = null;
    currentProfile = null;
    ready = true;
    notify();
  },

  subscribe(listener) {
    listeners.add(listener);
    listener({ user: currentUser, profile: currentProfile, ready });
    return () => listeners.delete(listener);
  },
};

window.addEventListener('storage', async (event) => {
  if (event.key !== 'oad_api_session') return;
  const session = readSession();
  if (!session?.access_token) {
    currentUser = null;
    currentProfile = null;
    ready = true;
    notify();
    return;
  }
  try {
    await loadAccount();
  } catch (err) {
    console.error(err);
    currentUser = null;
    currentProfile = null;
  }
  ready = true;
  notify();
});

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-google-identity]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google script failed')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.dataset.googleIdentity = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google script failed'));
    document.head.appendChild(script);
  });
}

async function createGoogleNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  const hashedNonce = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [nonce, hashedNonce];
}
