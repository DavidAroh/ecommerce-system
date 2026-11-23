import { config } from './config.js';
import { href, escapeHTML } from './ui.js';
export function initAdminShell() {
  // TODO FR-29–FR-34: milestone 7 replaces the public scaffold with guarded, server-authorized views.
  const sections = ['Dashboard','Products','Categories','Orders','Users','Coupons','Reports'];
  const active = location.pathname.split('/').at(-1);
  document.querySelector('[data-admin-sidebar]').innerHTML = `<a class="wordmark" href="${href('index.html')}">${escapeHTML(config.storeName)}</a><p class="field-hint">Admin Atelier · Foundation preview</p><nav aria-label="Admin navigation">${sections.map(title=>`<a href="${title.toLowerCase()}.html" ${active === `${title.toLowerCase()}.html` ? 'aria-current="page"' : ''}>${title}</a>`).join('')}</nav>`;
}
