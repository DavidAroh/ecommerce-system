import { api } from "./api.js";
import { isLoggedIn } from "./auth.js";

// FR-11–FR-15: transport foundation; server cart implementation is milestone 4.
function publish(cart) {
  const count = (cart?.items ?? []).reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0,
  );
  window.dispatchEvent(new CustomEvent("cart:changed", { detail: { count } }));
  return cart;
}
export async function getCart() {
  if (!isLoggedIn()) return publish({ items: [] });
  return publish(await api("/cart"));
}
async function mutate(path, method, body) {
  await api(path, { method, body });
  return getCart();
}
export const addItem = (productId, quantity = 1) =>
  mutate("/cart/items", "POST", { product_id: productId, quantity });
export const updateItem = (id, quantity) =>
  mutate(`/cart/items/${encodeURIComponent(id)}`, "PUT", { quantity });
export const removeItem = (id) =>
  mutate(`/cart/items/${encodeURIComponent(id)}`, "DELETE");
