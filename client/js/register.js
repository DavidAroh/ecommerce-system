import { api } from "./api.js";
import { saveSession } from "./auth.js";
import { setupLiveUI, handle, toast } from "./live-ui.js";
setupLiveUI();
const form = document.querySelector("[data-register-form]");
const { role, password } = form.elements;
const confirmPassword = form.elements["confirm-password"];
if (new URLSearchParams(location.search).get("role") === "seller")
  role.value = "seller";
function showSellerNote() {
  const isSeller = role.value === "seller";
  document.querySelector("#seller-note").hidden = !isSeller;
  if (isSeller) role.setAttribute("aria-describedby", "seller-note");
  else role.removeAttribute("aria-describedby");
}
function checkPasswordMatch() {
  confirmPassword.setCustomValidity(
    confirmPassword.value && password.value !== confirmPassword.value
      ? "Enter the same password in both fields."
      : "",
  );
}
role.addEventListener("change", showSellerNote);
password.addEventListener("input", checkPasswordMatch);
confirmPassword.addEventListener("input", checkPasswordMatch);
showSellerNote();
handle(form, async (data) => {
  if (data.get("password") !== data.get("confirm-password"))
    throw new Error("Passwords must match.");
  const response = await api("/auth/register", {
    method: "POST",
    redirect401: false,
    body: {
      email: String(data.get("email")).trim(),
      password: String(data.get("password")),
      full_name: String(data.get("full_name")).trim(),
      account_type:
        data.get("role") === "seller" ? "seller_request" : "student",
    },
  });
  if (response.access_token) {
    saveSession(response);
    location.assign("account.html");
  } else {
    form.innerHTML =
      '<div class="notice" role="status"><div><h2 tabindex="-1">Check your email</h2><p>Follow the verification link before signing in. If you don’t see it, check your spam folder.</p></div></div><a class="btn btn--primary" href="login.html">Sign in</a>';
    form.querySelector("h2").focus();
  }
});
