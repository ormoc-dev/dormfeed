import { GOOGLE_CLIENT_ID } from '../config.js';
import { supabase, supabaseConfigured } from './supabase.js';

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

async function loadProfile(userId) {
  if (!supabase || !userId) {
    currentProfile = null;
    return null;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url, role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('Failed to load profile:', error.message);
    currentProfile = null;
    return null;
  }

  currentProfile = data;
  return data;
}

async function syncSession(session) {
  currentUser = session?.user ?? null;
  if (currentUser) {
    await loadProfile(currentUser.id);
  } else {
    currentProfile = null;
  }
  ready = true;
  notify();
}

export const auth = {
  async init() {
    if (!supabaseConfigured || !supabase) {
      ready = true;
      notify();
      return { user: null, profile: null };
    }

    const { data } = await supabase.auth.getSession();
    await syncSession(data.session);

    // Clear OAuth ?code= from the URL so the hash router stays clean
    if (window.location.search.includes('code=')) {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    }

    supabase.auth.onAuthStateChange(async (_event, session) => {
      await syncSession(session);
    });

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
    if (!supabase) {
      throw new Error('Supabase is not configured yet.');
    }

    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error) throw error;
  },

  /**
   * Shows the Gmail already signed in on Chrome.
   * First visit: one tap. Later visits: can sign in on its own.
   */
  async promptGoogleOneTap() {
    if (skipOneTap || !supabase || !GOOGLE_CLIENT_ID || this.isLoggedIn()) return;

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
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: response.credential,
          nonce,
        });
        if (error) console.error('Google One Tap failed:', error.message);
      },
    });

    window.google.accounts.id.prompt();
  },

  async signOut() {
    skipOneTap = true;
    window.google?.accounts?.id?.disableAutoSelect?.();
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  subscribe(listener) {
    listeners.add(listener);
    listener({ user: currentUser, profile: currentProfile, ready });
    return () => listeners.delete(listener);
  },
};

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
