import { escapeHtml } from '../utils/helpers.js';

export function starsHtml(value, { size = 'md', interactive = false, name = 'overall' } = {}) {
  const rating = Number(value) || 0;
  const sizeClass = size === 'lg' ? 'stars--lg' : size === 'sm' ? 'stars--sm' : '';

  if (!interactive) {
    const full = Math.round(rating);
    return `
      <span class="stars ${sizeClass}" aria-label="${escapeHtml(rating)} out of 5 stars">
        ${[1, 2, 3, 4, 5]
          .map(
            (n) =>
              `<span class="star ${n <= full ? 'is-on' : ''}" aria-hidden="true">★</span>`
          )
          .join('')}
      </span>
    `;
  }

  return `
    <div class="stars stars--interactive ${sizeClass}" data-star-input="${escapeHtml(name)}">
      ${[1, 2, 3, 4, 5]
        .map(
          (n) => `
          <button
            type="button"
            class="star-btn ${n <= rating ? 'is-on' : ''}"
            data-value="${n}"
            aria-label="${n} star${n > 1 ? 's' : ''}"
          >★</button>
        `
        )
        .join('')}
      <input type="hidden" name="${escapeHtml(name)}" value="${rating || ''}" />
    </div>
  `;
}

export function bindStarInputs(root, onChange) {
  root.querySelectorAll('[data-star-input]').forEach((group) => {
    const input = group.querySelector('input[type="hidden"]');
    const buttons = Array.from(group.querySelectorAll('.star-btn'));

    const paint = (value) => {
      buttons.forEach((btn) => {
        const n = Number(btn.dataset.value);
        btn.classList.toggle('is-on', n <= value);
        btn.setAttribute('aria-pressed', n <= value ? 'true' : 'false');
      });
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const value = Number(btn.dataset.value);
        input.value = String(value);
        paint(value);
        onChange?.();
      });

      btn.addEventListener('mouseenter', () => paint(Number(btn.dataset.value)));
    });

    group.addEventListener('mouseleave', () => paint(Number(input.value) || 0));
    paint(Number(input.value) || 0);
  });
}
