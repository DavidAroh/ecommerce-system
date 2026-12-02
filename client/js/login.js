import { api } from "./api.js";
import { saveSession } from "./auth.js";
import { consumeAuthCallback } from "./auth-callback.js";
import { setupLiveUI, handle, toast } from "./live-ui.js";
try {
  const result = await consumeAuthCallback();
  if (result) toast("Email confirmed. You are signed in.");
} catch (error) {
  toast(error.message, "error");
}
setupLiveUI();
const form = document.querySelector("main form");
const url = new URL(location.href);
if (url.searchParams.get("signout") === "local") {
  const warning = document.createElement("p");
  warning.className = "notice notice--warning";
  warning.setAttribute("role", "alert");
  warning.textContent =
    "You signed out in this browser. We couldn’t confirm server sign-out.";
  form.before(warning);
  url.searchParams.delete("signout");
  history.replaceState(null, "", url);
}
handle(form, async (data) => {
  const session = await api("/auth/login", {
    method: "POST",
    body: {
      email: String(data.get("email")).trim(),
      password: String(data.get("password")),
    },
    redirect401: false,
  });
  saveSession(session, data.get("remember") === "on");
  const next = new URLSearchParams(location.search).get("next");
  const target = new URL(next || "account.html", location.href);
  location.assign(
    target.origin === location.origin ? target.href : "account.html",
  );
});
