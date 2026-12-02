import { setupLiveUI, signedIn, errorState } from "./live-ui.js";
import { renderOrder } from "./order-view.js";
setupLiveUI();
const host = document.querySelector("main");
host.innerHTML = '<p role="status">Loading order…</p>';
const me = await signedIn();
if (me)
  try {
    const id = new URLSearchParams(location.search).get("id");
    if (!id) throw new Error("Choose an order from your account.");
    await renderOrder(host, id);
    const key = "rsu.checkout.attempt.v2:" + me.id;
    const attempt = JSON.parse(sessionStorage.getItem(key) || "null");
    if (attempt?.result?.order_id === id) sessionStorage.removeItem(key);
  } catch (error) {
    errorState(host, error);
  }
