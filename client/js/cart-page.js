import { initMarketplace } from "./marketplace.js";
import { readCart, writeCart, cartLines, cartTotal } from "./preview-state.js";
import {
  imageURL,
  quantityControl,
  sellerLine,
  summaryRows,
} from "./book-components.js";
import { escapeHTML as e, href, icon, money, toast } from "./ui.js";
initMarketplace();
const host = document.querySelector("[data-cart-items]");
function render() {
  const cart = readCart();
  const lines = cartLines(cart);
  const empty = !lines.length;
  document.querySelector("[data-cart-layout]").hidden = empty;
  const emptyHost = document.querySelector("[data-cart-empty]");
  emptyHost.hidden = !empty;
  if (empty) {
    emptyHost.innerHTML = `<section class="empty-state">${icon("bag")}<h2>Your Academic Cart Is Empty</h2><p>Browse the sample catalogue and add a course book to explore the redesigned shopping flow.</p><a class="btn btn--primary" href="${href("products.html")}">Find Course Books</a></section>`;
    return;
  }
  const groups = Map.groupBy(lines, (item) => item.book.seller);
  host.innerHTML = [...groups]
    .map(
      ([, items]) =>
        `<section class="panel cart-group">${sellerLine(items[0].book)}${items.map((item) => `<article class="cart-item"><a href="${href(`product.html?id=${item.id}`)}"><img src="${imageURL(item.book)}" alt="Sample cover for ${e(item.book.title)}" width="68" height="92"></a><div class="grow"><span class="badge">${e(item.book.course)}</span><h3 class="mt-24" style="margin-top:10px"><a href="${href(`product.html?id=${item.id}`)}">${e(item.book.title)} (Sample)</a></h3><p class="muted">${e(item.book.edition)} · ${e(item.book.format)} · ${e(item.book.condition)}</p>${quantityControl(item.id, item.quantity)}</div><div class="stack-sm"><strong class="price">${money(item.total)}</strong><button class="remove-item" data-remove="${item.id}" aria-label="Remove ${e(item.book.title)}">Remove</button></div></article>`).join("")}<div class="notice">${icon("pin")}<p>Collection arrangements will be confirmed when seller and pickup services are connected.</p></div></section>`,
    )
    .join("");
  host.querySelectorAll("[data-quantity]").forEach((button) => {
    const item = lines.find((line) => line.id === button.dataset.quantity);
    button.disabled =
      button.dataset.delta === "-1"
        ? item.quantity <= 1
        : item.quantity >= item.book.stock;
  });
  document.querySelector("[data-cart-summary]").innerHTML = summaryRows(
    cartTotal(cart),
  );
}
host.addEventListener("click", (event) => {
  const remove = event.target.closest("[data-remove]");
  const button = event.target.closest("[data-quantity]");
  if (!remove && !button) return;
  let cart = readCart();
  if (remove) cart = cart.filter((item) => item.id !== remove.dataset.remove);
  if (button) {
    const item = cart.find((row) => row.id === button.dataset.quantity);
    if (item) item.quantity += Number(button.dataset.delta);
  }
  try {
    writeCart(cart);
    render();
    if (button)
      host
        .querySelector(
          `[data-quantity="${button.dataset.quantity}"][data-delta="${button.dataset.delta}"]`,
        )
        ?.focus({ preventScroll: true });
    if (remove) toast("Sample book removed from the cart.");
  } catch {
    toast("The preview cart could not be saved in this browser.", "error");
  }
});
render();
