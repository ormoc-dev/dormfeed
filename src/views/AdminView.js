import { auth } from '../services/auth.js';
import { ratingsService } from '../services/ratings.js?v=26';
import { supabaseConfigured } from '../services/supabase.js';
import { starsHtml } from '../components/StarRating.js';
import { googleIconHtml } from '../components/GoogleIcon.js';
import {
  avgLabel,
  displayName,
  escapeHtml,
  formatDate,
} from '../utils/helpers.js';

export function AdminView() {
  const section = document.createElement('section');
  section.className = 'page admin-page';

  let unsubAuth = null;
  let destroyed = false;

  async function load() {
    if (!supabaseConfigured) {
      section.innerHTML = `<div class="panel warn-panel"><h1>Configure Supabase first</h1></div>`;
      return;
    }

    if (!auth.isReady()) {
      section.innerHTML = `<div class="loading">Checking access…</div>`;
      return;
    }

    if (!auth.isLoggedIn()) {
      section.innerHTML = `
        <div class="panel warn-panel">
          <h1>Admin login required</h1>
          <p>Sign in with Google, then make sure your profile role is <code>admin</code>.</p>
          <button type="button" class="btn btn--google" id="admin-signin">
            ${googleIconHtml()}
            Continue with Google
          </button>
        </div>
      `;
      section.querySelector('#admin-signin')?.addEventListener('click', () =>
        auth.signInWithGoogle().catch((err) => alert(err.message))
      );
      return;
    }

    if (!auth.isAdmin()) {
      section.innerHTML = `
        <div class="panel warn-panel">
          <h1>Not an admin</h1>
          <p>You are signed in as <strong>${escapeHtml(
            auth.getProfile()?.email || auth.getUser()?.email || 'user'
          )}</strong>.</p>
          <p>In Supabase SQL Editor run:</p>
          <pre>update public.profiles set role = 'admin' where email = '${escapeHtml(
            auth.getProfile()?.email || 'you@gmail.com'
          )}';</pre>
          <p>Then refresh this page.</p>
        </div>
      `;
      return;
    }

    section.innerHTML = `<div class="loading">Loading admin dashboard…</div>`;

    try {
      const [stats, reviews, profiles] = await Promise.all([
        ratingsService.getStats(),
        ratingsService.listAllForAdmin(),
        ratingsService.listProfilesForAdmin(),
      ]);
      if (destroyed) return;
      renderDashboard(stats, reviews, profiles);
    } catch (err) {
      if (destroyed) return;
      section.innerHTML = `
        <div class="panel warn-panel">
          <h1>Dashboard error</h1>
          <p>${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  function renderDashboard(stats, reviews, profiles) {
    const hiddenCount = reviews.filter((r) => !r.is_visible).length;
    const adminCount = profiles.filter((p) => p.role === 'admin').length;

    section.innerHTML = `
      <div class="admin-header">
        <div>
          <p class="eyebrow">Admin</p>
          <h1>Dashboard</h1>
        </div>
        <a class="btn btn--ghost" href="#/">← Back to feedback</a>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <span>Average</span>
          <strong>${avgLabel(stats.avg_overall)}</strong>
        </div>
        <div class="stat-card">
          <span>Visible reviews</span>
          <strong>${Number(stats.total_reviews) || 0}</strong>
        </div>
        <div class="stat-card">
          <span>Hidden</span>
          <strong>${hiddenCount}</strong>
        </div>
        <div class="stat-card">
          <span>Users / Admins</span>
          <strong>${profiles.length} / ${adminCount}</strong>
        </div>
      </div>

      <div class="panel">
        <h2>All ratings</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Resident</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                reviews.length
                  ? reviews
                      .map((rating) => {
                        const name = displayName(rating.profiles);
                        const email = rating.profiles?.email || '';
                        return `
                          <tr data-id="${escapeHtml(rating.id)}">
                            <td>
                              <div class="cell-user">
                                <strong>${escapeHtml(name)}</strong>
                                <span class="muted">${escapeHtml(email)}</span>
                              </div>
                            </td>
                            <td>${starsHtml(rating.overall, { size: 'sm' })}</td>
                            <td class="cell-comment">${escapeHtml(rating.comment || '—')}</td>
                            <td>
                              <span class="badge ${rating.is_visible ? 'badge--ok' : 'badge--warn'}">
                                ${rating.is_visible ? 'Visible' : 'Hidden'}
                              </span>
                            </td>
                            <td>${escapeHtml(formatDate(rating.created_at))}</td>
                            <td class="cell-actions">
                              <button type="button" class="btn btn--small" data-action="toggle">
                                ${rating.is_visible ? 'Hide' : 'Show'}
                              </button>
                              <button type="button" class="btn btn--small btn--danger" data-action="delete">
                                Delete
                              </button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
                  : `<tr><td colspan="6" class="muted">No ratings yet.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <h2>Users</h2>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              ${profiles
                .map(
                  (p) => `
                <tr>
                  <td>${escapeHtml(p.full_name || '—')}</td>
                  <td>${escapeHtml(p.email || '—')}</td>
                  <td><span class="badge ${p.role === 'admin' ? 'badge--admin' : ''}">${escapeHtml(
                    p.role
                  )}</span></td>
                  <td>${escapeHtml(formatDate(p.created_at))}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    section.querySelectorAll('tr[data-id]').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('[data-action="toggle"]')?.addEventListener('click', async () => {
        const currentlyVisible = row.querySelector('.badge--ok');
        try {
          await ratingsService.setVisibility(id, !currentlyVisible);
          await load();
        } catch (err) {
          alert(err.message);
        }
      });

      row.querySelector('[data-action="delete"]')?.addEventListener('click', async () => {
        if (!confirm('Delete this rating permanently?')) return;
        try {
          await ratingsService.remove(id);
          await load();
        } catch (err) {
          alert(err.message);
        }
      });
    });
  }

  unsubAuth = auth.subscribe(({ ready }) => {
    if (ready) load();
  });

  return {
    element: section,
    cleanup() {
      destroyed = true;
      if (typeof unsubAuth === 'function') unsubAuth();
    },
  };
}
