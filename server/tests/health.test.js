import { describe, it, expect } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { parseConfig } from "../config.js";

const config = parseConfig({ NODE_ENV: "test" });
const app = createApp(config);
describe("HTTP configuration boundary", () => {
  it("serves the frontend from the API host without exposing server files", async () => {
    const home = await request(app).get("/");
    expect(home.status).toBe(200);
    expect(home.headers["content-type"]).toContain("text/html");
    expect(home.text).toContain("Academic Book");
    for (const path of [
      "/.env",
      "/server/.env",
      "/package.json",
      "/.git/config",
    ]) {
      expect((await request(app).get(path)).status).toBe(404);
    }
    expect((await request(app).get("/js/auth.js")).status).toBe(200);
    const missing = await request(app)
      .get("/missing/nested-page")
      .set("Accept", "text/html");
    expect(missing.status).toBe(404);
    expect(missing.headers["content-type"]).toContain("text/html");
    expect(missing.text).toContain('<base href="/"');
  });
  it("derives the hosted origin from Render and retains trusted TLS boundaries", async () => {
    const hosted = parseConfig({
      NODE_ENV: "test",
      RENDER_EXTERNAL_URL: "https://rsu-test.onrender.com",
    });
    expect(hosted.FRONTEND_ORIGIN).toBe("https://rsu-test.onrender.com");
    const local = await request(app)
      .get("/api/health")
      .set("Origin", `http://localhost:${config.PORT}`);
    expect(local.status).toBe(200);
  });
  it("reports configuration honestly without a database or secrets", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: "ok",
      service: "rsu-academic-marketplace",
      api_version: "1",
      supabase_configured: false,
      database_verified: false,
    });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
  it("rejects an unapproved browser origin", async () => {
    expect(
      (
        await request(app)
          .get("/api/health")
          .set("Origin", "https://untrusted.example")
      ).status,
    ).toBe(403);
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", config.FRONTEND_ORIGIN);
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      config.FRONTEND_ORIGIN,
    );
  });
  it("validates input and returns safe JSON errors", async () => {
    expect((await request(app).get("/api/health?unexpected=true")).status).toBe(
      400,
    );
    expect(
      (
        await request(app)
          .post("/api/health")
          .set("Content-Type", "application/json")
          .send("{")
      ).status,
    ).toBe(400);
    const response = await request(app).get("/api/products");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
  it("requires trusted HTTPS in production", async () => {
    const production = createApp(
      parseConfig({
        NODE_ENV: "production",
        FRONTEND_ORIGIN: "https://shop.example",
        SUPABASE_URL: "https://project.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "test-only-placeholder",
        SUPABASE_PUBLISHABLE_KEY: "test-only-placeholder",
        DATABASE_URL: "postgres://test-only:placeholder@localhost/test",
      }),
    );
    expect(
      (
        await request(production)
          .get("/api/health")
          .set("X-Forwarded-Proto", "https")
      ).status,
    ).toBe(426);
  });
  it("rejects unsafe production configuration", () => {
    expect(() => parseConfig({ NODE_ENV: "production" })).toThrow();
    expect(() =>
      parseConfig({ SUPABASE_URL: "http://project.example" }),
    ).toThrow();
    expect(() => parseConfig({ PORT: "invalid" })).toThrow(
      "Invalid environment fields",
    );
  });
});
