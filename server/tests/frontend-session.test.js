import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";

const storage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};
const session = (changes = {}) => ({
  access_token: "test-access-token",
  refresh_token: "test-refresh-token",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "test-user", full_name: "Test Student", role: "student" },
  ...changes,
});
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("localStorage", storage());
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  vi.stubGlobal("location", {
    origin: "http://localhost:3001",
    port: "3001",
    pathname: "/account.html",
    assign: vi.fn(),
    replace: vi.fn(),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("frontend authenticated API integration", () => {
  it("shows kobo rather than rounding real book prices to whole Naira", async () => {
    const { money } = await import("../../client/js/ui.js");
    expect(money("5400.50")).toContain("5,400.50");
  });
  it("keeps tab sessions by default and persists only when remember is chosen", async () => {
    const auth = await import("../../client/js/auth.js");
    auth.saveSession(session());
    expect(sessionStorage.getItem("rsu.session.v2")).not.toBeNull();
    expect(localStorage.getItem("rsu.session.v2")).toBeNull();
    expect(auth.getRefreshToken()).toBe("test-refresh-token");
    auth.saveSession(session(), true);
    expect(sessionStorage.getItem("rsu.session.v2")).toBeNull();
    expect(localStorage.getItem("rsu.session.v2")).not.toBeNull();
  });
  it("shares a single refresh request and saves the rotated refresh token", async () => {
    const auth = await import("../../client/js/auth.js");
    auth.saveSession(session({ expires_at: 1 }));
    const fetcher = vi.fn(async () =>
      json({
        data: session({ access_token: "renewed", refresh_token: "rotated" }),
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(
      await Promise.all([
        auth.getValidAccessToken(),
        auth.getValidAccessToken(),
      ]),
    ).toEqual(["renewed", "renewed"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(auth.getRefreshToken()).toBe("rotated");
  });
  it("clears rejected refresh credentials while preserving them during a service outage", async () => {
    const auth = await import("../../client/js/auth.js");
    auth.saveSession(session({ expires_at: 1 }));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ error: { message: "Unavailable" } }, 503)),
    );
    await expect(auth.getValidAccessToken()).rejects.toThrow("Unavailable");
    expect(auth.getUser()).not.toBeNull();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ error: { message: "Revoked" } }, 401)),
    );
    await expect(auth.getValidAccessToken()).rejects.toThrow("Revoked");
    expect(auth.getUser()).toBeNull();
  });
  it("retains pagination on demand and uploads bytes without JSON encoding", async () => {
    const { api } = await import("../../client/js/api.js");
    const fetcher = vi.fn(async () =>
      json({ data: [], pagination: { total: 42 } }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await api("/books", { envelope: true })).toMatchObject({
      pagination: { total: 42 },
    });
    const image = new Blob(["test-image-bytes"], { type: "image/png" });
    await api("/seller/books/test/image", {
      method: "POST",
      headers: { "Content-Type": "image/png" },
      body: image,
    });
    expect(fetcher.mock.calls[1][1].body).toBe(image);
    expect(fetcher.mock.calls[1][1].headers.get("Content-Type")).toBe(
      "image/png",
    );
    await expect(api("//untrusted.example/steal")).rejects.toThrow(
      "API-relative",
    );
  });
  it("revokes remembered sessions and replaces the current page with sign-in", async () => {
    const auth = await import("../../client/js/auth.js");
    auth.saveSession(session(), true);
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    await auth.logout();
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/logout$/),
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer test-access-token" },
      }),
    );
    expect(auth.getUser()).toBeNull();
    expect(localStorage.getItem("rsu.session.v2")).toBeNull();
    expect(String(location.replace.mock.calls[0][0])).toMatch(/\/login\.html$/);
  });
  it("clears local credentials when logout fails without claiming server revocation", async () => {
    const auth = await import("../../client/js/auth.js");
    auth.saveSession(session());
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Connection lost");
      }),
    );
    await expect(auth.logout()).rejects.toThrow("Connection lost");
    expect(auth.getUser()).toBeNull();
    expect(location.replace).not.toHaveBeenCalled();
  });
});
