import { getUser, logout } from "./auth.js";
import { config } from "./config.js";

const root = new URL("../", import.meta.url);
export const href = (path) => new URL(path, root).href;
export const money = (amount) =>
  new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const paths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  book: '<path d="M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1Zm0 0v15"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  shield:
    '<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  filter:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/><circle cx="8" cy="18" r="2" fill="white"/>',
  science:
    '<path d="M9 3h6m-5 0v6L4 19a1.5 1.5 0 0 0 1 2h14a1.5 1.5 0 0 0 1-2L14 9V3M7 15h10"/>',
  law: '<path d="m8 4 12 12M7 3l5 5-5 5-5-5 5-5Zm9 9 5 5-5 5-5-5 5-5ZM2 21h9"/>',
  engineering:
    '<path d="m14 5 5-3v6l-6 6-3-3 4-6ZM10 11l-7 7a2 2 0 0 0 3 3l7-7"/>',
  medical:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 5V2h8v3m-4 5v6m-3-3h6"/>',
  chart: '<path d="M3 3v18h18M7 16v-4m5 4V8m5 8V5"/>',
  building: '<path d="m3 8 9-6 9 6H3Zm2 2v9m7-9v9m7-9v9M2 22h20"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  receipt:
    '<path d="M5 2v20l3-2 4 2 4-2 3 2V2l-3 2-4-2-4 2-3-2Zm3 6h8m-8 4h8m-8 4h5"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  settings:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/><circle cx="10" cy="18" r="2" fill="white"/>',
};
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.book}</svg>`;
export const signOutButton =
  '<button class="btn btn--secondary sign-out" type="button" data-logout>Sign out</button>';

export function renderHeader() {
  const target = document.querySelector("[data-header]");
  if (!target) return;
  const current = location.pathname.split("/").at(-1) || "index.html";
  const nav = [
    ["Browse", "products.html"],
    ["Departments", "index.html#departments"],
    ["Lecturers", "index.html#lecturers"],
    ["Sell materials", "register.html?role=seller"],
  ];
  const me = getUser();
  if (me) nav[3][1] = "account.html#seller";
  if (me?.role === "seller") {
    nav[3] = ["Seller portal", "seller/listings.html"];
  }
  if (me?.role === "admin")
    nav.push(["Administration", "admin/dashboard.html"]);
  nav.push(me ? ["My account", "account.html"] : ["Sign in", "login.html"]);
  const links = nav
    .map(
      ([label, path]) =>
        `<a href="${href(path)}" ${current === path ? 'aria-current="page"' : ""}>${escapeHTML(label)}</a>`,
    )
    .join("");
  const search = target.hasAttribute("data-no-header-search")
    ? ""
    : `<form class="header-search" action="${href("products.html")}" role="search"><label class="sr-only" for="header-query">Search academic books</label>${icon("search")}<input id="header-query" name="search" type="search" maxlength="100" placeholder="Search books or course codes…"></form>`;
  target.innerHTML = `<div class="header-inner"><a class="wordmark" href="${href("index.html")}">${escapeHTML(config.storeName)}<span class="brand-sub"><b>Peer Exchange</b><span>Campus Edition</span></span></a>${search}<nav class="desktop-nav" aria-label="Main navigation">${links}</nav><div class="header-actions"><a class="icon-button" href="${href("cart.html")}" aria-label="Cart">${icon("bag")}<span class="cart-count" data-cart-count aria-hidden="true" hidden>0</span></a>${me ? signOutButton : ""}<button class="icon-button mobile-menu-toggle" type="button" aria-label="Navigation" aria-expanded="false" aria-controls="mobile-nav">${icon("menu")}</button></div></div><nav class="mobile-nav" id="mobile-nav" aria-label="Mobile navigation" hidden>${links}</nav>`;
  const toggle = target.querySelector(".mobile-menu-toggle");
  const mobile = target.querySelector("#mobile-nav");
  const close = () => {
    mobile.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    mobile.hidden = open;
    toggle.setAttribute("aria-expanded", String(!open));
  });
  target.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mobile.hidden) {
      close();
      toggle.focus();
    }
  });
  mobile.addEventListener("click", (event) => {
    if (event.target.closest("a")) close();
  });
  window.addEventListener("cart:changed", (event) =>
    updateCartCount(event.detail?.count),
  );
}
export function updateCartCount(value) {
  const node = document.querySelector("[data-cart-count]");
  if (!node) return;
  const count = Math.max(0, Math.trunc(Number(value) || 0));
  node.textContent = count;
  node.hidden = !count;
  node.parentElement.setAttribute(
    "aria-label",
    count ? `Cart, ${count} ${count === 1 ? "book" : "books"}` : "Cart",
  );
}
export function renderFooter() {
  const target = document.querySelector("[data-footer]");
  if (!target) return;
  const columns = [
    [
      "Academic departments",
      [
        ["Engineering", "products.html?department=engineering"],
        ["Medical Sciences", "products.html?department=medicine"],
        ["Law", "products.html?department=law"],
        ["Management Sciences", "products.html?department=management"],
        ["Science", "products.html?department=science"],
      ],
    ],
    [
      "Course materials",
      [
        ["Prescribed textbooks", "products.html"],
        ["Lecturer monographs", "products.html?format=Spiral%20Bound"],
        ["Laboratory manuals", "products.html?search=laboratory"],
        ["Course reading lists", "index.html#departments"],
        ["Group orders", "group-orders.html"],
      ],
    ],
    [
      "Student support",
      [
        ["How it works", "index.html#how-it-works"],
        ["Book condition guide", "index.html#faq"],
        ["My orders", "account.html#orders"],
        ["Frequently asked questions", "index.html#faq"],
      ],
    ],
    [
      "Lecturer access",
      [
        ["Seller registration", "register.html?role=seller"],
        ["Book submission", "index.html#lecturers"],
        ["Sign in", "login.html"],
      ],
    ],
    [
      "Marketplace",
      [
        ["Browse catalogue", "products.html"],
        ["Student account", "account.html"],
        ["Project information", "index.html#about"],
        ["Administration", "admin/dashboard.html"],
        ["Hub custodian preview", "hub-custodian.html"],
        ["Course rep preview", "course_rep_notification.html"],
      ],
    ],
  ];
  target.innerHTML = `<div class="container"><div class="footer-banner"><div class="row">${icon("pin")}<div><strong>Campus collection & book exchange</strong><p>Choose an available collection option from your seller at checkout.</p></div></div><span class="badge badge--teal">Seller collection</span></div><div class="footer-grid">${columns.map(([title, links]) => `<div class="footer-column"><h2>${title}</h2>${links.map(([label, path]) => `<a href="${href(path)}">${label}</a>`).join("")}</div>`).join("")}</div><div class="footer-bottom" id="about"><p>A student project serving the RSU community. Not an official university service.</p><p>© ${new Date().getFullYear()} RSU Academic Book Marketplace · Port Harcourt, Nigeria</p></div></div>`;
}
export function toast(message, type = "info") {
  let region = document.querySelector("[data-toasts]");
  if (!region) {
    region = document.createElement("div");
    region.className = "toast-region";
    region.dataset.toasts = "";
    region.setAttribute("aria-live", "polite");
    document.body.append(region);
  }
  const item = document.createElement("div");
  item.className = `toast ${type === "error" ? "toast--error" : ""}`;
  const p = document.createElement("p");
  p.textContent = message;
  const close = document.createElement("button");
  close.className = "icon-button";
  close.setAttribute("aria-label", "Dismiss notification");
  close.innerHTML = icon("close");
  close.addEventListener("click", () => item.remove());
  item.append(p, close);
  region.append(item);
  setTimeout(() => item.remove(), 7000);
}
export function setFieldError(input, message = "") {
  const id = `${input.id}-error`;
  let node = document.getElementById(id);
  if (!node) {
    node = document.createElement("p");
    node.id = id;
    node.className = "field-error";
    input.insertAdjacentElement("afterend", node);
  }
  node.textContent = message;
  input.setAttribute("aria-invalid", String(Boolean(message)));
  input.setAttribute("aria-describedby", id);
}
export function renderState(
  target,
  { kind = "empty", title = "Nothing here yet", message = "", retry } = {},
) {
  target.innerHTML = `<div class="empty-state" role="${kind === "error" ? "alert" : "status"}">${icon("book")}<h2>${escapeHTML(title)}</h2><p>${escapeHTML(message)}</p>${retry ? '<button class="btn btn--secondary" data-retry>Try again</button>' : ""}</div>`;
  if (retry)
    target.querySelector("[data-retry]").addEventListener("click", retry);
}
export function initUI() {
  document.querySelectorAll("[data-icon]").forEach((node) => {
    node.outerHTML = icon(node.dataset.icon);
  });
  renderHeader();
  renderFooter();
  const initialUser = getUser()?.id;
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && getUser()?.id !== initialUser) location.reload();
  });
  document.addEventListener("click", async (event) => {
    const control = event.target.closest("[data-logout]");
    if (control) {
      if (control.disabled) return;
      for (const button of document.querySelectorAll("[data-logout]")) {
        button.disabled = true;
        button.textContent = "Signing out…";
      }
      try {
        await logout();
      } catch {
        location.replace(href("login.html?signout=local"));
      }
      return;
    }
    const item = event.target.closest("[data-preview-action]");
    if (item)
      toast(
        item.dataset.previewAction ||
          "This action will be connected by the frontend team.",
      );
  });
  document.addEventListener(
    "error",
    (event) => {
      if (
        event.target instanceof HTMLImageElement &&
        !event.target.dataset.fallback
      ) {
        event.target.dataset.fallback = "true";
        event.target.src = href("assets/images/placeholder.svg");
      }
    },
    true,
  );
}
