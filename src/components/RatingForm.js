import { starsHtml, bindStarInputs } from './StarRating.js';
import { escapeHtml } from '../utils/helpers.js';

const ASPECTS = [
  { key: 'cleanliness', label: 'Cleanliness' },
  { key: 'safety', label: 'Safety' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'value_for_money', label: 'Value for money' },
];

export function RatingForm({ existing = null, onSubmit, onChange }) {
  const form = document.createElement('form');
  form.className = 'rating-form';
  form.noValidate = true;

  form.innerHTML = `
    <h2>${existing ? 'Update your rating' : 'Leave a rating'}</h2>
    <p class="muted">Signed in with Google — one review per account.</p>

    <div class="field">
      <span class="field__label">Overall rating *</span>
      ${starsHtml(existing?.overall || 0, { interactive: true, name: 'overall', size: 'lg' })}
    </div>

    <div class="aspect-grid">
      ${ASPECTS.map(
        (aspect) => `
        <div class="field">
          <span class="field__label">${escapeHtml(aspect.label)}</span>
          ${starsHtml(existing?.[aspect.key] || 0, {
            interactive: true,
            name: aspect.key,
            size: 'sm',
          })}
        </div>
      `
      ).join('')}
    </div>

    <label class="field">
      <span class="field__label">Your feedback</span>
      <textarea
        name="comment"
        rows="4"
        maxlength="1000"
        placeholder="What should future residents know?"
      >${escapeHtml(existing?.comment || '')}</textarea>
    </label>

    <p class="form-error" id="form-error" hidden></p>
    <button type="submit" class="btn btn--primary">${existing ? 'Save changes' : 'Submit rating'}</button>
  `;

  const readValues = () => Object.fromEntries(new FormData(form).entries());

  bindStarInputs(form, () => onChange?.(readValues()));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errorEl = form.querySelector('#form-error');
    const submitBtn = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form).entries());

    if (!data.overall) {
      errorEl.hidden = false;
      errorEl.textContent = 'Please choose an overall star rating.';
      return;
    }

    errorEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
      await onSubmit(data);
    } catch (err) {
      errorEl.hidden = false;
      errorEl.textContent = err.message || 'Could not save your rating.';
      submitBtn.disabled = false;
      submitBtn.textContent = existing ? 'Save changes' : 'Submit rating';
    }
  });

  return form;
}
