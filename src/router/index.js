import { FeedbackView } from '../views/FeedbackView.js?v=28';
import { AdminView } from '../views/AdminView.js?v=27';

const routes = [
  { path: '/', name: 'feedback', component: FeedbackView },
  { path: '/admin', name: 'admin', component: AdminView },
];

let outlet = null;
let currentCleanup = null;

function getCurrentPath() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const path = raw.split('?')[0].split('#')[0];
  return path || '/';
}

function updateActiveLinks(currentPath) {
  document.querySelectorAll('[data-route]').forEach((link) => {
    const isActive = link.getAttribute('data-route') === currentPath;
    link.classList.toggle('active', isActive);
  });
}

function renderRoute() {
  if (!outlet) return;

  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  const currentPath = getCurrentPath();
  const match = routes.find((route) => route.path === currentPath) || routes[0];
  const view = match.component();

  outlet.innerHTML = '';

  if (view instanceof HTMLElement) {
    outlet.appendChild(view);
  } else if (view?.element instanceof HTMLElement) {
    outlet.appendChild(view.element);
    currentCleanup = view.cleanup || null;
  }

  updateActiveLinks(match.path);
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

const router = {
  routes,
  push(path) {
    window.location.hash = path.startsWith('/') ? path : `/${path}`;
  },
  init(selector) {
    outlet = document.querySelector(selector);
    window.addEventListener('hashchange', renderRoute);
    renderRoute();
  },
};

export default router;
