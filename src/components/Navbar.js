import { SITE } from '../config.js?v=36';
import { googleIconHtml } from './GoogleIcon.js';
import { auth } from '../services/auth.js?v=36';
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
          <button type="button" class="navbar__profile" id="btn-profile" aria-haspopup="menu" aria-expanded="false" aria-label="${escapeHtml(name)}">
            ${
              profile?.avatar_url
                ? `<img class="avatar" src="${escapeHtml(profile.avatar_url)}" alt="" />`
                : `<span class="avatar avatar--fallback">${escapeHtml(initials(name))}</span>`
            }
          </button>
          <span class="navbar__user-name">${escapeHtml(name)}</span>
          <div class="navbar__menu" role="menu" hidden>
            <button type="button" role="menuitem" id="btn-signout">Sign out</button>
          </div>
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
        ${
          adminLink
            ? `<nav aria-label="Main"><ul class="navbar__links">${adminLink}</ul></nav>`
            : ''
        }
        <div class="navbar__actions">${authBlock}</div>
      </div>
    `;

    const signIn = header.querySelector('#btn-signin');
    const profileBtn = header.querySelector('#btn-profile');
    const menu = header.querySelector('.navbar__menu');
    const signOut = header.querySelector('#btn-signout');

    const closeMenu = () => {
      if (!menu || !profileBtn) return;
      menu.hidden = true;
      profileBtn.setAttribute('aria-expanded', 'false');
    };
    header._closeAccount = closeMenu;

    if (signIn) {
      signIn.addEventListener('click', async () => {
        try {
          await auth.signInWithGoogle();
        } catch (err) {
          alert(err.message || 'Google sign-in failed.');
        }
      });
    }

    profileBtn?.addEventListener('click', () => {
      const open = menu.hidden;
      menu.hidden = !open;
      profileBtn.setAttribute('aria-expanded', String(open));
    });

    if (signOut) {
      signOut.addEventListener('click', async () => {
        closeMenu();
        try {
          await auth.signOut();
        } catch (err) {
          alert(err.message || 'Sign out failed.');
        }
      });
    }
  };

  if (!header.dataset.menuBound) {
    header.dataset.menuBound = '1';
    document.addEventListener('click', (event) => {
      if (event.target.closest('#btn-profile, .navbar__menu')) return;
      header._closeAccount?.();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') header._closeAccount?.();
    });
  }

  const unsubscribe = auth.subscribe(render);
  header._cleanup = unsubscribe;

  return header;
}
