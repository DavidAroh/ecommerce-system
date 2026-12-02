import { api } from "./api.js";
import { getCart, updateItem, removeItem } from "./cart.js";
import { money } from "./ui.js";
import {
  setupLiveUI,
  signedIn,
  e,
  href,
  toast,
  errorState,
} from "./live-ui.js";
setupLiveUI();
if (await signedIn()) {
  const host = document.querySelector("[data-cart-items]"),
    summary = document.querySelector("[data-cart-summary]");
  async function render() {
    const cart = await getCart();
    host.innerHTML =
      cart.items
        .map(
          (item) =>
            '<article class="panel" data-cart-row="' +
            item.id +
            '"><div class="row"><img src="' +
            e(item.image_url || href("assets/images/placeholder.svg")) +
            '" alt="" width="65" height="90"><div class="grow"><h2>' +
            e(item.title || "Unavailable book") +
            "</h2><p>" +
            e(item.seller_name || "") +
            "</p><p>" +
            money(item.price || 0) +
            '</p></div></div><label class="field">Quantity<input type="number" data-quantity="' +
            item.id +
            '" min="1" max="' +
            Math.min(item.stock_qty || 1, 100) +
            '" value="' +
            item.quantity +
            '"></label><button class="text-button" data-remove="' +
            item.id +
            '">Remove</button>' +
            (!item.quantity_available
              ? '<p role="alert">This item is unavailable or its quantity exceeds current stock.</p>'
              : "") +
            "</article>",
        )
        .join("") ||
      '<h2>Your cart is empty</h2><a href="products.html">Browse books</a>';
    summary.innerHTML =
      "<p>Book subtotal: " +
      money(cart.subtotal) +
      "</p><h2>Total: " +
      money(cart.total) +
      '</h2><p>Place a separate order for each seller. Final stock and prices are checked at checkout.</p><a class="btn btn--primary" href="checkout.html" ' +
      (!cart.can_checkout ? 'aria-disabled="true" tabindex="-1"' : "") +
      ">Continue to checkout</a>";
    document
      .querySelectorAll('[data-cart-layout] a[href="checkout.html"]')
      .forEach((a) => {
        if (!cart.can_checkout) a.onclick = (event) => event.preventDefault();
      });
    document.querySelector("[data-cart-empty]").hidden = true;
    host.querySelectorAll("[data-remove]").forEach(
      (button) =>
        (button.onclick = async () => {
          button.disabled = true;
          try {
            await removeItem(button.dataset.remove);
            await render();
          } catch (error) {
            toast(error.message, "error");
            button.disabled = false;
          }
        }),
    );
    host.querySelectorAll("[data-quantity]").forEach(
      (input) =>
        (input.onchange = async () => {
          input.disabled = true;
          try {
            await updateItem(input.dataset.quantity, Number(input.value));
            await render();
          } catch (error) {
            toast(error.message, "error");
            await render();
          }
        }),
    );
  }
  try {
    await render();
  } catch (error) {
    errorState(host, error);
  }
}
