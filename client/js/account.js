import { api } from "./api.js";
import { logout } from "./auth.js";
import { money } from "./ui.js";
import {
  setupLiveUI,
  signedIn,
  e,
  href,
  handle,
  field,
  selectField,
  errorState,
  pager,
  toast,
} from "./live-ui.js";
setupLiveUI();
const host = document.querySelector("main");
host.innerHTML =
  '<h1>My account</h1><p role="status">Loading your account…</p>';
const me = await signedIn();
if (me)
  try {
    const [departments, addresses] = await Promise.all([
      api("/departments?limit=50"),
      api("/me/addresses"),
    ]);
    host.innerHTML =
      '<div class="page-heading"><h1>' +
      e(me.full_name) +
      '</h1><button class="btn btn--secondary" data-logout>Sign out</button></div><nav class="row wrap"><a href="#orders">Orders</a><a href="group-orders.html#my-groups">My groups</a><a href="#profile">Profile</a><a href="#wishlist">Saved books</a><a href="#notifications">Notifications</a><a href="#seller">Seller application</a>' +
      (me.role === "seller"
        ? '<a href="seller/listings.html">Seller portal</a><a href="hub-custodian.html">Collection desk</a>'
        : "") +
      (me.role === "admin"
        ? '<a href="admin/dashboard.html">Administration</a><a href="hub-custodian.html">Collection desk</a>'
        : "") +
      '</nav><div class="stack mt-24"><section id="orders" class="panel"><h2>My orders</h2><div data-orders></div><nav data-order-pages aria-label="Order history pages"></nav><div data-pending></div></section><section id="profile" class="panel"><h2>Profile</h2><form data-profile>' +
      field("Full name", "full_name", "text", me.full_name) +
      field("Phone", "phone", "tel", me.phone || "", false) +
      selectField(
        "Department",
        "department_id",
        [["", "Not selected"], ...departments.map((d) => [d.id, d.name])],
        me.department_id || "",
      ) +
      selectField(
        "Academic level",
        "academic_level",
        [
          ["", "Not selected"],
          ...[100, 200, 300, 400, 500, 600, 700].map((n) => [n, n + " Level"]),
        ],
        me.academic_level || "",
      ) +
      '<button class="btn btn--primary">Save profile</button></form><p>' +
      e(me.email) +
      " · " +
      e(me.role) +
      '</p><a href="forgot-password.html">Change password using email recovery</a></section><section id="wishlist" class="panel"><h2>Saved books</h2><div data-wishlist></div></section><section id="notifications" class="panel"><h2>Notifications</h2><div data-notifications></div></section><section id="addresses" class="panel"><h2>Saved addresses</h2><div data-addresses></div><form data-address-form>' +
      field("Street", "street") +
      field("City", "city") +
      field("State", "state") +
      field("Postal code", "postal_code", "text", "", false) +
      '<label class="check"><input name="is_default" type="checkbox">Default address</label><button class="btn btn--secondary">Save address</button></form></section><section id="seller" class="panel"><h2>Seller access</h2><div data-seller-application></div></section></div>';
    host.querySelector("[data-logout]").onclick = () =>
      logout().catch((error) => toast(error.message, "error"));
    async function loadOrders(page = 1) {
      const result = await api("/orders?page=" + page + "&limit=10", {
        envelope: true,
      });
      host.querySelector("[data-orders]").innerHTML =
        result.data
          .map(
            (order) =>
              '<article><a href="order-detail.html?id=' +
              order.id +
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
          .join("") ||
        '<p>No orders yet. <a href="products.html">Browse available books</a></p>';
      pager(
        host.querySelector("[data-order-pages]"),
        result.pagination,
        loadOrders,
      );
    }
    await loadOrders();
    const pendingKey = "rsu.pending.checkout:" + me.id;
    const pending = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
    if (pending) {
      host.querySelector("[data-pending]").innerHTML =
        '<h3>Pending online checkout</h3><a href="order-confirmation.html?reference=' +
        encodeURIComponent(pending.reference) +
        '">Verify payment</a><button class="text-button" data-cancel-reservation>Cancel reservation</button>';
      host.querySelector("[data-cancel-reservation]").onclick = async () => {
        try {
          await api("/checkouts/" + pending.id + "/cancel", { method: "POST" });
          sessionStorage.removeItem(pendingKey);
          sessionStorage.removeItem("rsu.checkout.attempt.v2:" + me.id);
          location.reload();
        } catch (error) {
          toast(error.message, "error");
        }
      };
    }
    handle(host.querySelector("[data-profile]"), async (data) => {
      await api("/me", {
        method: "PATCH",
        body: {
          full_name: String(data.get("full_name")),
          phone: data.get("phone") || null,
          department_id: data.get("department_id") || null,
          academic_level: data.get("academic_level")
            ? Number(data.get("academic_level"))
            : null,
        },
      });
      toast("Profile saved.");
    });
    async function saved() {
      const books = await api("/wishlist?limit=50");
      host.querySelector("[data-wishlist]").innerHTML =
        books
          .map(
            (book) =>
              '<article><a href="product.html?id=' +
              book.book_id +
              '">' +
              e(book.title || "Unavailable book") +
              '</a><button class="text-button" data-unsave="' +
              book.book_id +
              '">Remove</button></article>',
          )
          .join("") || "<p>No saved books.</p>";
      host.querySelectorAll("[data-unsave]").forEach(
        (button) =>
          (button.onclick = async () => {
            try {
              await api("/wishlist/" + button.dataset.unsave, {
                method: "DELETE",
              });
              await saved();
            } catch (error) {
              toast(error.message, "error");
            }
          }),
      );
    }
    await saved();
    const notes = await api("/notifications?limit=50");
    host.querySelector("[data-notifications]").innerHTML =
      notes
        .map(
          (note) =>
            "<article><p>" +
            e(note.message) +
            "</p><small>" +
            e(new Date(note.created_at).toLocaleString()) +
            "</small>" +
            (!note.read_at
              ? '<button class="text-button" data-read="' +
                note.id +
                '">Mark read</button>'
              : "<span> Read</span>") +
            "</article>",
        )
        .join("") || "<p>No notifications yet.</p>";
    host.querySelectorAll("[data-read]").forEach(
      (button) =>
        (button.onclick = async () => {
          try {
            await api("/notifications/" + button.dataset.read + "/read", {
              method: "PATCH",
            });
            button.textContent = "Read";
            button.disabled = true;
          } catch (error) {
            toast(error.message, "error");
          }
        }),
    );
    host.querySelector("[data-addresses]").innerHTML = addresses
      .map(
        (address) =>
          "<p>" +
          e(address.street) +
          ", " +
          e(address.city) +
          " · " +
          e(address.state) +
          ' <button class="text-button" data-delete-address="' +
          address.id +
          '">Remove</button></p>',
      )
      .join("");
    host.querySelectorAll("[data-delete-address]").forEach(
      (button) =>
        (button.onclick = async () => {
          try {
            await api("/me/addresses/" + button.dataset.deleteAddress, {
              method: "DELETE",
            });
            button.closest("p").remove();
          } catch (error) {
            toast(error.message, "error");
          }
        }),
    );
    handle(host.querySelector("[data-address-form]"), async (data) => {
      await api("/me/addresses", {
        method: "POST",
        body: {
          street: String(data.get("street")),
          city: String(data.get("city")),
          state: String(data.get("state")),
          postal_code: String(data.get("postal_code") || ""),
          is_default: data.get("is_default") === "on",
        },
      });
      location.reload();
    });
    const sellerHost = host.querySelector("[data-seller-application]");
    if (me.role === "seller")
      sellerHost.innerHTML =
        '<p>Your seller account is approved.</p><a class="btn btn--primary" href="seller/listings.html">Manage your books</a>';
    else if (me.role === "admin")
      sellerHost.innerHTML =
        '<a href="admin/users.html">Review seller applications</a>';
    else {
      const application = await api("/seller/application");
      sellerHost.innerHTML =
        (application
          ? "<p>Application: " +
            e(application.verification_status) +
            " · " +
            e(application.review_note || "") +
            "</p>"
          : "") +
        "<form data-apply>" +
        field("Public seller name", "display_name", "text", me.full_name) +
        field("About your books", "bio", "text", "", false) +
        selectField(
          "Department",
          "department_id",
          departments.map((d) => [d.id, d.name]),
        ) +
        field("Affiliation", "affiliation") +
        field(
          "Verification information for the administrator",
          "evidence_note",
        ) +
        '<button class="btn btn--primary">Submit seller request</button></form>';
      if (application?.verification_status === "pending")
        sellerHost.querySelector("form").hidden = true;
      handle(sellerHost.querySelector("form"), async (data) => {
        await api("/seller/applications", {
          method: "POST",
          body: Object.fromEntries(data),
        });
        location.reload();
      });
    }
  } catch (error) {
    errorState(host, error);
  }
