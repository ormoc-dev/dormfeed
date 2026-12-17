import { SITE } from '../config.js?v=36';
import { auth } from '../services/auth.js?v=36';
import { ratingsService } from '../services/ratings.js?v=36';
import { draftStore, mergeDraft } from '../services/draftStore.js';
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

function showToast(message) {
  document.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('is-on'));
  window.setTimeout(() => {
    toast.classList.remove('is-on');
    window.setTimeout(() => toast.remove(), 280);
  }, 2800);
}

function isPlaceSaved() {
  return localStorage.getItem(SAVED_KEY) === '1';
}

function mapsDirectionsUrl() {
  return `https://www.google.com/maps/dir/?api=1&destination=${SITE.latitude},${SITE.longitude}`;
}

function placeActionsHtml() {
  const saved = isPlaceSaved();
  return `
    <div class="hero__toolbar">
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
    </div>
  `;
}

function galleryHtml() {
  const photos = SITE.photos || [];
  if (!photos.length) return '';

  return `
    <section class="gallery" aria-label="Photos of ${escapeHtml(SITE.name)}">
      <header class="gallery__heading">
        <h2 class="gallery__title">${escapeHtml(SITE.galleryTitle || 'Photos')}</h2>
        <p class="gallery__desc">${escapeHtml(SITE.galleryDescription || '')}</p>
      </header>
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
  `;
}

function storyPreview(body) {
  const text = String(body || '').replace(/\r\n/g, '\n').trim();
  const match = text.match(/^[\s\S]*?[.!?…](?=\s|$)/);
  if (!match || match[0].length >= text.length) {
    return { lead: text, rest: '' };
  }
  return {
    lead: match[0].trim(),
    rest: text.slice(match[0].length).trim(),
  };
}

