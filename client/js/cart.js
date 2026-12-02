import { api } from "./api.js";
function publish(cart) {
  window.dispatchEvent(
    new CustomEvent("cart:changed", { detail: { count: cart.count || 0 } }),
  );
  return cart;
}
export const getCart = async () => publish(await api("/cart"));
export const addItem = async (book_id, quantity = 1) =>
  publish(
    await api("/cart/items", { method: "POST", body: { book_id, quantity } }),
  );
export const updateItem = async (id, quantity) =>
  publish(
    await api("/cart/items/" + encodeURIComponent(id), {
      method: "PATCH",
      body: { quantity },
    }),
  );
export const removeItem = async (id) =>
  publish(
    await api("/cart/items/" + encodeURIComponent(id), { method: "DELETE" }),
  );
