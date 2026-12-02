import { api } from "./api.js";
import {
  signedIn,
  setupLiveUI,
  errorState,
  e,
  handle,
  field,
  toast,
  pager,
} from "./live-ui.js";
import { renderOrder } from "./order-view.js";
import { money, signOutButton } from "./ui.js";
setupLiveUI();
const main = document.querySelector("main");
main.innerHTML =
  '<h1>Collection desk</h1><p role="status">Loading authorized orders…</p>';
try {
  const me = await signedIn(["seller", "admin"]);
  if (me) {
    const scope = me.role === "admin" ? "admin" : "seller";
    const side = document.querySelector("aside");
    if (side)
      side.innerHTML =
        '<nav aria-label="Workspace"><a href="account.html">My account</a><a href="course_rep_notification.html">Notifications</a><a href="seller/listings.html">Seller inventory</a><a href="hub-custodian.html">Collection desk</a></nav>';
    document.querySelector("header").innerHTML =
      '<a href="index.html">Marketplace</a><div class="portal-actions"><a href="account.html">My account</a>' +
      signOutButton +
      "</div>";
    main.innerHTML =
      '<section class="panel"><h1>Collection desk</h1><p>Manage collection for orders you are authorized to handle. Confirm actual payment and handover explicitly.</p><form data-find>' +
      field("Full order ID", "id") +
      '<button class="btn btn--primary">Find order</button></form><h2>Ready for collection</h2><div data-orders></div><nav data-pages></nav></section><div data-detail></div>';
    async function list(page = 1) {
      const result = await api(
        "/" + scope + "/orders?status=ready&limit=10&page=" + page,
        { envelope: true },
      );
      main.querySelector("[data-orders]").innerHTML =
        result.data
          .map(
            (order) =>
              "<p>" +
              e(order.id) +
              " · " +
              money(order.total) +
              ' <button data-open="' +
              order.id +
              '">Open</button></p>',
          )
          .join("") || "<p>No orders ready for collection.</p>";
      main
        .querySelectorAll("[data-open]")
        .forEach(
          (b) =>
            (b.onclick = () =>
              renderOrder(
                main.querySelector("[data-detail]"),
                b.dataset.open,
                scope,
              ).catch((error) => toast(error.message, "error"))),
        );
      pager(main.querySelector("[data-pages]"), result.pagination, list);
    }
    handle(main.querySelector("form"), async (data) => {
      await renderOrder(
        main.querySelector("[data-detail]"),
        String(data.get("id")).trim(),
        scope,
      );
    });
    await list();
  }
} catch (error) {
  errorState(main, error);
}
