import { SITE } from '../config.js';
import { auth } from '../services/auth.js';
import { ratingsService } from '../services/ratings.js';
import { supabaseConfigured } from '../services/supabase.js';
import { RatingForm } from '../components/RatingForm.js';
import { googleIconHtml } from '../components/GoogleIcon.js';
import { starsHtml } from '../components/StarRating.js';
import {
  avgLabel,
  displayName,
  escapeHtml,
  formatDate,
  initials,
} from '../utils/helpers.js';

function statsFromReviews(list) {
  const rows = Array.isArray(list) ? list : [];
  const scored = rows.filter((row) => Number(row.overall) >= 1);
  const avgOf = (key) => {
    const values = rows.map((row) => Number(row[key])).filter((value) => value >= 1 && value <= 5);
    if (!values.length) return 0;
    const total = values.reduce((sum, value) => sum + value, 0);
    return Math.round((total / values.length) * 100) / 100;
  };
  const count = (star) => scored.filter((row) => Number(row.overall) === star).length;

  return {
    total_reviews: scored.length,
    avg_overall: avgOf('overall'),
    avg_cleanliness: avgOf('cleanliness'),
    avg_safety: avgOf('safety'),
    avg_facilities: avgOf('facilities'),
    avg_value: avgOf('value_for_money'),
    five_star: count(5),
    four_star: count(4),
    three_star: count(3),
    two_star: count(2),
    one_star: count(1),
  };
}

function distributionHtml(stats) {
  const total = Number(stats.total_reviews) || 0;
  const rows = [
    ['5', stats.five_star],
    ['4', stats.four_star],
    ['3', stats.three_star],
    ['2', stats.two_star],
    ['1', stats.one_star],
  ];

  return rows
    .map(([label, count]) => {
      const pct = total ? Math.round((Number(count) / total) * 100) : 0;
      return `
        <div class="dist-row">
          <span>${label}★</span>
          <div class="dist-bar"><span style="width:${pct}%"></span></div>
          <span class="dist-count">${Number(count) || 0}</span>
        </div>
      `;
    })
    .join('');
}

const SAVED_KEY = 'oad-dorm-saved';

function isPlaceSaved() {
  return localStorage.getItem(SAVED_KEY) === '1';
}

function mapsDirectionsUrl() {
  return `https://www.google.com/maps/dir/?api=1&destination=${SITE.latitude},${SITE.longitude}`;
}

function placeActionsHtml() {
  const saved = isPlaceSaved();
  return `
    <div class="place-actions" aria-label="Place actions">
      <a class="place-action" href="${escapeHtml(mapsDirectionsUrl())}" target="_blank" rel="noopener" title="${SITE.latitude}, ${SITE.longitude}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 4.5 20.3l.7.7L12 17.8l6.8 3.2.7-.7z"/></svg>
        <span>Directions</span>
      </a>
      <button type="button" class="place-action ${saved ? 'is-saved' : ''}" id="btn-save" aria-pressed="${saved}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3h12a1 1 0 0 1 1 1v17l-7-3.5L5 21V4a1 1 0 0 1 1-1z"/></svg>
        <span>${saved ? 'Saved' : 'Save'}</span>
      </button>
      <button type="button" class="place-action" id="btn-share">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18 16.1a2.9 2.9 0 0 0-2.2 1l-6.3-3.2a3.2 3.2 0 0 0 0-1.8l6.3-3.2a2.9 2.9 0 1 0-.8-1.6L8.4 10.6a3 3 0 1 0 0 4.8l6.6 3.3a2.9 2.9 0 1 0 3-2.6z"/></svg>
        <span>Share</span>
      </button>
      <a class="place-action" href="tel:${escapeHtml(SITE.phoneTel)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 2.8h2.2l1.3 3.3-1.6 1a12.6 12.6 0 0 0 6.4 6.4l1-1.6 3.3 1.3v2.2c0 .8-.6 1.5-1.4 1.6A16.2 16.2 0 0 1 3 6.2c.1-.8.8-1.4 1.6-1.4z"/></svg>
        <span>Call</span>
      </a>
    </div>
    <p class="place-action-status" id="place-action-status" aria-live="polite"></p>
  `;
}

