import { api } from "./api.js";
import { getUser, redirectToLogin } from "./auth.js";
import { initUI, toast } from "./ui.js";
export const previewMessage = (message) => toast(message);
export async function addPreviewBook(id, quantity = 1) {
  if (!getUser()) {
    redirectToLogin();
    return false;
  }
  try {
    const cart = await api("/cart/items", {
      method: "POST",
      body: { book_id: id, quantity },
    });
    window.dispatchEvent(
      new CustomEvent("cart:changed", { detail: { count: cart.count } }),
    );
    document
      .querySelectorAll(".notif")
      .forEach((n) => (n.textContent = cart.count));
    toast("Book added to your cart.");
    return true;
  } catch (error) {
    toast(error.message, "error");
    return false;
  }
}
export function initContributorUI() {
  initUI();
  const bar = document.createElement("aside");
  bar.dataset.designNotice = "";
  bar.innerHTML =
    '<nav aria-label="Marketplace"><a href="index.html">Home</a><a href="products.html">Catalogue</a><a href="cart.html">Cart</a><a href="account.html">My account</a><a href="seller/listings.html">Seller portal</a>' +
    (getUser()?.role === "admin"
      ? '<a href="admin/dashboard.html">Administration</a>'
      : "") +
    "</nav>";
  document.body.prepend(bar);
  const search = document.querySelector("header input[type=search]");
  search?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      location.assign(
        "products.html?search=" + encodeURIComponent(search.value.trim()),
      );
    }
  });
  document.querySelectorAll('a[href=""],a[href="#"]').forEach((a) => {
    a.href = "account.html";
  });
  if (getUser())
    api("/cart", { redirect401: false })
      .then((cart) => {
        document
          .querySelectorAll(".notif")
          .forEach((n) => (n.textContent = cart.count));
        window.dispatchEvent(
          new CustomEvent("cart:changed", { detail: { count: cart.count } }),
        );
      })
      .catch(() => {});
}
