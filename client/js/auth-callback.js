import { api } from "./api.js";
import { saveSession } from "./auth.js";
export async function consumeAuthCallback() {
  const query = new URLSearchParams(location.search),
    hash = new URLSearchParams(location.hash.slice(1));
  const tokenHash = query.get("token_hash"),
    refresh = hash.get("refresh_token");
  const error = hash.get("error_description") || query.get("error_description");
  if (error) {
    history.replaceState(null, "", location.pathname);
    throw new Error(error);
  }
  if (!tokenHash && !refresh) return null;
  const type = query.get("type") || hash.get("type");
  history.replaceState(null, "", location.pathname);
  const session = await api(tokenHash ? "/auth/verify" : "/auth/refresh", {
    method: "POST",
    body: tokenHash
      ? {
          token_hash: tokenHash,
          type: type === "recovery" ? "recovery" : "signup",
        }
      : { refresh_token: refresh },
    redirect401: false,
  });
  saveSession(session);
  return { session, type };
}