function galleryHtml() {
  const photos = SITE.photos || [];
  if (!photos.length) return '';

  return `
    <section class="gallery" aria-label="Photos of ${escapeHtml(SITE.name)}">
      <div class="gallery__main">
        <button type="button" class="gallery__open" id="gallery-open" aria-label="View larger photo">
          <img id="gallery-main" src="${escapeHtml(photos[0].src)}" alt="${escapeHtml(photos[0].alt)}" />
          <span class="gallery__zoom">View larger</span>
        </button>
      </div>
      <div class="gallery__thumbs">
        ${photos
          .map(
            (photo, index) => `
          <button
            type="button"
            class="gallery__thumb ${index === 0 ? 'is-active' : ''}"
            data-src="${escapeHtml(photo.src)}"
            data-alt="${escapeHtml(photo.alt)}"
            aria-label="${escapeHtml(photo.alt)}"
          >
            <img src="${escapeHtml(photo.src)}" alt="" />
          </button>
        `
          )
          .join('')}
      </div>
    </section>
    <p class="gallery-credit muted">Photos from the Google listing for ${escapeHtml(SITE.name)}.</p>
  `;
}

function openLightbox(photos, startIndex) {
  document.querySelector('.lightbox')?.remove();
  document.body.classList.remove('lightbox-open');

  let index = startIndex;
  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.innerHTML = `
    <button type="button" class="lightbox__close" aria-label="Close photo">×</button>
    <button type="button" class="lightbox__nav lightbox__nav--prev" aria-label="Previous photo">‹</button>
    <figure class="lightbox__figure">
      <img class="lightbox__img" alt="" />
      <figcaption class="lightbox__caption"></figcaption>
    </figure>
    <button type="button" class="lightbox__nav lightbox__nav--next" aria-label="Next photo">›</button>
  `;

  const img = overlay.querySelector('.lightbox__img');
  const caption = overlay.querySelector('.lightbox__caption');

  const show = () => {
    const photo = photos[index];
    img.src = photo.src;
    img.alt = photo.alt || '';
    caption.textContent = photo.alt || '';
  };

  const close = () => {
    overlay.remove();
    document.body.classList.remove('lightbox-open');
    document.removeEventListener('keydown', onKey);
  };

  const step = (delta) => {
    index = (index + delta + photos.length) % photos.length;
    show();
  };

  const onKey = (event) => {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  };

  overlay.querySelector('.lightbox__close').addEventListener('click', close);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
  overlay.querySelector('.lightbox__nav--next').addEventListener('click', () => step(1));
  overlay.querySelector('.lightbox__nav--prev').addEventListener('click', () => step(-1));

  document.body.appendChild(overlay);
  document.body.classList.add('lightbox-open');
  document.addEventListener('keydown', onKey);
  show();

  return close;
}

function reviewCard(rating) {
  const profile = rating.profiles;
  const name = displayName(profile);
  const avatar = profile?.avatar_url
    ? `<img class="avatar" src="${escapeHtml(profile.avatar_url)}" alt="" />`
    : `<span class="avatar avatar--fallback">${escapeHtml(initials(name))}</span>`;

  return `
    <article class="review-card">
      <header class="review-card__head">
        ${avatar}
        <div>
          <strong>${escapeHtml(name)}</strong>
          <div class="muted">${escapeHtml(formatDate(rating.created_at))}</div>
        </div>
        ${starsHtml(rating.overall)}
      </header>
      ${
        rating.comment
          ? `<p class="review-card__body">${escapeHtml(rating.comment)}</p>`
          : `<p class="review-card__body muted">No written comment.</p>`
      }
      <div class="review-card__aspects">
        <span>Clean ${rating.cleanliness || '—'}★</span>
        <span>Safety ${rating.safety || '—'}★</span>
        <span>Facilities ${rating.facilities || '—'}★</span>
        <span>Value ${rating.value_for_money || '—'}★</span>
      </div>
    </article>
  `;
}

