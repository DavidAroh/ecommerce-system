import { api } from "./api.js";
import { setupLiveUI, signedIn, e, errorState } from "./live-ui.js";
import { renderOrder } from "./order-view.js";
setupLiveUI();
const host = document.querySelector("main");
host.innerHTML =
  '<h1>Verifying payment</h1><p role="status">Checking the provider response…</p>';
const me = await signedIn();
if (me)
  try {
    const params = new URLSearchParams(location.search);
    const pendingKey = "rsu.pending.checkout:" + me.id;
    const pending = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
    const ref = params.get("reference") || pending?.reference;
    const id = params.get("id");
    if (id) await renderOrder(host, id);
    else if (ref) {
      const result = await api(
        "/payments/" + encodeURIComponent(ref) + "/verify",
      );
      if (result.status === "paid" && result.order_id) {
        const attemptKey = "rsu.checkout.attempt.v2:" + me.id;
        const attempt = JSON.parse(
          sessionStorage.getItem(attemptKey) || "null",
        );
        if (attempt?.result?.reference === ref)
          sessionStorage.removeItem(attemptKey);
        if (pending?.reference === ref) sessionStorage.removeItem(pendingKey);
        location.replace("order-detail.html?id=" + result.order_id);
      } else {
        host.innerHTML =
          "<h1>Payment " +
          e(result.status) +
          "</h1><p>Your payment has not produced a confirmed order. " +
          e(result.provider_status || "") +
          '</p><button class="btn btn--primary" data-retry>Check payment again</button><a href="account.html">My account</a>';
        host.querySelector("[data-retry]").onclick = () => location.reload();
      }
    } else
      throw new Error(
        "No order or payment reference was provided. Open your order history.",
      );
  } catch (error) {
    errorState(host, error);
  }
