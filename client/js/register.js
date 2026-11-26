import { initMarketplace } from "./marketplace.js";
import { setFieldError, toast } from "./ui.js";
initMarketplace();
const form = document.querySelector("[data-register-form]");
const password = form.elements.password;
const confirmation = form.elements["confirm-password"];
password.minLength = 8;
if (new URLSearchParams(location.search).get("role") === "seller")
  form.elements.role.value = "seller";
function compare() {
  const mismatch = Boolean(
    confirmation.value && confirmation.value !== password.value,
  );
  confirmation.setCustomValidity(mismatch ? "Passwords must match." : "");
  setFieldError(confirmation, mismatch ? "Passwords must match." : "");
}
password.addEventListener("input", compare);
confirmation.addEventListener("input", compare);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  compare();
  if (!form.reportValidity()) return;
  toast(
    form.elements.role.value === "seller"
      ? "Seller registration is not connected. No account, verification or publishing access has been granted."
      : "Registration is not connected. No account or credentials have been saved.",
  );
});
form.inert = false;
