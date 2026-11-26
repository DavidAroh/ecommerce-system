import { initMarketplace } from "./marketplace.js";
import {
  readCart,
  cartLines,
  cartTotal,
  savePreviewOrder,
} from "./preview-state.js";
import { manifest, summaryRows } from "./book-components.js";
import { href, icon, toast } from "./ui.js";
initMarketplace();
const form = document.querySelector("[data-checkout-form]");
function render() {
  const cart = readCart();
  if (!cart.length) {
    form.hidden = true;
    const host = document.querySelector("[data-checkout-empty]");
    host.hidden = false;
    host.innerHTML = `<section class="empty-state">${icon("bag")}<h2>No Books to Review</h2><p>Add a sample book to the cart before exploring checkout.</p><a class="btn btn--primary" href="${href("products.html")}">Browse Books</a></section>`;
    return;
  }
  document.querySelector("[data-checkout-manifest]").innerHTML = manifest(
    cartLines(cart),
  );
  document.querySelector("[data-checkout-summary]").innerHTML = summaryRows(
    cartTotal(cart),
  );
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const cart = readCart();
  if (!cart.length) {
    render();
    return;
  }
  try {
    savePreviewOrder(cart, form.elements.collection.value);
    location.assign(href("order-confirmation.html"));
  } catch {
    toast(
      "Session storage is unavailable. The sample summary could not be saved.",
      "error",
    );
  }
});
render();
form.inert = false;
