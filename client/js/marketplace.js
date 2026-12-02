import { initUI, toast, updateCartCount } from "./ui.js";
import { api } from "./api.js";
import { getUser, redirectToLogin } from "./auth.js";
export function initMarketplace() {
  initUI();
  if (getUser())
    api("/cart", { redirect401: false })
      .then((cart) => updateCartCount(cart.count))
      .catch(() => {});
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-add-book]");
    if (!button) return;
    if (!getUser()) {
      redirectToLogin();
      return;
    }
    button.disabled = true;
    try {
      const cart = await api("/cart/items", {
        method: "POST",
        body: {
          book_id: button.dataset.addBook,
          quantity: Number(button.dataset.quantity) || 1,
        },
      });
      updateCartCount(cart.count);
      toast("Book added to cart.");
    } catch (error) {
      toast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
}
