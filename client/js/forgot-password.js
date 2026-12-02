import { api } from "./api.js";
import { clearSession, getRefreshToken } from "./auth.js";
import { consumeAuthCallback } from "./auth-callback.js";
import { setupLiveUI, handle, field, toast } from "./live-ui.js";
setupLiveUI();
const form = document.querySelector("main form");
let recovery = false;
try {
  const result = await consumeAuthCallback();
  recovery = result?.type === "recovery";
} catch (error) {
  toast(error.message, "error");
}
if (recovery) {
  form.innerHTML =
    field("New password", "password", "password") +
    field("Confirm password", "confirm", "password") +
    '<button class="btn btn--primary">Save new password</button>';
  form.elements.password.minLength = 12;
  form.elements.password.maxLength = 128;
}
handle(form, async (data) => {
  if (recovery) {
    if (data.get("password") !== data.get("confirm"))
      throw new Error("Passwords must match.");
    await api("/auth/password", {
      method: "POST",
      body: {
        password: String(data.get("password")),
        refresh_token: getRefreshToken(),
      },
      redirect401: false,
    });
    clearSession();
    location.assign("login.html");
  } else {
    const result = await api("/auth/recover", {
      method: "POST",
      body: { email: String(data.get("email")).trim() },
      redirect401: false,
    });
    toast(result.message);
  }
});
