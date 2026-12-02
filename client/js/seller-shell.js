import { href, escapeHTML as e, initUI } from "./ui.js";
import { sellerIcon } from "./seller-icons.js";
import { faculty } from "./seller-data.js";

const NAV = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: "grid",
    note: "The seller dashboard home is handled by another part of the project.",
  },
  {
    key: "listings",
    label: "Listings",
    icon: "book",
    path: "seller/listings.html",
  },
  {
    key: "add",
    label: "Add book",
    icon: "plus",
    path: "seller/listings.html#add-book",
  },
  {
    key: "orders",
    label: "Orders",
    icon: "receipt",
    path: "seller/orders.html",
  },
  {
    key: "storefront",
    label: "Storefront",
    icon: "store",
    note: "Storefront management is not part of this task.",
  },
  {
    key: "notifications",
    label: "Notifications",
    icon: "bell",
    badge: 3,
    note: "Notifications are not connected in this preview.",
  },
];

const navLink = (item, page) => {
  const current = item.key === page ? ' aria-current="page"' : "";
  const badge = item.badge
    ? `<span class="seller-nav-badge" aria-label="${item.badge} unread">${item.badge}</span>`
    : "";
  const target = item.path
    ? `href="${href(item.path)}"`
    : `href="#" data-preview-action="${e(item.note)}"`;
  return `<a ${target}${current}>${sellerIcon(item.icon)}<span>${item.label}</span>${badge}</a>`;
};

export function initSellerShell() {
  initUI();
  const page = document.querySelector("[data-seller-page]")?.dataset.sellerPage;

  const sidebar = document.querySelector("[data-seller-sidebar]");
  if (sidebar) {
    sidebar.innerHTML = `
      <a class="admin-brand" href="${href("index.html")}">
        <span class="department-icon">${sellerIcon("book")}</span>
        <span>RSU Portal<small>Faculty Exchange</small></span>
      </a>
      <span class="badge badge--teal">Faculty verified · ${e(faculty.session)}</span>
      <nav aria-label="Seller portal">${NAV.map((item) => navLink(item, page)).join("")}</nav>
      <div class="admin-sidebar-bottom">
        ${sellerIcon("shield")}<strong>Frontend preview</strong>
        <p>Mock data only. No authenticated session, escrow or notification service is connected.</p>
      </div>`;
  }

  const topbar = document.querySelector("[data-seller-topbar]");
  if (topbar) {
    topbar.innerHTML = `
      <div><strong>RSU Academic Book Marketplace</strong><span>Lecturer portal · ${e(faculty.department)}</span></div>
      <div class="seller-user">
        <a class="btn btn--secondary btn--small" href="${href("index.html")}">View marketplace</a>
        <span class="avatar" aria-hidden="true">${e(faculty.initials)}</span>
        <div><strong>${e(faculty.name)}</strong><small>${e(faculty.role)}</small></div>
      </div>`;
  }

  document.querySelectorAll("[data-seller-icon]").forEach((node) => {
    node.outerHTML = sellerIcon(node.dataset.sellerIcon);
  });

  // Placeholder nav links should show the toast (handled by ui.js) without jumping to the page top.
  document.addEventListener("click", (event) => {
    if (event.target.closest("a[data-preview-action]")) event.preventDefault();
  });
}
