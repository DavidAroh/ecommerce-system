import { config } from "./config.js";
import { getValidAccessToken, clearSession, redirectToLogin } from "./auth.js";

export class ApiError extends Error {
  constructor(message, status = 0, code = "NETWORK_ERROR", details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// NFR-SEC: one fetch wrapper; tokens never leave the configured API origin.
export async function api(
  path,
  { body, redirect401 = true, envelope = false, ...options } = {},
) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    throw new Error("Use an API-relative path.");
  const base = new URL(config.apiBaseURL, location.origin);
  const url = new URL(`${base.href.replace(/\/$/, "")}${path}`);
  if (
    url.origin !== base.origin ||
    !url.pathname.startsWith(`${base.pathname.replace(/\/$/, "")}/`)
  )
    throw new Error("Invalid API path.");
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.delete("Authorization");
  const token = await getValidAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    body !== undefined &&
    !(body instanceof FormData) &&
    !(body instanceof Blob)
  )
    headers.set("Content-Type", "application/json");
  const timeout = AbortSignal.timeout(15000);
  const signal = options.signal
    ? AbortSignal.any([timeout, options.signal])
    : timeout;
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal,
      credentials: "omit",
      redirect: "error",
      body:
        body === undefined
          ? undefined
          : body instanceof FormData || body instanceof Blob
            ? body
            : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === "AbortError" || error.name === "TimeoutError")
      throw new ApiError(
        "The request was interrupted. Please try again.",
        0,
        "REQUEST_INTERRUPTED",
      );
    throw new ApiError(
      "Unable to reach the store. Please check your connection.",
    );
  }
  let payload;
  try {
    payload = response.status === 204 ? null : await response.json();
  } catch {
    throw new ApiError(
      "The server returned an unreadable response.",
      response.status,
      "INVALID_RESPONSE",
    );
  }
  if (!response.ok) {
    if (response.status === 401 && redirect401) {
      clearSession();
      redirectToLogin();
    }
    throw new ApiError(
      payload?.error?.message || "The request could not be completed.",
      response.status,
      payload?.error?.code,
      payload?.error?.details,
    );
  }
  return envelope ? payload : (payload?.data ?? payload);
}
