import { initSellerShell } from "./seller-shell.js";
import { renderOrder } from "./order-view.js";
import { errorState } from "./live-ui.js";
const main = document.querySelector("main");
main.innerHTML = '<p role="status">Loading order…</p>';
try {
  if (await initSellerShell()) {
    const id = new URLSearchParams(location.search).get("id");
    if (!id) throw new Error("Choose an order from seller order history.");
    await renderOrder(main, id, "seller");
  }
} catch (error) {
  errorState(main, error);
}