export function FeedbackView() {
  const section = document.createElement('section');
  section.className = 'page feedback-page';

  let unsubAuth = null;
  let destroyed = false;
  let closeLightbox = null;
  let galleryTimer = null;
  let galleryIndex = 0;

  async function load() {
    if (!supabaseConfigured) {
      section.innerHTML = `
        <div class="panel warn-panel">
          <h1>Setup required</h1>
          <p>Add your Supabase URL and anon key in <code>src/config.js</code>, then run <code>supabase/schema.sql</code> in the SQL Editor.</p>
        </div>
      `;
      return;
    }

    section.innerHTML = `<div class="loading">Loading feedback…</div>`;

    try {
      const [stats, reviews, mine] = await Promise.all([
        ratingsService.getStats(),
        ratingsService.listPublic(),
        auth.isLoggedIn() ? ratingsService.getMine(auth.getUser().id) : Promise.resolve(null),
      ]);

      if (destroyed) return;
      render(stats, reviews, mine);
    } catch (err) {
      if (destroyed) return;
      render(
        {
          total_reviews: 0,
          avg_overall: 0,
          avg_cleanliness: 0,
          avg_safety: 0,
          avg_facilities: 0,
          avg_value: 0,
          five_star: 0,
          four_star: 0,
          three_star: 0,
          two_star: 0,
          one_star: 0,
        },
        [],
        null,
        err.message
      );
    }
  }

  function render(stats, reviews, mine, loadError) {
    const user = auth.getUser();

    section.innerHTML = `
      <div class="hero">
        <p class="eyebrow">${escapeHtml(SITE.location)}</p>
        <h1>${escapeHtml(SITE.name)}</h1>
        <p class="hero__lead">${escapeHtml(SITE.description)}</p>
        <ul class="place-facts">
          <li>
            <span>Address</span>
            ${escapeHtml(SITE.address)}
          </li>
          <li>
            <span>Phone</span>
            <a href="tel:${escapeHtml(SITE.phone.replace(/\s/g, ''))}">${escapeHtml(SITE.phone)}</a>
          </li>
        </ul>
        ${placeActionsHtml()}
        ${
          user
            ? `<div class="hero__actions"><a class="btn btn--primary" href="#rate-panel">Rate this dormitory</a></div>`
            : ''
        }
      </div>

      ${galleryHtml()}

      ${
        loadError
          ? `<div class="panel warn-panel"><h2>Could not load ratings</h2><p>${escapeHtml(loadError)}</p><p class="muted">Run <code>supabase/schema.sql</code> in the Supabase SQL Editor, then refresh.</p></div>`
          : ''
      }

      <div class="summary-panel panel">
        <div class="summary-score">
          <div class="summary-score__value">${avgLabel(stats.avg_overall)}</div>
          ${starsHtml(stats.avg_overall, { size: 'lg' })}
          <p class="muted">${Number(stats.total_reviews) || 0} review${
            Number(stats.total_reviews) === 1 ? '' : 's'
          }</p>
        </div>
        <div class="summary-dist">${distributionHtml(stats)}</div>
        <div class="summary-aspects">
          <div><span>Cleanliness</span><strong>${avgLabel(stats.avg_cleanliness)}</strong></div>
          <div><span>Safety</span><strong>${avgLabel(stats.avg_safety)}</strong></div>
          <div><span>Facilities</span><strong>${avgLabel(stats.avg_facilities)}</strong></div>
          <div><span>Value</span><strong>${avgLabel(stats.avg_value)}</strong></div>
        </div>
      </div>

      <div id="rate-panel" class="panel rate-panel"></div>

      <div class="reviews-block">
        <h2>Resident reviews</h2>
        <div class="reviews-list">
          ${
            reviews.length
              ? reviews.map(reviewCard).join('')
              : `<p class="muted">No reviews yet. Be the first to rate.</p>`
          }
        </div>
      </div>
    `;

    const photos = SITE.photos || [];

    const showGalleryPhoto = (index) => {
      if (!photos.length) return;
      galleryIndex = (index + photos.length) % photos.length;
      const photo = photos[galleryIndex];
      const main = section.querySelector('#gallery-main');
      const strip = section.querySelector('.gallery__thumbs');
      const thumbs = [...section.querySelectorAll('.gallery__thumb')];
      if (!main) return;

      main.classList.add('is-fading');
      window.setTimeout(() => {
        if (destroyed || !main.isConnected) return;
        main.src = photo.src;
        main.alt = photo.alt || '';
        main.classList.remove('is-fading');
      }, 220);

      thumbs.forEach((btn, i) => {
        const active = i === galleryIndex;
        btn.classList.toggle('is-active', active);
        if (active && strip) {
          const left = btn.offsetLeft - strip.clientWidth / 2 + btn.clientWidth / 2;
          strip.scrollTo({ left, behavior: 'smooth' });
        }
      });
    };

    const startGallery = () => {
      window.clearInterval(galleryTimer);
      if (photos.length < 2) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      galleryTimer = window.setInterval(() => {
        if (destroyed || document.hidden || document.querySelector('.lightbox')) return;
        showGalleryPhoto(galleryIndex + 1);
      }, 4000);
    };

    section.querySelectorAll('.gallery__thumb').forEach((thumb, index) => {
      thumb.addEventListener('click', () => {
        showGalleryPhoto(index);
        startGallery();
      });
    });

    startGallery();

    section.querySelector('#gallery-open')?.addEventListener('click', () => {
      closeLightbox = openLightbox(photos, galleryIndex);
    });

    const saveBtn = section.querySelector('#btn-save');
    const shareBtn = section.querySelector('#btn-share');
    const actionStatus = section.querySelector('#place-action-status');

    const setStatus = (message) => {
      if (!actionStatus) return;
      actionStatus.textContent = message;
    };

    saveBtn?.addEventListener('click', () => {
      const next = !isPlaceSaved();
      localStorage.setItem(SAVED_KEY, next ? '1' : '0');
      saveBtn.classList.toggle('is-saved', next);
      saveBtn.setAttribute('aria-pressed', String(next));
      const label = saveBtn.querySelector('span');
      if (label) label.textContent = next ? 'Saved' : 'Save';
      setStatus(next ? 'Saved on this device.' : 'Removed from saved.');
    });

    shareBtn?.addEventListener('click', async () => {
      const shareData = {
        title: SITE.name,
        text: `${SITE.name} — ${SITE.address}. Call ${SITE.phone}`,
        url: window.location.href,
      };
      const message = `${shareData.text}\n${shareData.url}`;

      if (navigator.share) {
        try {
          await navigator.share(shareData);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }

      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(message);
        } else {
          throw new Error('clipboard unavailable');
        }
      } catch {
        const area = document.createElement('textarea');
        area.value = message;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '-999px';
        document.body.appendChild(area);
        area.select();
        const copied = document.execCommand('copy');
        area.remove();
        if (!copied) {
          setStatus('Could not share this page.');
          return;
        }
      }

      setStatus('Link copied.');
    });

    const paintSummary = (nextStats) => {
      const panel = section.querySelector('.summary-panel');
      if (!panel) return;
      const score = panel.querySelector('.summary-score__value');
      const count = panel.querySelector('.summary-score .muted');
      const dist = panel.querySelector('.summary-dist');
      const stars = panel.querySelector('.summary-score .stars');
      if (score) score.textContent = avgLabel(nextStats.avg_overall);
      if (stars) stars.outerHTML = starsHtml(nextStats.avg_overall, { size: 'lg' });
      if (count) {
        const total = Number(nextStats.total_reviews) || 0;
        count.textContent = `${total} review${total === 1 ? '' : 's'}`;
      }
      if (dist) dist.innerHTML = distributionHtml(nextStats);
      const aspectValues = [
        nextStats.avg_cleanliness,
        nextStats.avg_safety,
        nextStats.avg_facilities,
        nextStats.avg_value,
      ];
      panel.querySelectorAll('.summary-aspects strong').forEach((node, index) => {
        node.textContent = avgLabel(aspectValues[index]);
      });
    };

    const ratePanel = section.querySelector('#rate-panel');
    if (!user) {
      ratePanel.innerHTML = `
        <h2>Want to leave a rating?</h2>
        <p class="muted">Sign in with your Google account so we can keep reviews genuine (one rating per person).</p>
        <button type="button" class="btn btn--google" id="panel-signin">
          ${googleIconHtml()}
          Continue with Google
        </button>
        <p class="hint">If Chrome is already signed in, tap your Gmail when it pops up. After that, this browser can sign you in on its own.</p>
      `;
      ratePanel.querySelector('#panel-signin')?.addEventListener('click', async () => {
        try {
          await auth.signInWithGoogle();
        } catch (err) {
          alert(err.message || 'Google sign-in failed.');
        }
      });
    } else {
      const form = RatingForm({
        existing: mine,
        onChange: (payload) => {
          const draft = {
            user_id: user.id,
            overall: Number(payload.overall) || 0,
            cleanliness: Number(payload.cleanliness) || 0,
            safety: Number(payload.safety) || 0,
            facilities: Number(payload.facilities) || 0,
            value_for_money: Number(payload.value_for_money) || 0,
          };
          const others = reviews.filter((review) => review.user_id !== user.id);
          const hasScore = Object.entries(draft).some(
            ([key, value]) => key !== 'user_id' && Number(value) >= 1
          );
          paintSummary(statsFromReviews(hasScore ? [...others, draft] : others));
        },
        onSubmit: async (payload) => {
          await ratingsService.upsertMine(user.id, payload);
          await load();
          window.location.hash = '#/';
        },
      });
      ratePanel.appendChild(form);
    }
  }

  unsubAuth = auth.subscribe(({ ready }) => {
    if (ready) load();
  });

  return {
    element: section,
    cleanup() {
      destroyed = true;
      window.clearInterval(galleryTimer);
      if (typeof closeLightbox === 'function') closeLightbox();
      if (typeof unsubAuth === 'function') unsubAuth();
    },
  };
}