function storySectionsHtml() {
  const events = SITE.eventPhotos || [];
  const history = SITE.history || [];
  const eventsTitle = SITE.eventsTitle || 'Events';
  const historyTitle = SITE.historyTitle || 'Sports history';

  return `
    <section class="story-section" aria-label="${escapeHtml(eventsTitle)}">
      <header class="story-section__head">
        <h2>${escapeHtml(eventsTitle)}</h2>
        ${SITE.eventsDescription ? `<p class="story-section__lead">${escapeHtml(SITE.eventsDescription)}</p>` : ''}
      </header>
      ${
        events.length
          ? `<div class="event-grid">
        ${events
          .map(
            (photo, index) => `
          <button type="button" class="event-card" data-index="${index}">
            <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt || eventsTitle)}" />
            ${photo.alt ? `<span>${escapeHtml(photo.alt)}</span>` : ''}
          </button>
        `
          )
          .join('')}
      </div>`
          : `<div class="story-empty"><p>Event photos will appear here.</p></div>`
      }
    </section>
    <section class="story-section" aria-label="${escapeHtml(historyTitle)}">
      <header class="story-section__head">
        <h2>${escapeHtml(historyTitle)}</h2>
        ${SITE.historyDescription ? `<p class="story-section__lead">${escapeHtml(SITE.historyDescription)}</p>` : ''}
      </header>
      ${
        history.length
          ? `<ol class="history-list">
        ${(() => {
          let photoIndex = 0;
          return history
            .map((entry) => {
              const photo = entry.src
                ? `<button type="button" class="history-photo" data-index="${photoIndex++}">
              <img src="${escapeHtml(entry.src)}" alt="${escapeHtml(entry.title)}" />
            </button>`
                : '';
              const preview = storyPreview(entry.body);
              const more = preview.rest
                ? `<button type="button" class="history-more" aria-expanded="false">See more</button>`
                : '';
              return `
          <li class="history-item">
            ${photo}
            <div class="history-body">
              <span class="history-year">${escapeHtml(entry.year)}</span>
              <h3>${escapeHtml(entry.title)}</h3>
              <p class="history-copy"><span class="history-lead">${escapeHtml(preview.lead)}</span>${
                preview.rest
                  ? `<span class="history-rest">${escapeHtml(preview.rest)}</span>`
                  : ''
              }</p>
              ${more}
            </div>
          </li>`;
            })
            .join('');
        })()}
      </ol>`
          : `<div class="story-empty"><p>Sports history will appear here.</p></div>`
      }
    </section>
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

function reactionError(err, fallback) {
  const message = err?.message || '';
  if (/review_reactions|review_comments|schema cache|does not exist|permission denied/i.test(message)) {
    return 'Run api-dormfeed/supabase/review_reactions.sql and review_comments.sql in the Supabase SQL Editor, then refresh.';
  }
  return message || fallback;
}

function personAvatar(profile, name) {
  return profile?.avatar_url
    ? `<img class="avatar" src="${escapeHtml(profile.avatar_url)}" alt="" />`
    : `<span class="avatar avatar--fallback">${escapeHtml(initials(name))}</span>`;
}

function commentItem(comment) {
  const name = displayName(comment.profiles);
  return `
    <li class="review-comment">
      ${personAvatar(comment.profiles, name)}
      <div>
        <strong>${escapeHtml(name)}</strong>
        <span class="muted">${escapeHtml(formatDate(comment.created_at))}</span>
        <p>${escapeHtml(comment.body)}</p>
      </div>
    </li>
  `;
}

function reviewMenuHtml() {
  return `
    <div class="review-menu">
      <button type="button" class="review-menu__btn" aria-label="Review options" aria-haspopup="menu" aria-expanded="false">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="12" cy="5" r="1.7" fill="currentColor"></circle>
          <circle cx="12" cy="12" r="1.7" fill="currentColor"></circle>
          <circle cx="12" cy="19" r="1.7" fill="currentColor"></circle>
        </svg>
      </button>
      <div class="review-menu__panel" role="menu" hidden>
        <button type="button" role="menuitem" data-edit>Edit</button>
        <button type="button" role="menuitem" data-delete>Delete</button>
      </div>
    </div>
  `;
}

function reviewBodyHtml(comment) {
  return `
    <div class="review-card__body">
      <p class="review-card__text">${escapeHtml(comment)}</p>
      <button type="button" class="review-more is-spare" data-more aria-expanded="false" tabindex="-1">See more</button>
    </div>
  `;
}

function reviewCard(rating, extras) {
  const profile = rating.profiles;
  const name = displayName(profile);
  const { likes = 0, dislikes = 0, mine = null, comments = [], own = false } = extras || {};

  const extra = extras?.extra ? ' is-extra' : '';
  return `
    <article class="review-card${own ? ' review-card--own' : ''}${extra}" data-rating-id="${escapeHtml(rating.id)}">
      ${own ? reviewMenuHtml() : ''}
      <header class="review-card__head">
        ${personAvatar(profile, name)}
        <div>
          <strong>${escapeHtml(name)}</strong>
          <div class="muted">${escapeHtml(formatDate(rating.created_at))}</div>
        </div>
        ${starsHtml(rating.overall)}
      </header>
      ${rating.comment ? reviewBodyHtml(rating.comment) : `<p class="review-card__body muted">No written comment.</p>`}
      <div class="review-card__aspects">
        <span>Clean ${rating.cleanliness || '—'}★</span>
        <span>Safety ${rating.safety || '—'}★</span>
        <span>Facilities ${rating.facilities || '—'}★</span>
      </div>
      ${own ? `<div class="review-editor" hidden></div>` : ''}
      <div class="review-react">
        <button type="button" class="react-btn ${mine === 'like' ? 'is-on' : ''}" data-reaction="like" aria-pressed="${mine === 'like'}">
          Like <span class="react-count">${likes}</span>
        </button>
        <button type="button" class="react-btn react-btn--down ${mine === 'dislike' ? 'is-on' : ''}" data-reaction="dislike" aria-pressed="${mine === 'dislike'}">
          Dislike <span class="react-count">${dislikes}</span>
        </button>
        <button type="button" class="react-btn" data-reply>Reply</button>
      </div>
      <div class="review-comments">
        <ul class="review-comment-list">
          ${comments.map(commentItem).join('')}
        </ul>
        <form class="review-comment-form" hidden>
          <textarea name="body" rows="2" maxlength="500" placeholder="Write a reply"></textarea>
          <button type="submit" class="btn btn--primary btn--small">Reply</button>
        </form>
        <p class="review-card__status" hidden></p>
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
  let shownUserId = Symbol('unset');
  let loadGen = 0;
  let flushDraft = () => {};

  const onPageHide = () => {
    if (document.visibilityState === 'hidden') flushDraft();
  };
  document.addEventListener('visibilitychange', onPageHide);

  async function load() {
    const gen = ++loadGen;
    const keepScreen = Boolean(section.querySelector('.hero'));
    if (!keepScreen) {
      section.innerHTML = `<div class="loading">Loading feedback…</div>`;
    }

    try {
      const userId = auth.isLoggedIn() ? auth.getUser().id : null;
      const [stats, reviews, mine, reactions, comments, draft] = await Promise.all([
        ratingsService.getStats(),
        ratingsService.listPublic(),
        userId ? ratingsService.getMine(userId) : Promise.resolve(null),
        ratingsService.listReactionSummary(userId).catch(() => []),
        ratingsService.listComments().catch(() => []),
        userId ? draftStore.get(userId) : Promise.resolve(null),
      ]);

      if (destroyed || gen !== loadGen) return;
      render(stats, reviews, mine, null, reactions, comments, draft);
    } catch (err) {
      if (destroyed || gen !== loadGen) return;
      render(
        {
          total_reviews: 0,
          avg_overall: 0,
          avg_cleanliness: 0,
          avg_safety: 0,
          avg_facilities: 0,
          five_star: 0,
          four_star: 0,
          three_star: 0,
          two_star: 0,
          one_star: 0,
        },
        [],
        null,
        err.message,
        [],
        [],
        null
      );
    }
  }

  function render(stats, reviews, mine, loadError, reactions = [], comments = [], draft = null) {
    const user = auth.getUser();
    let reviewRows = Array.isArray(reviews) ? reviews.slice() : [];
    let myRating = mine;
    const reactionRows = Array.isArray(reactions) ? reactions : [];
    const commentRows = Array.isArray(comments) ? comments : [];

    const reactionFor = (ratingId) => {
      const row = reactionRows.find((item) => item.rating_id === ratingId);
      return {
        likes: Number(row?.likes) || 0,
        dislikes: Number(row?.dislikes) || 0,
        mine: row?.mine || null,
      };
    };

    const commentsFor = (ratingId) =>
      commentRows.filter((row) => row.rating_id === ratingId);

    section.innerHTML = `
      <div class="hero">
        <div class="hero__copy">
          <p class="eyebrow">${escapeHtml(SITE.location)}</p>
          <h1>${escapeHtml(SITE.name)}</h1>
          <p class="hero__lead">${escapeHtml(SITE.description)}</p>
        </div>
        ${placeActionsHtml()}
      </div>

      ${galleryHtml()}

      ${
        loadError
          ? `<div class="panel warn-panel"><h2>Could not load ratings</h2><p>${escapeHtml(loadError)}</p><p class="muted">Run <code>api-dormfeed/supabase/ratings.sql</code> in the Supabase SQL Editor, then refresh.</p></div>`
          : ''
      }

      <div class="summary-panel">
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
        </div>
      </div>

      ${mine ? '' : `<div id="rate-panel" class="panel rate-panel"></div>`}

      <div class="reviews-block">
        <h2>Resident reviews</h2>
        <div class="reviews-list">
          ${
            reviews.length
              ? reviews
                  .map((rating, index) =>
                    reviewCard(rating, {
                      ...reactionFor(rating.id),
                      comments: commentsFor(rating.id),
                      own: Boolean(
                        user &&
                          (rating.user_id === user.id || (myRating && rating.id === myRating.id))
                      ),
                      extra: index >= 4,
                    })
                  )
                  .join('')
              : `<p class="muted">No reviews yet. Be the first to rate.</p>`
          }
        </div>
        <button type="button" class="reviews-more" ${reviews.length > 4 ? '' : 'hidden'} aria-expanded="false">Show more</button>
      </div>

      ${storySectionsHtml()}
    `;

    const photos = SITE.photos || [];
    const eventPhotos = SITE.eventPhotos || [];
    section.querySelectorAll('.event-card').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.index) || 0;
        openLightbox(eventPhotos, index);
      });
    });
    const historyPhotos = (SITE.history || [])
      .filter((entry) => entry.src)
      .map((entry) => ({ src: entry.src, alt: entry.title || '' }));
    section.querySelectorAll('.history-photo').forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.index) || 0;
        openLightbox(historyPhotos, index);
      });
    });
    section.querySelectorAll('.history-more').forEach((button) => {
      button.addEventListener('click', () => {
        const item = button.closest('.history-item');
        const open = item.classList.toggle('is-open');
        button.setAttribute('aria-expanded', String(open));
        button.textContent = open ? 'See less' : 'See more';
      });
    });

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
      ];
      panel.querySelectorAll('.summary-aspects strong').forEach((node, index) => {
        node.textContent = avgLabel(aspectValues[index]);
      });
    };

    const previewDraft = (payload) => {
      if (!user) return;
      const pending = {
        user_id: user.id,
        overall: Number(payload.overall) || 0,
        cleanliness: Number(payload.cleanliness) || 0,
        safety: Number(payload.safety) || 0,
        facilities: Number(payload.facilities) || 0,
      };
      const others = reviewRows.filter((review) => review.user_id !== user.id);
      const hasScore = Object.entries(pending).some(
        ([key, value]) => key !== 'user_id' && Number(value) >= 1
      );
      paintSummary(statsFromReviews(hasScore ? [...others, pending] : others));
    };

    const rememberDraft = (payload) => {
      previewDraft(payload);
      if (user) draftStore.save(user.id, payload);
    };

    flushDraft = () => {
      const form = section.querySelector('.rating-form');
      if (!form || !user) return;
      draftStore.save(user.id, Object.fromEntries(new FormData(form).entries()));
    };

    const ratePanel = section.querySelector('#rate-panel');
    let rateDocked = false;

    const placeRatePanel = () => {
      const panel = section.querySelector('#rate-panel');
      if (!panel) {
        section.classList.remove('has-rate-dock');
        return;
      }
      panel.classList.toggle('is-floating', !rateDocked);
      section.classList.toggle('has-rate-dock', !rateDocked);
    };

    const armRatePanel = () => {
      const panel = section.querySelector('#rate-panel');
      if (!panel) return;
      placeRatePanel();
      if (panel.querySelector('.rate-panel__close')) return;
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'rate-panel__close';
      close.setAttribute('aria-label', 'Close');
      close.textContent = '×';
      close.addEventListener('click', () => {
        rateDocked = true;
        placeRatePanel();
      });
      panel.prepend(close);
    };

    if (ratePanel && !user) {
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
      armRatePanel();
    }

    const closeMenus = (except) => {
      section.querySelectorAll('.review-menu__panel').forEach((panel) => {
        if (except && panel === except) return;
        panel.hidden = true;
        panel.parentElement?.querySelector('.review-menu__btn')?.setAttribute('aria-expanded', 'false');
      });
    };

    if (section.dataset.menusBound !== '1') {
      section.dataset.menusBound = '1';
      section.addEventListener('click', (event) => {
        if (event.target.closest('.review-menu')) return;
        section.querySelectorAll('.review-menu__panel').forEach((panel) => {
          panel.hidden = true;
          panel.parentElement?.querySelector('.review-menu__btn')?.setAttribute('aria-expanded', 'false');
        });
      });
    }

    const setCardStatus = (card, message) => {
      const status = card.querySelector('.review-card__status');
      if (!status) return;
      status.hidden = !message;
      status.textContent = message || '';
    };

    const paintReaction = (card, ratingId) => {
      const tally = reactionFor(ratingId);
      card.querySelectorAll('[data-reaction]').forEach((btn) => {
        const kind = btn.dataset.reaction;
        const on = tally.mine === kind;
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', String(on));
        const count = btn.querySelector('.react-count');
        if (count) count.textContent = String(kind === 'like' ? tally.likes : tally.dislikes);
      });
    };

    const fitReviewText = (card) => {
      const moreBtn = card.querySelector('[data-more]');
      const text = card.querySelector('.review-card__text');
      if (!moreBtn || !text || text.classList.contains('is-open')) return;
      if (card.classList.contains('is-extra')) return;
      text.style.display = 'block';
      text.style.webkitLineClamp = 'unset';
      const full = text.scrollHeight;
      text.style.display = '';
      text.style.webkitLineClamp = '';
      const overflowing = full > text.clientHeight + 1;
      moreBtn.classList.toggle('is-spare', !overflowing);
      moreBtn.tabIndex = overflowing ? 0 : -1;
    };

    const bindMore = (card) => {
      const moreBtn = card.querySelector('[data-more]');
      const text = card.querySelector('.review-card__text');
      if (!moreBtn || !text || moreBtn.dataset.bound === '1') return;
      moreBtn.dataset.bound = '1';
      fitReviewText(card);
      moreBtn.addEventListener('click', () => {
        const expanded = moreBtn.getAttribute('aria-expanded') === 'true';
        text.classList.toggle('is-open', !expanded);
        moreBtn.setAttribute('aria-expanded', String(!expanded));
        moreBtn.textContent = expanded ? 'See more' : 'See less';
      });
    };

    const patchCardContent = (card, rating) => {
      const headStars = card.querySelector('.review-card__head .stars');
      if (headStars) headStars.outerHTML = starsHtml(rating.overall);
      const body = card.querySelector('.review-card__body');
      const aspects = card.querySelector('.review-card__aspects');
      const nextBody = rating.comment
        ? reviewBodyHtml(rating.comment)
        : `<p class="review-card__body muted">No written comment.</p>`;
      if (body) body.outerHTML = nextBody;
      else if (aspects) aspects.insertAdjacentHTML('beforebegin', nextBody);
      if (aspects) {
        aspects.innerHTML = `
          <span>Clean ${rating.cleanliness || '—'}★</span>
          <span>Safety ${rating.safety || '—'}★</span>
          <span>Facilities ${rating.facilities || '—'}★</span>
        `;
        aspects.hidden = false;
      }
      card.querySelector('.review-card__body')?.removeAttribute('hidden');
      bindMore(card);
    };

    const mountComposer = (existing) => {
      let panel = section.querySelector('#rate-panel');
      if (!panel) {
        panel = document.createElement('div');
        panel.id = 'rate-panel';
        panel.className = 'panel rate-panel';
        section.querySelector('.reviews-block')?.before(panel);
      }
      panel.replaceChildren();
      if (!user) return;
      panel.appendChild(
        RatingForm({
          existing,
          onChange: rememberDraft,
          onSubmit: async (payload) => {
            const saved = await ratingsService.upsertMine(user.id, payload);
            await draftStore.clear(user.id);
            applySaved(saved);
            showToast('Your rating was submitted.');
          },
        })
      );
      armRatePanel();
    };

    const applySaved = (row) => {
      const next = {
        ...row,
        profiles: auth.getProfile() || row.profiles || null,
      };
      const index = reviewRows.findIndex(
        (item) => item.id === next.id || item.user_id === user.id
      );
      if (index >= 0) {
        reviewRows[index] = {
          ...reviewRows[index],
          ...next,
          profiles: reviewRows[index].profiles || next.profiles,
        };
      } else {
        reviewRows.unshift(next);
      }
      myRating = reviewRows.find((item) => item.user_id === user.id) || next;
      paintSummary(statsFromReviews(reviewRows));

      const list = section.querySelector('.reviews-list');
      list?.querySelector(':scope > p.muted')?.remove();
      const existingCard = section.querySelector(
        `.review-card[data-rating-id="${CSS.escape(String(myRating.id))}"]`
      );

      if (existingCard) {
        patchCardContent(existingCard, myRating);
        const editor = existingCard.querySelector('.review-editor');
        if (editor) {
          editor.hidden = true;
          editor.replaceChildren();
        }
        existingCard.querySelector('.review-card__body')?.removeAttribute('hidden');
        existingCard.querySelector('.review-card__aspects')?.removeAttribute('hidden');
      } else if (list) {
        const holder = document.createElement('div');
        holder.innerHTML = reviewCard(myRating, {
          ...reactionFor(myRating.id),
          comments: commentsFor(myRating.id),
          own: true,
        }).trim();
        const card = holder.firstElementChild;
        list.prepend(card);
        bindReviewCard(card);
      }

      section.querySelector('#rate-panel')?.remove();
      section.classList.remove('has-rate-dock');
      syncReviewWindow();
    };

    const applyRemoved = (ratingId) => {
      reviewRows = reviewRows.filter((row) => row.id !== ratingId);
      myRating = null;
      paintSummary(statsFromReviews(reviewRows));
      section
        .querySelector(`.review-card[data-rating-id="${CSS.escape(String(ratingId))}"]`)
        ?.remove();
      const list = section.querySelector('.reviews-list');
      if (list && !list.querySelector('.review-card')) {
        list.innerHTML = `<p class="muted">No reviews yet. Be the first to rate.</p>`;
        list.classList.remove('is-open');
      }
      syncReviewWindow();
      mountComposer(null);
    };

    const bindReviewCard = (card) => {
      if (card.dataset.bound === '1') return;
      card.dataset.bound = '1';

      const ratingId = card.dataset.ratingId;
      const menuBtn = card.querySelector('.review-menu__btn');
      const menuPanel = card.querySelector('.review-menu__panel');
      const editor = card.querySelector('.review-editor');

      const closeEditor = () => {
        if (!editor) return;
        editor.hidden = true;
        editor.replaceChildren();
        card.querySelector('.review-card__body')?.removeAttribute('hidden');
        card.querySelector('.review-card__aspects')?.removeAttribute('hidden');
        paintSummary(statsFromReviews(reviewRows));
      };

      bindMore(card);

      menuBtn?.addEventListener('click', () => {
        const willOpen = menuPanel.hidden;
        closeMenus(willOpen ? menuPanel : null);
        menuPanel.hidden = !willOpen;
        menuBtn.setAttribute('aria-expanded', String(willOpen));
      });

      card.querySelector('[data-edit]')?.addEventListener('click', async () => {
        closeMenus();
        if (!editor) return;
        if (!editor.hidden) {
          closeEditor();
          return;
        }

        const rating = reviewRows.find((row) => row.id === ratingId) || myRating;
        const stored = user ? await draftStore.get(user.id) : null;
        card.querySelector('.review-card__body')?.setAttribute('hidden', '');
        card.querySelector('.review-card__aspects')?.setAttribute('hidden', '');
        editor.hidden = false;
        editor.replaceChildren(
          RatingForm({
            existing: mergeDraft(rating, stored),
            compact: true,
            onCancel: closeEditor,
            onChange: rememberDraft,
            onSubmit: async (payload) => {
              const saved = await ratingsService.upsertMine(user.id, payload);
              await draftStore.clear(user.id);
              applySaved(saved);
              showToast('Your rating was updated.');
            },
          })
        );
      });

      card.querySelector('[data-delete]')?.addEventListener('click', async () => {
        closeMenus();
        if (!window.confirm('Delete your review?')) return;
        const deleteBtn = card.querySelector('[data-delete]');
        if (deleteBtn) deleteBtn.disabled = true;
        try {
          await ratingsService.remove(ratingId);
          await draftStore.clear(user.id);
          applyRemoved(ratingId);
          showToast('Your review was deleted.');
        } catch (err) {
          const message = err?.message || '';
          setCardStatus(
            card,
            /permission denied|row-level security|42501/i.test(message)
              ? 'Run api-dormfeed/supabase/ratings.sql in the Supabase SQL Editor so you can delete your own review, then refresh.'
              : message || 'Could not delete your review.'
          );
        } finally {
          if (deleteBtn?.isConnected) deleteBtn.disabled = false;
        }
      });

      card.querySelectorAll('[data-reaction]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const signedIn = auth.getUser();
          if (!signedIn) {
            setCardStatus(card, 'Sign in with Google to like or dislike this review.');
            return;
          }

          btn.disabled = true;
          setCardStatus(card, '');
          try {
            const next = await ratingsService.setReaction(ratingId, signedIn.id, btn.dataset.reaction);
            const current = reactionFor(ratingId);
            let likes = current.likes;
            let dislikes = current.dislikes;
            if (current.mine === 'like') likes -= 1;
            if (current.mine === 'dislike') dislikes -= 1;
            if (next === 'like') likes += 1;
            if (next === 'dislike') dislikes += 1;
            const updated = {
              rating_id: ratingId,
              likes: Math.max(0, likes),
              dislikes: Math.max(0, dislikes),
              mine: next,
            };
            const index = reactionRows.findIndex((row) => row.rating_id === ratingId);
            if (index >= 0) reactionRows[index] = updated;
            else reactionRows.push(updated);
            paintReaction(card, ratingId);
          } catch (err) {
            setCardStatus(card, reactionError(err, 'Could not save that reaction.'));
          } finally {
            btn.disabled = false;
          }
        });
      });

      const replyBtn = card.querySelector('[data-reply]');
      const replyForm = card.querySelector('.review-comment-form');
      replyBtn?.addEventListener('click', () => {
        const open = replyForm.hasAttribute('hidden');
        replyForm.toggleAttribute('hidden', !open);
        replyBtn.classList.toggle('is-on', open);
        if (open) replyForm.querySelector('textarea')?.focus();
      });

      replyForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const signedIn = auth.getUser();
        const form = event.currentTarget;
        const input = form.querySelector('textarea');
        const body = input.value.trim();

        if (!signedIn) {
          setCardStatus(card, 'Sign in with Google to comment.');
          return;
        }
        if (!body) {
          setCardStatus(card, 'Write a comment first.');
          return;
        }

        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        setCardStatus(card, '');
        try {
          const saved = await ratingsService.addComment(ratingId, signedIn.id, body);
          const comment = { ...saved, profiles: auth.getProfile() };
          commentRows.push(comment);
          card.querySelector('.review-comment-list').insertAdjacentHTML('beforeend', commentItem(comment));
          input.value = '';
          replyForm.hidden = true;
          replyBtn.classList.remove('is-on');
        } catch (err) {
          setCardStatus(card, reactionError(err, 'Could not post that comment.'));
        } finally {
          submit.disabled = false;
        }
      });
    };

    const syncReviewWindow = () => {
      const list = section.querySelector('.reviews-list');
      const more = section.querySelector('.reviews-more');
      if (!list || !more) return;
      const cards = [...list.querySelectorAll(':scope > .review-card')];
      const open = list.classList.contains('is-open');
      cards.forEach((card, index) => {
        card.classList.toggle('is-extra', !open && index >= 4);
      });
      cards.forEach((card) => fitReviewText(card));
      const overflow = cards.length > 4;
      more.hidden = !overflow;
      more.setAttribute('aria-expanded', String(open && overflow));
      more.textContent = open ? 'Show less' : 'Show more';
    };

    section.querySelector('.reviews-more')?.addEventListener('click', () => {
      section.querySelector('.reviews-list')?.classList.toggle('is-open');
      syncReviewWindow();
    });

    section.querySelectorAll('.review-card').forEach(bindReviewCard);

    if (ratePanel && user) {
      const seeded = mergeDraft(myRating, draft);
      mountComposer(seeded);
      if (draft) previewDraft(seeded);
    }
  }

  unsubAuth = auth.subscribe(({ ready, user }) => {
    if (!ready || destroyed) return;
    const nextId = user?.id ?? null;
    if (shownUserId === nextId && section.querySelector('.hero')) return;
    shownUserId = nextId;
    load();
  });

  return {
    element: section,
    cleanup() {
      destroyed = true;
      flushDraft();
      document.removeEventListener('visibilitychange', onPageHide);
      window.clearInterval(galleryTimer);
      if (typeof closeLightbox === 'function') closeLightbox();
      if (typeof unsubAuth === 'function') unsubAuth();
    },
  };
}
