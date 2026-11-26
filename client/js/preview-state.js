import { findBook } from "./catalog-data.js";

const cartKey = "rsu.preview.cart.v1";
const orderKey = "rsu.preview.order.v1";
const initialCart = [
  { id: "applied-fluid-mechanics", quantity: 1 },
  { id: "constitutional-law", quantity: 1 },
];
export function normalizeCart(value) {
  if (!Array.isArray(value)) return [];
  const items = new Map();
  for (const row of value) {
    const book = findBook(row?.id);
    if (!book || !Number.isSafeInteger(row.quantity) || row.quantity < 1)
      continue;
    items.set(book.id, {
      id: book.id,
      quantity: Math.min(
        book.stock,
        (items.get(book.id)?.quantity || 0) + row.quantity,
      ),
    });
  }
  return [...items.values()];
}
export function readCart() {
  try {
    const value = localStorage.getItem(cartKey);
    return value === null
      ? initialCart.map((item) => ({ ...item }))
      : normalizeCart(JSON.parse(value));
  } catch {
    return initialCart.map((item) => ({ ...item }));
  }
}
export function writeCart(value) {
  const cart = normalizeCart(value);
  localStorage.setItem(cartKey, JSON.stringify(cart));
  window.dispatchEvent(
    new CustomEvent("cart:changed", {
      detail: { count: cart.reduce((sum, item) => sum + item.quantity, 0) },
    }),
  );
  return cart;
}
export function cartLines(cart = readCart()) {
  return normalizeCart(cart).map((item) => ({
    ...item,
    book: findBook(item.id),
    total: findBook(item.id).price * item.quantity,
  }));
}
export const cartTotal = (cart) =>
  cartLines(cart).reduce((sum, item) => sum + item.total, 0);
// Store only sample item IDs and quantities. Contact details never enter preview storage.
export function savePreviewOrder(cart, collection) {
  const order = {
    reference: `RSU-DEMO-${Date.now().toString(36).toUpperCase()}`,
    items: normalizeCart(cart),
    collection: collection === "seller" ? "seller" : "campus",
    createdAt: new Date().toISOString(),
    payment: "not_started",
  };
  sessionStorage.setItem(orderKey, JSON.stringify(order));
  return order;
}
export function readPreviewOrder() {
  try {
    const order = JSON.parse(sessionStorage.getItem(orderKey));
    if (
      !order ||
      !/^RSU-DEMO-[A-Z0-9]+$/.test(order.reference) ||
      !Array.isArray(order.items)
    )
      return null;
    return {
      ...order,
      items: normalizeCart(order.items),
      payment: "not_started",
      collection: order.collection === "seller" ? "seller" : "campus",
    };
  } catch {
    return null;
  }
}
