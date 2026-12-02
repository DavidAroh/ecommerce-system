import { initUI, href, escapeHTML as e, signOutButton } from "./ui.js";
import { signedIn } from "./live-ui.js";
import { api } from "./api.js";
export async function initSellerShell() {
  initUI();
  const me = await signedIn(["seller"]);
  if (!me) return null;
  await api("/seller/profile");
  const sidebar = document.querySelector("[data-seller-sidebar]");
  sidebar.innerHTML =
    '<a class="admin-brand" href="' +
    href("index.html") +
    '">RSU Marketplace</a><span class="badge">Approved seller</span><nav aria-label="Seller portal"><a href="' +
    href("seller/listings.html") +
    '">Inventory &amp; settings</a><a href="' +
    href("seller/listings.html#add-book") +
    '">Add a book</a><a href="' +
    href("seller/orders.html") +
    '">Orders</a><a href="' +
    href("group-orders.html#manage-groups") +
    '">Group batches</a><a href="' +
    href("products.html?seller_id=" + me.id) +
    '">Public storefront</a><a href="' +
    href("account.html#notifications") +
    '">Notifications</a><a href="' +
    href("hub-custodian.html") +
    '">Collection desk</a><a href="' +
    href("account.html") +
    '">My account</a></nav>';
  document.querySelector("[data-seller-topbar]").innerHTML =
    "<strong>" +
    e(me.full_name) +
    '</strong><div class="portal-actions"><a class="btn btn--secondary" href="' +
    href("index.html") +
    '">Marketplace</a>' +
    signOutButton +
    "</div>";
  return me;
}
