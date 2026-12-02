import { api } from "./api.js";
import { initSellerShell } from "./seller-shell.js";
import { e, href, errorState, pager, handle } from "./live-ui.js";
import { money } from "./ui.js";
const main = document.querySelector("main");
try {
  if (await initSellerShell()) {
    main.innerHTML =
      '<h1>Seller orders</h1><form data-filter><label class="field">Collection state<select name="status"><option value="">All</option>' +
      ["requested", "accepted", "ready", "collected", "cancelled", "rejected"]
        .map((s) => "<option>" + s + "</option>")
        .join("") +
      '</select></label><button class="btn btn--secondary">Filter</button></form><div data-orders></div><nav data-pages aria-label="Seller order pages"></nav>';
    let status = "";
    async function load(page = 1) {
      const result = await api(
        "/seller/orders?limit=10&page=" +
          page +
          (status ? "&status=" + status : ""),
        { envelope: true },
      );
      main.querySelector("[data-orders]").innerHTML =
        result.data
          .map(
            (order) =>
              '<article class="panel"><a href="' +
              href("seller/order-detail.html?id=" + order.id) +
              '">Order ' +
              order.id.slice(0, 8) +
              "</a><p>" +
              money(order.total) +
              " · " +
              e(order.payment_status) +
              " · " +
              e(order.fulfilment_status) +
              "</p></article>",
          )
          .join("") || "<p>No matching orders.</p>";
      pager(main.querySelector("[data-pages]"), result.pagination, load);
    }
    handle(main.querySelector("form"), async (data) => {
      status = data.get("status");
      await load();
    });
    await load();
  }
} catch (error) {
  errorState(main, error);
}
