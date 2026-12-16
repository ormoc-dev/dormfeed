import { SITE } from '../config.js?v=27';
import { escapeHtml } from '../utils/helpers.js';

export function Footer() {
  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.innerHTML = `
    <p>© ${new Date().getFullYear()} ${escapeHtml(SITE.name)}</p>
    <p class="footer__muted">Honest ratings from residents · Powered by Everyday Solution</p>
  `;
  return footer;
}
