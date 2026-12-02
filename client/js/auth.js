import { config } from "./config.js";
const key = "rsu.session.v2";
const root = new URL("../", import.meta.url);
let refreshPromise;
function stored() {
  try {
    return JSON.parse(
      sessionStorage.getItem(key) || localStorage.getItem(key) || "null",
    );
  } catch {
    return null;
  }
}
export const getUser = () => stored()?.user || null;
export const getAccessToken = () => {
  const s = stored();
  return s?.expires_at * 1000 > Date.now() ? s.access_token : null;
};
export const isLoggedIn = () =>
  Boolean(stored()?.refresh_token || getAccessToken());
export function clearSession() {
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
  localStorage.removeItem("atelier.session");
  window.dispatchEvent(new CustomEvent("auth:changed"));
}
export function saveSession(value, remember = stored()?.remember || false) {
  if (
    !value?.access_token ||
    !value?.refresh_token ||
    !value.user?.id ||
    !Number.isFinite(value.expires_at)
  )
    throw new Error("The server returned an invalid session.");
  const record = { ...value, remember };
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
  (remember ? localStorage : sessionStorage).setItem(
    key,
    JSON.stringify(record),
  );
  window.dispatchEvent(new CustomEvent("auth:changed"));
}
export function updateUser(user) {
  const s = stored();
  if (s) saveSession({ ...s, user });
}
export const getRefreshToken = () => stored()?.refresh_token || null;
export async function getValidAccessToken() {
  const s = stored();
  if (!s) return null;
  if (s.expires_at * 1000 > Date.now() + 30000) return s.access_token;
  if (!s.refresh_token) {
    clearSession();
    return null;
  }
  if (!refreshPromise)
    refreshPromise = (async () => {
      const response = await fetch(config.apiBaseURL + "/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh_token }),
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      const body = await response.json();
      if (!response.ok) {
        if ([400, 401, 403].includes(response.status)) clearSession();
        throw new Error(
          body.error?.message ||
            "Session refresh failed. Please sign in again.",
        );
      }
      saveSession(body.data, s.remember);
      return body.data.access_token;
    })().finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}
export function redirectToLogin() {
  const login = new URL("login.html", root);
  if (location.pathname === login.pathname) return;
  login.searchParams.set(
    "next",
    location.pathname + location.search + location.hash,
  );
  location.replace(login);
}
export function requireAuth() {
  if (!isLoggedIn()) {
    redirectToLogin();
    return null;
  }
  return getUser();
}
export function requireAdmin() {
  const user = requireAuth();
  if (user && user.role !== "admin") {
    location.replace(new URL("account.html", root));
    return null;
  }
  return user;
}
export async function logout() {
  let error;
  try {
    const token = await getValidAccessToken();
    if (token) {
      const r = await fetch(config.apiBaseURL + "/auth/logout", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok && r.status !== 401)
        throw new Error("Server sign-out could not be confirmed.");
    }
  } catch (e) {
    error = e;
  } finally {
    clearSession();
  }
  if (error) throw error;
  location.replace(new URL("login.html", root));
}
