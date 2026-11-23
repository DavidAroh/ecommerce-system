import { config } from './config.js';

const root = new URL('../', import.meta.url);
export const href = path => new URL(path, root).href;
export const money = amount => new Intl.NumberFormat(config.locale, { style: 'currency', currency: config.currency, maximumFractionDigits: 2 }).format(amount);
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  texture: '<path d="m3 9 6-6M3 15 15 3M3 21 21 3M9 21 21 9M15 21l6-6"/>'
};
export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`;
}

// NFR-UX / NFR-A11Y: shared chrome, native controls, keyboard focus and live feedback.
export function renderHeader() {
  const target = document.querySelector('[data-header]');
  if (!target) return;
  const nav = [['Shop','products.html'],['New Arrivals','products.html?sort=newest'],['Categories','index.html#categories']];
  target.innerHTML = `<div class="header-inner"><a class="wordmark" href="${href('index.html')}">${escapeHTML(config.storeName)}</a>
    <nav class="desktop-nav" aria-label="Main navigation">${nav.map(([label,path]) => `<a href="${href(path)}">${label}</a>`).join('')}
      <button class="nav-placeholder" data-pending="Editorial">Editorial</button><button class="nav-placeholder" data-pending="About">About</button></nav>
    <div class="header-actions"><button class="icon-button" aria-label="Search catalog" data-open-search>${icon('search')}</button>
      <a class="icon-button wishlist-link" href="${href('account.html#wishlist')}" aria-label="Saved wishlist">${icon('heart')}</a>
      <a class="icon-button" href="${href('cart.html')}" aria-label="Shopping bag"><span>${icon('bag')}</span><span class="cart-count" data-cart-count hidden>0</span></a>
      <a class="icon-button account-link" href="${href('account.html')}" aria-label="Customer account">${icon('user')}</a>
      <button class="icon-button mobile-menu-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="mobile-nav">${icon('menu')}</button></div></div>
    <nav class="mobile-nav" id="mobile-nav" aria-label="Mobile navigation" hidden>${nav.map(([label,path]) => `<a href="${href(path)}">${label}</a>`).join('')}<a href="${href('login.html')}">Sign in</a></nav>`;
  const toggle = target.querySelector('.mobile-menu-toggle');
  const mobileNav = target.querySelector('#mobile-nav');
  function closeMenu() { mobileNav.hidden = true; toggle.setAttribute('aria-expanded','false'); }
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open)); mobileNav.hidden = open;
  });
  target.addEventListener('keydown', event => { if (event.key === 'Escape') { closeMenu(); toggle.focus(); } });
  mobileNav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  window.addEventListener('cart:changed', event => {
    const count = target.querySelector('[data-cart-count]');
    const value = Math.max(0, Math.trunc(Number(event.detail?.count) || 0));
    count.textContent = String(value); count.hidden = !value;
  });
  target.querySelector('[data-open-search]').addEventListener('click', openSearch);
}

function openSearch() {
  const dialog = document.createElement('dialog');
  dialog.className = 'search-dialog';
  dialog.innerHTML = `<form action="${href('products.html')}" method="get"><div class="dialog-heading"><h2>Search the collection</h2><button type="button" class="icon-button" aria-label="Close search">${icon('close')}</button></div><label for="catalog-search">What are you looking for?</label><div class="search-field"><input id="catalog-search" name="search" type="search" placeholder="Ceramics, leather, objects…" maxlength="100" required><button class="btn btn--primary" type="submit">Search</button></div><p class="field-hint">Catalog search will be connected in milestone 3.</p></form>`;
  document.body.append(dialog);
  dialog.querySelector('button[type=button]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
}

export function renderFooter() {
  const target = document.querySelector('[data-footer]');
  if (!target) return;
  const columns = [
    ['Shop', [['New Arrivals','products.html?sort=newest'],['Best Sellers','products.html?sort=popularity'],['Apparel','products.html?category=10000000-0000-4000-8000-000000000001'],['Living','products.html?category=10000000-0000-4000-8000-000000000002'],['Objects','products.html?category=10000000-0000-4000-8000-000000000003']]],
    ['Support', [['Shipping & Delivery',null],['Order Status','account.html#orders'],['Returns & Exchanges',null],['FAQs',null],['Contact Us',null]]],
    ['Account', [['My Profile','account.html'],['Order History','account.html#orders'],['Saved Addresses','account.html#addresses'],['Wishlist','account.html#wishlist']]]
  ];
  target.innerHTML = `<div class="footer-inner"><div class="footer-grid"><div class="footer-brand"><a class="wordmark" href="${href('index.html')}">${escapeHTML(config.storeName)}</a><p>A curated house of timeless silhouettes, tactile essentials, and artisanal craftsmanship. Made for unhurried living and deliberate choices.</p><div class="currency-note"><span>Currency</span><strong>₦ NGN</strong></div></div>${columns.map(([title,links]) => `<div class="footer-column"><h2>${title}</h2><ul>${links.map(([label,path]) => `<li>${path ? `<a href="${href(path)}">${label}</a>` : `<button class="text-button" data-pending="${escapeHTML(label)}">${label}</button>`}</li>`).join('')}</ul></div>`).join('')}</div>
    <div class="footer-bottom"><p>© ${new Date().getFullYear()} ${escapeHTML(config.storeName)}. All rights reserved.</p><div><button class="text-button" data-pending="Privacy Policy">Privacy Policy</button><span aria-hidden="true">·</span><button class="text-button" data-pending="Terms of Service">Terms of Service</button></div></div><p class="milestone-note">Milestone 1 preview. Sample merchandising and imagery from the supplied Stitch design. Shopping and account features are not connected yet.</p></div>`;
}

export function toast(message, type = 'info') {
  let region = document.querySelector('[data-toasts]');
  if (!region) { region = document.createElement('div'); region.className = 'toast-region'; region.dataset.toasts = ''; region.setAttribute('aria-live','polite'); document.body.append(region); }
  const element = document.createElement('div'); element.className = `toast ${type === 'error' ? 'toast--error' : ''}`;
  const text = document.createElement('p'); text.textContent = message;
  const close = document.createElement('button'); close.className = 'icon-button'; close.setAttribute('aria-label','Dismiss notification'); close.innerHTML = icon('close');
  close.addEventListener('click', () => element.remove()); element.append(text,close); region.append(element);
  setTimeout(() => element.remove(),8000);
}
export function renderState(target, { kind = 'empty', title, message, retry } = {}) {
  target.replaceChildren(); target.classList.add('state-host'); target.setAttribute('aria-busy',String(kind === 'loading'));
  const box = document.createElement('div'); box.className = `empty-state state--${kind}`; box.setAttribute('role',kind === 'error' ? 'alert' : 'status');
  const heading = document.createElement('h2'); heading.textContent = title || (kind === 'loading' ? 'Loading…' : 'Nothing here yet');
  const paragraph = document.createElement('p'); paragraph.textContent = message || '';
  box.append(heading,paragraph);
  if (retry) { const button = document.createElement('button'); button.className = 'btn btn--secondary'; button.textContent = 'Try again'; button.addEventListener('click',retry); box.append(button); }
  target.append(box);
}
export function setFieldError(input, message = '') {
  const id = `${input.id}-error`;
  let node = document.getElementById(id);
  if (!node) { node = document.createElement('p'); node.id = id; node.className = 'field-error'; input.insertAdjacentElement('afterend',node); }
  node.textContent = message; input.setAttribute('aria-invalid',String(Boolean(message)));
  const described = new Set((input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
  described.add(id); input.setAttribute('aria-describedby',[...described].join(' '));
}

export function initUI() {
  document.querySelectorAll('[data-store-name]').forEach(node => { node.textContent = config.storeName; });
  renderHeader(); renderFooter();
  document.addEventListener('click', event => {
    const pending = event.target.closest('[data-pending]');
    if (pending) toast(`${pending.dataset.pending} is shown in the design reference and is not connected in this milestone.`);
  });
  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement && !event.target.dataset.fallback) {
      event.target.dataset.fallback = 'true'; event.target.src = href('assets/images/placeholder.svg');
    }
  },true);
}
