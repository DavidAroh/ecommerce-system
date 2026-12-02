import { api } from "./api.js";
import { money } from "./ui.js";
import { e, href, toast, handle, selectField, field } from "./live-ui.js";
export async function renderOrder(host, id, scope = "buyer") {
  const prefix = scope === "buyer" ? "" : scope + "/";
  const path = "/" + prefix + "orders/" + encodeURIComponent(id);
  const order = await api(path);
  document.title = "Order " + order.id.slice(0, 8) + " | RSU Marketplace";
  host.innerHTML =
    '<div class="page-heading"><h1>Order ' +
    e(order.id.slice(0, 8).toUpperCase()) +
    '</h1><a href="' +
    href(scope === "buyer" ? "account.html#orders" : scope + "/orders.html") +
    '">Back to orders</a></div><div class="two-column"><section class="panel"><h2>Books</h2>' +
    order.items
      .map(
        (item) =>
          "<article><h3>" +
          e(item.book_snapshot.title) +
          "</h3><p>" +
          e(item.book_snapshot.edition) +
          " · " +
          item.quantity +
          " × " +
          money(item.unit_price) +
          "</p></article>",
      )
      .join("") +
    "<h2>Total " +
    money(order.total) +
    "</h2><p>Payment: <strong>" +
    e(order.payment_status) +
    "</strong> · " +
    e(order.payment_method) +
    "</p><p>Collection: <strong>" +
    e(order.fulfilment_status) +
    "</strong></p><h3>Collection details</h3><p>" +
    e(order.fulfilment_snapshot.title) +
    "</p><p>" +
    e(order.fulfilment_snapshot.location) +
    "</p><p>" +
    e(order.fulfilment_snapshot.instructions) +
    "</p><p>Contact: " +
    e(order.contact_name) +
    '</p><button class="btn btn--secondary" data-print>Print receipt</button></section><section class="panel"><h2>Status history</h2><ol>' +
    order.events
      .map(
        (event) =>
          "<li>" +
          e(event.status) +
          " · " +
          e(new Date(event.created_at).toLocaleString()) +
          "</li>",
      )
      .join("") +
    "</ol><div data-actions></div><div data-issues></div></section></div>";
  host.querySelector("[data-print]").onclick = () => window.print();
  const actions = host.querySelector("[data-actions]");
  const terminal = ["collected", "cancelled", "rejected"].includes(
    order.fulfilment_status,
  );
  function action(label, suffix, method, body) {
    const button = document.createElement("button");
    button.className = "btn btn--secondary";
    button.textContent = label;
    button.onclick = async () => {
      if (!confirm(label + "?")) return;
      button.disabled = true;
      try {
        await api(path + suffix, { method, body });
        await renderOrder(host, id, scope);
      } catch (error) {
        toast(error.message, "error");
        button.disabled = false;
      }
    };
    actions.append(button);
  }
  if (!terminal) {
    if (scope === "buyer") action("Cancel order", "/cancel", "POST");
    else {
      if (order.fulfilment_status === "requested")
        action("Accept order", "/status", "PATCH", { status: "accepted" });
      if (order.fulfilment_status === "accepted")
        action("Mark ready for collection", "/status", "PATCH", {
          status: "ready",
        });
      if (order.fulfilment_status === "ready") {
        const form = document.createElement("form");
        form.innerHTML =
          '<label class="check"><input type="checkbox" name="payment_received">I have received the full collection payment</label><button class="btn btn--primary">Confirm collected</button>';
        handle(form, async (data) => {
          await api(path + "/collect", {
            method: "POST",
            body: { payment_received: data.get("payment_received") === "on" },
          });
          await renderOrder(host, id, scope);
        });
        actions.append(form);
      }
      action("Cancel order", "/status", "PATCH", { status: "cancelled" });
    }
  }
  if (scope === "buyer") {
    const issues = host.querySelector("[data-issues]");
    const existing = await api("/orders/" + id + "/issues");
    issues.innerHTML =
      "<h2>Order issues</h2>" +
      existing
        .map(
          (issue) =>
            "<p>" +
            e(issue.reason) +
            " — " +
            e(issue.status) +
            " · " +
            e(issue.resolution || issue.description) +
            "</p>",
        )
        .join("") +
      "<form data-issue-form>" +
      selectField("Reason", "reason", [
        ["wrong_book", "Wrong book"],
        ["damaged", "Damaged"],
        ["missing_pages", "Missing pages"],
        ["collection", "Collection"],
        ["other", "Other"],
      ]) +
      field("Describe the issue", "description") +
      '<button class="btn btn--secondary">Report issue</button></form>';
    handle(issues.querySelector("form"), async (data) => {
      await api("/orders/" + id + "/issues", {
        method: "POST",
        body: {
          reason: String(data.get("reason")),
          description: String(data.get("description")),
        },
      });
      toast("Issue submitted.");
      await renderOrder(host, id, scope);
    });
  }
  if (
    scope === "admin" &&
    ["paid", "refund_pending"].includes(order.payment_status)
  ) {
    const refund = document.createElement("form");
    refund.className = "panel";
    refund.innerHTML =
      "<h2>Full refund</h2>" +
      field("Reason", "reason") +
      '<label class="check"><input type="checkbox" name="returned">The physical books were returned and can be restored to stock</label><p>A cash refund records money already returned manually. A Paystack refund is a test-provider request, not instant completion.</p><button class="btn btn--secondary">Record / request full refund</button>';
    handle(refund, async (data) => {
      if (!confirm("Confirm full refund?")) return;
      const body = {
        reason: String(data.get("reason")),
        return_received: data.get("returned") === "on",
      };
      if (order.payment_method === "pay_on_collection")
        await api("/admin/orders/" + id + "/cash-refund", {
          method: "POST",
          body,
        });
      else if (order.payment_reference)
        await api("/admin/payments/" + order.payment_reference + "/refund", {
          method: "POST",
          body,
        });
      else throw new Error("No verified payment reference is available.");
      toast("Refund action recorded.");
      await renderOrder(host, id, scope);
    });
    host.append(refund);
  }
  return order;
}
