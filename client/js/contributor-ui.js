import { findBook } from "./catalog-data.js";
import { readCart, writeCart } from "./preview-state.js";

let messageTimer;

export function previewMessage(message) {
  let region = document.querySelector("[data-contributor-toast]");
  if (!region) {
    region = document.createElement("p");
    region.dataset.contributorToast = "";
    region.setAttribute("role", "status");
    document.body.append(region);
  }
  region.textContent = message;
  region.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => (region.hidden = true), 5000);
}

export function addPreviewBook(id, quantity = 1) {
  const book = findBook(id);
  if (!book || !Number.isSafeInteger(quantity) || quantity < 1) return false;
  const cart = readCart();
  const item = cart.find((row) => row.id === id);
  if ((item?.quantity || 0) + quantity > book.stock) {
    previewMessage("The sample quantity exceeds the available copies.");
    return false;
  }
  if (item) item.quantity += quantity;
  else cart.push({ id, quantity });
  try {
    writeCart(cart);
    previewMessage("Sample book added to the preview cart.");
    return true;
  } catch {
    previewMessage(
      "Browser storage is unavailable. The sample cart was not saved.",
    );
    return false;
  }
}

export function initContributorUI() {
  if (document.querySelector("[data-design-notice]")) return;
  const notice = document.createElement("aside");
  notice.dataset.designNotice = "";
  notice.id = "design-notice";
  notice.setAttribute("aria-label", "Design preview information");
  const text = document.createElement("p");
  text.textContent =
    "Design preview with fictional data. No real order, OTP, desk notification, escrow, payment release or official campus hub is provided here.";
  notice.append(text);
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Preview navigation");
  for (const [label, path] of [
    ["Home", "index.html"],
    ["Catalogue", "products.html"],
    ["Preview cart", "cart.html"],
    ["Account", "account.html"],
    ["Tracker 13", "page13.html"],
    ["Tracker 14", "page14.html"],
    ["Tracker 13 v2", "page13-v2.html"],
    ["Tracker 14 v2", "page14-v2.html"],
  ]) {
    const link = document.createElement("a");
    link.textContent = label;
    link.href = path;
    nav.append(link);
  }
  notice.append(nav);
  document.body.prepend(notice);

  const updateCount = () => {
    const count = readCart().reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll(".notif, [data-cart-count]").forEach((node) => {
      node.textContent = count;
      node.setAttribute("aria-label", `${count} sample cart items`);
    });
  };
  window.addEventListener("cart:changed", updateCount);
  window.addEventListener("storage", updateCount);
  updateCount();

  const headerSearch = document.querySelector('header input[type="search"]');
  headerSearch?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const target = new URL("products.html", location.href);
    target.searchParams.set("search", headerSearch.value.trim());
    location.assign(target.href);
  });

  document.querySelectorAll('a[href=""], a[href="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      previewMessage(
        "This link is a design placeholder. No service was contacted.",
      );
    });
  });
}
