import { SITE } from '../config.js';
import { googleIconHtml } from './GoogleIcon.js';
import { auth } from '../services/auth.js';
import { escapeHtml, displayName, initials } from '../utils/helpers.js';

export function Navbar() {
  const header = document.createElement('header');
  header.className = 'navbar';

  const render = ({ user, profile }) => {
    const name = displayName(profile, user?.email);
    const adminLink = auth.isAdmin()
      ? `<li><a href="#/admin" data-route="/admin">Admin</a></li>`
      : '';

    const authBlock = user
      ? `
        <div class="navbar__user">
          ${
            profile?.avatar_url
              ? `<img class="avatar" src="${escapeHtml(profile.avatar_url)}" alt="" />`
              : `<span class="avatar avatar--fallback">${escapeHtml(initials(name))}</span>`
          }
          <span class="navbar__user-name">${escapeHtml(name)}</span>
          <button type="button" class="btn btn--ghost" id="btn-signout">Sign out</button>
        </div>
      `
      : `
        <button type="button" class="btn btn--google" id="btn-signin">
          ${googleIconHtml()}
          <span class="btn__label">Continue with Google</span>
          <span class="btn__label btn__label--short">Sign in</span>
        </button>
      `;

    header.innerHTML = `
      <div class="navbar__inner">
        <a href="#/" class="navbar__brand">
          <img class="navbar__logo" src="./public/images/logo.png" alt="" />
          <span class="navbar__text">
            <span class="navbar__mark">${escapeHtml(SITE.shortName)}</span>
            <span class="navbar__sub">${escapeHtml(SITE.location)}</span>
          </span>
        </a>
        <nav aria-label="Main">
          <ul class="navbar__links">
            <li><a href="#/" data-route="/">Feedback</a></li>
            ${adminLink}
          </ul>
        </nav>
        <div class="navbar__actions">${authBlock}</div>
      </div>
    `;

    const signIn = header.querySelector('#btn-signin');
    const signOut = header.querySelector('#btn-signout');

    if (signIn) {
      signIn.addEventListener('click', async () => {
        try {
          await auth.signInWithGoogle();
        } catch (err) {
          alert(err.message || 'Google sign-in failed.');
        }
      });
    }

    if (signOut) {
      signOut.addEventListener('click', async () => {
        try {
          await auth.signOut();
        } catch (err) {
          alert(err.message || 'Sign out failed.');
        }
      });
    }
  };

  const unsubscribe = auth.subscribe(render);
  header._cleanup = unsubscribe;

  return header;
}
