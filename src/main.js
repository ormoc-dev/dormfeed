import { App } from './App.js?v=27';
import router from './router/index.js?v=28';
import { auth } from './services/auth.js?v=27';

const root = document.getElementById('app');

async function boot() {
  if (!root) return;

  root.appendChild(App());
  await auth.init();
  router.init('#router-view');
  auth.promptGoogleOneTap().catch((err) => console.error(err));
}

boot().catch((err) => {
  console.error(err);
  if (root) {
    root.innerHTML = `<div class="panel warn-panel" style="margin:2rem"><h1>App failed to start</h1><p>${err.message}</p></div>`;
  }
});
