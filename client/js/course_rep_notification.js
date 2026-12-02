import { api } from "./api.js";
import { setupLiveUI, signedIn, e, errorState, toast } from "./live-ui.js";
import { signOutButton } from "./ui.js";
setupLiveUI();
const main = document.querySelector("main");
main.innerHTML =
  '<h1>Notifications</h1><p role="status">Loading your notifications…</p>';
try {
  if (await signedIn()) {
    const side = document.querySelector("aside");
    if (side)
      side.innerHTML =
        '<nav aria-label="Workspace"><a href="account.html">My account</a><a href="course_rep_notification.html">Notifications</a><a href="seller/listings.html">Seller inventory</a><a href="hub-custodian.html">Collection desk</a></nav>';
    document.querySelector("header").innerHTML =
      '<a href="index.html">Marketplace</a><div class="portal-actions"><a href="account.html">My account</a>' +
      signOutButton +
      "</div>";
    const notes = await api("/notifications?limit=50");
    main.innerHTML =
      '<section class="panel"><h1>Account notifications</h1><p>Order and account updates for your signed-in account. Cohort broadcasts and SMS are not enabled for this release.</p>' +
      notes
        .map(
          (n) =>
            "<article><p>" +
            e(n.message) +
            "</p><small>" +
            e(new Date(n.created_at).toLocaleString()) +
            "</small>" +
            (!n.read_at
              ? '<button data-read="' + n.id + '">Mark read</button>'
              : "<span>Read</span>") +
            "</article>",
        )
        .join("") +
      (!notes.length ? "<p>No notifications yet.</p>" : "") +
      "</section>";
    main.querySelectorAll("[data-read]").forEach(
      (b) =>
        (b.onclick = async () => {
          try {
            await api("/notifications/" + b.dataset.read + "/read", {
              method: "PATCH",
            });
            b.textContent = "Read";
            b.disabled = true;
          } catch (error) {
            toast(error.message, "error");
          }
        }),
    );
  }
} catch (error) {
  errorState(main, error);
}
