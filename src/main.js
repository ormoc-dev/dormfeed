import { App } from './App.js?v=34';
import { loadEnv, loadSite } from './config.js?v=34';
import router from './router/index.js?v=34';
import { auth } from './services/auth.js?v=34';

const root = document.getElementById('app');

async function boot() {
  if (!root) return;

  await loadEnv();
  await loadSite();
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
