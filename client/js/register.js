import { api } from "./api.js";
import { saveSession } from "./auth.js";
import { setupLiveUI, handle, toast } from "./live-ui.js";
setupLiveUI();
const form = document.querySelector("[data-register-form]");
form.elements.password.minLength = 12;
form.elements.password.maxLength = 128;
form.elements["confirm-password"].maxLength = 128;
if (new URLSearchParams(location.search).get("role") === "seller")
  form.elements.role.value = "seller";
handle(form, async (data) => {
  if (data.get("password") !== data.get("confirm-password"))
    throw new Error("Passwords must match.");
  const response = await api("/auth/register", {
    method: "POST",
    redirect401: false,
    body: {
      email: String(data.get("email")).trim(),
      password: String(data.get("password")),
      full_name: String(data.get("full-name")).trim(),
      account_type:
        data.get("role") === "seller" ? "seller_request" : "student",
    },
  });
  if (response.access_token) {
    saveSession(response);
    location.assign("account.html");
  } else {
    form.innerHTML =
      '<h2>Check your email</h2><p>If eligible, verification instructions have been sent. Follow the link before signing in.</p><a class="btn btn--primary" href="login.html">Sign in</a>';
  }
});
