// FR-01–FR-05: session/guard primitives; authentication endpoints arrive in milestone 2.
const sessionKey = "atelier.session";
const clientRoot = new URL("../", import.meta.url);

function session() {
  try {
    const value = JSON.parse(localStorage.getItem(sessionKey));
    if (
      !value ||
      typeof value.access_token !== "string" ||
      !Number.isFinite(value.expires_at) ||
      value.expires_at * 1000 <= Date.now() ||
      !value.user ||
      typeof value.user.id !== "string"
    )
      return null;
    return value;
  } catch {
    return null;
  }
}

export const getUser = () => session()?.user ?? null;
export const getAccessToken = () => session()?.access_token ?? null;
export const isLoggedIn = () => Boolean(getAccessToken());
export function clearSession() {
  localStorage.removeItem(sessionKey);
}
export function saveSession(value) {
  if (
    !value?.access_token ||
    !Number.isFinite(value.expires_at) ||
    !value.user?.id
  )
    throw new Error("Invalid session.");
  localStorage.setItem(
    sessionKey,
    JSON.stringify({
      access_token: value.access_token,
      expires_at: value.expires_at,
      user: value.user,
    }),
  );
}
export function redirectToLogin() {
  const login = new URL("login.html", clientRoot);
  if (location.pathname === login.pathname) return;
  login.searchParams.set(
    "next",
    `${location.pathname}${location.search}${location.hash}`,
  );
  location.replace(login.href);
}
export function logout() {
  clearSession();
  window.dispatchEvent(new CustomEvent("auth:changed"));
  location.assign(new URL("index.html", clientRoot));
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
  if (!user) return null;
  if (user.role !== "admin") {
    location.replace(new URL("account.html", clientRoot));
    return null;
  }
  return user;
}
