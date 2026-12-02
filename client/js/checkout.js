import { api } from "./api.js";
import { money } from "./ui.js";
import {
  setupLiveUI,
  signedIn,
  handle,
  field,
  selectField,
  e,
  toast,
  errorState,
} from "./live-ui.js";
setupLiveUI();
const me = await signedIn();
const form = document.querySelector("[data-checkout-form]");
if (me) {
  form.innerHTML = '<p role="status">Loading checkout…</p>';
  form.inert = true;
  try {
    const [cart, caps] = await Promise.all([
      api("/cart"),
      api("/capabilities"),
    ]);
    if (!cart.items.length || !cart.can_checkout)
      throw new Error(
        "Your cart is empty or contains unavailable quantities. Return to the cart to review it.",
      );
    const sellers = [
      ...new Map(
        cart.items.map((item) => [item.seller_id, item.seller_name]),
      ).entries(),
    ];
    form.innerHTML =
      '<div class="two-column"><section class="panel"><h2>Contact and collection</h2>' +
      selectField("Order from seller", "seller", sellers) +
      field("Contact name", "name", "text", me.full_name) +
      field("Contact email", "email", "email", me.email) +
      field("Contact phone", "phone", "tel", me.phone || "") +
      "<div data-options></div>" +
      selectField(
        "Payment method",
        "payment_method",
        caps.payment_methods.map((method) => [
          method,
          method === "paystack" ? "Paystack test payment" : "Pay on collection",
        ]),
      ) +
      '<p>One seller per order. Other sellers’ books stay in your cart.</p></section><aside class="panel"><h2>Your order</h2><div data-summary></div><button class="btn btn--primary" type="submit">Place order</button><p data-checkout-message role="status"></p><a href="cart.html">Back to cart</a></aside></div>';
    let selected = [];
    let selectionVersion = 0;
    async function selection() {
      const version = ++selectionVersion;
      form.querySelector("[type=submit]").disabled = true;
      const chosen = cart.items.filter(
        (item) => item.seller_id === form.elements.seller.value,
      );
      const book = await api("/books/" + chosen[0].book_id);
      if (version !== selectionVersion) return;
      selected = chosen;
      form.querySelector("[data-options]").innerHTML = selectField(
        "Collection option",
        "fulfilment_option_id",
        book.fulfilment_options.map((o) => [o.id, o.title]),
      );
      form.querySelector("[data-summary]").innerHTML =
        selected
          .map(
            (item) =>
              "<p>" +
              e(item.title) +
              " × " +
              item.quantity +
              " — " +
              money(item.line_total) +
              "</p>",
          )
          .join("") +
        "<h3>Book total " +
        money(
          selected.reduce((sum, item) => sum + Number(item.line_total), 0),
        ) +
        "</h3>";
      form.querySelector("[type=submit]").disabled =
        !book.fulfilment_options.length || !caps.payment_methods.length;
      if (!book.fulfilment_options.length)
        toast("This seller has no active collection options.", "error");
    }
    form.elements.seller.onchange = () =>
      selection().catch((error) => toast(error.message, "error"));
    await selection();
    const storageKey = "rsu.checkout.attempt.v2:" + me.id;
    let attempt = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    handle(form, async (data) => {
      const payload = {
        items: selected.map((item) => ({
          book_id: item.book_id,
          quantity: item.quantity,
        })),
        fulfilment_option_id: String(data.get("fulfilment_option_id")),
        contact: {
          name: String(data.get("name")).trim(),
          email: String(data.get("email")).trim(),
          phone: String(data.get("phone")).trim(),
        },
        payment_method: String(data.get("payment_method")),
      };
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(payload)),
      );
      const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      if (attempt && attempt.fingerprint !== fingerprint) {
        throw new Error(
          "A previous checkout is unresolved. Restore its details and retry, or check your order history before beginning another purchase.",
        );
      }
      if (!attempt) {
        attempt = { key: crypto.randomUUID(), fingerprint };
        sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      }
      let result = attempt.result;
      if (!result) {
        try {
          result = await api("/checkout", {
            method: "POST",
            headers: { "Idempotency-Key": attempt.key },
            body: payload,
          });
        } catch (error) {
          // Validation failed before checkout ran; correcting the fields is safe.
          if (error.code === "VALIDATION_ERROR") {
            sessionStorage.removeItem(storageKey);
            attempt = null;
          }
          throw error;
        }
        attempt.result = result;
        sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      }
      if (result.type === "order") {
        location.assign("order-detail.html?id=" + result.order_id);
      } else if (result.authorization_url) {
        sessionStorage.setItem(
          "rsu.pending.checkout:" + me.id,
          JSON.stringify({
            id: result.checkout_id,
            reference: result.reference,
          }),
        );
        location.assign(result.authorization_url);
      } else {
        form.querySelector("[data-checkout-message]").textContent =
          "Payment initialization is pending. Verify your existing reservation from your account before starting another payment.";
        sessionStorage.setItem(
          "rsu.pending.checkout:" + me.id,
          JSON.stringify({
            id: result.checkout_id,
            reference: result.reference,
          }),
        );
      }
    });
  } catch (error) {
    errorState(form, error);
    form.inert = false;
  }
}
