import { api } from "./api.js";
import { money } from "./ui.js";
import {
  setupLiveUI,
  signedIn,
  handle,
  selectField,
  e,
  toast,
  errorState,
} from "./live-ui.js";
setupLiveUI();
const me = await signedIn();
const form = document.querySelector("[data-checkout-form]");
if (me) {
  try {
    const [cart, caps] = await Promise.all([
      api("/cart"),
      api("/capabilities"),
    ]);
    if (!cart.items.length || !cart.can_checkout) {
      form.innerHTML = `<div class="panel checkout-empty"><h2>${cart.items.length ? "Check your cart" : "Your cart is empty"}</h2><p>${cart.items.length ? "Review unavailable books or quantities before placing an order." : "Add a book to your cart to start an order."}</p><a class="btn btn--primary" href="${cart.items.length ? "cart.html" : "products.html"}">${cart.items.length ? "Review cart" : "Browse books"}</a></div>`;
      form.inert = false;
    } else {
      const sellers = [
        ...new Map(
          cart.items.map((item) => [item.seller_id, item.seller_name]),
        ).entries(),
      ];
      const options = caps.payment_methods
        .map((method, index) => {
          const online = method === "paystack";
          return `<label class="choice checkout-payment"><input type="radio" name="payment_method" value="${e(method)}" ${index === 0 ? "checked" : ""} required><span><strong>${online ? "Paystack test payment" : "Pay on collection"}</strong><small>${online ? "Continue to Paystack with a test card." : "Pay the seller when you pick up your books."}</small></span></label>`;
        })
        .join("");
      form.innerHTML = `<div class="two-column checkout-layout">
      <div class="panel checkout-fields">
        <fieldset><legend>Contact details</legend>
          <div class="checkout-group checkout-contact">
            <label class="field">Full name<input name="name" autocomplete="name" value="${e(me.full_name)}" maxlength="150" required></label>
            <label class="field">Email address<input name="email" type="email" autocomplete="email" spellcheck="false" value="${e(me.email)}" maxlength="254" required></label>
            <label class="field">Phone number<input name="phone" type="tel" autocomplete="tel" value="${e(me.phone)}" maxlength="30" required></label>
          </div>
        </fieldset>
        <fieldset><legend>Collection</legend><div class="checkout-group">
          ${
            sellers.length > 1
              ? selectField("Seller", "seller", sellers) +
                '<p class="field-hint">Other sellers’ books stay in your cart.</p>'
              : `<p>From <strong>${e(sellers[0][1])}</strong></p><input type="hidden" name="seller" value="${e(sellers[0][0])}">`
          }
          <div data-options></div>
        </div></fieldset>
        <fieldset><legend>Payment</legend><div class="checkout-group">${options || "<p>No payment methods are available right now.</p>"}</div></fieldset>
      </div>
      <aside class="panel sticky-summary checkout-summary">
        <h2>Order summary</h2><div data-summary></div>
        <p class="field-error" data-form-error role="alert"></p>
        <button class="btn btn--primary full" type="submit" disabled>Place order</button>
        <p data-checkout-message role="status"></p>
        <a class="text-link" href="cart.html">Back to cart</a>
      </aside>
    </div>`;
      const submit = form.querySelector("[type=submit]");
      function updateButton() {
        submit.textContent =
          form.elements.payment_method?.value === "paystack"
            ? "Continue to Paystack"
            : "Place order";
      }
      form.addEventListener("change", updateButton);
      updateButton();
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
        form.querySelector("[data-options]").innerHTML = book.fulfilment_options
          .length
          ? selectField(
              "Collection option",
              "fulfilment_option_id",
              book.fulfilment_options.map((o) => [o.id, o.title]),
            )
          : '<p role="status">This seller has no active collection options.</p>';
        form.querySelector("[data-summary]").innerHTML =
          '<ul class="checkout-lines">' +
          selected
            .map(
              (item) =>
                "<li><span>" +
                e(item.title) +
                " × " +
                item.quantity +
                "</span><strong>" +
                money(item.line_total) +
                "</strong></li>",
            )
            .join("") +
          '</ul><p class="checkout-total"><span>Total</span><strong>' +
          money(
            selected.reduce((sum, item) => sum + Number(item.line_total), 0),
          ) +
          "</strong></p>";
        form.querySelector("[type=submit]").disabled =
          !book.fulfilment_options.length || !caps.payment_methods.length;
      }
      form.elements.seller.onchange = () =>
        selection().catch((error) => toast(error.message, "error"));
      await selection();
      const storageKey = "rsu.checkout.attempt.v2:" + me.id;
      let attempt = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      function trackPending({ checkout_id: id, reference }) {
        if (!id || !reference) return;
        sessionStorage.setItem(
          "rsu.pending.checkout:" + me.id,
          JSON.stringify({ id, reference }),
        );
        const status = form.querySelector("[data-checkout-message]");
        const link = document.createElement("a");
        link.className = "text-link";
        link.href = "account.html#orders";
        link.textContent = "Check the existing reservation";
        status.replaceChildren(link);
      }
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
            if (error.code === "PAYMENT_INITIALIZATION_UNCERTAIN")
              trackPending(error.details || {});
            throw error;
          }
          attempt.result = result;
          sessionStorage.setItem(storageKey, JSON.stringify(attempt));
        }
        if (result.type === "order") {
          location.assign("order-detail.html?id=" + result.order_id);
        } else {
          trackPending(result);
          if (result.authorization_url)
            location.assign(result.authorization_url);
        }
      });
    }
  } catch (error) {
    errorState(form, error);
    form.inert = false;
  }
}
