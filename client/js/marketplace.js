import { initUI, updateCartCount, toast } from "./ui.js";
import { findBook } from "./catalog-data.js";
import { readCart, writeCart } from "./preview-state.js";

export function initMarketplace() {
  initUI();
  updateCartCount(readCart().reduce((sum, item) => sum + item.quantity, 0));
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add-book]");
    if (!button) return;
    const book = findBook(button.dataset.addBook);
    if (!book) return;
    const cart = readCart();
    const item = cart.find((row) => row.id === book.id);
    const desired = Number(button.dataset.quantity) || 1;
    if ((item?.quantity || 0) + desired > book.stock) {
      toast("The sample quantity exceeds the available copies.", "error");
      return;
    }
    if (item) item.quantity += desired;
    else cart.push({ id: book.id, quantity: desired });
    try {
      writeCart(cart);
      toast("Sample book added to your preview cart.");
    } catch {
      toast(
        "Browser storage is unavailable. The preview cart could not be saved.",
        "error",
      );
    }
  });
  document.querySelectorAll("[data-preview-form]").forEach((form) =>
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      toast(
        form.dataset.previewForm ||
          "Form checked. This service is not connected in the design preview.",
      );
    }),
  );
  document
    .querySelectorAll("[data-preview-form]")
    .forEach((form) => (form.inert = false));
}
