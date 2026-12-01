import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import { fixture, ids } from "./helpers/marketplace.js";

let f;
beforeAll(async () => {
  f = await fixture();
}, 60000);
afterAll(async () => {
  await f?.close();
});
const api = (method, path, user = ids.buyer) =>
  request(f.app)[method](path).set("Authorization", f.header(user));
describe("authentication and account boundaries", () => {
  it("requires valid verified identities and denies role changes from profile input", async () => {
    expect((await request(f.app).get("/api/me")).status).toBe(401);
    expect(
      (await request(f.app).get("/api/me").set("Authorization", "Bearer fake"))
        .status,
    ).toBe(401);
    expect((await api("get", "/api/me", ids.unverified)).status).toBe(403);
    expect((await api("patch", "/api/me").send({ role: "admin" })).status).toBe(
      400,
    );
    expect((await api("get", "/api/admin/users")).status).toBe(403);
  });
  it("registers a student without granting a requested seller or administrative role", async () => {
    const response = await request(f.app).post("/api/auth/register").send({
      email: "new@example.test",
      password: "long-test-password-123",
      full_name: "Sample New User",
      account_type: "seller_request",
    });
    expect(response.status).toBe(202);
    expect(response.body.data.verification_required).toBe(true);
    const user = [...f.users.values()].find(
      (user) => user.email === "new@example.test",
    );
    expect(
      (
        await f.database.query("SELECT role FROM public.users WHERE id=$1", [
          user.id,
        ])
      ).rows[0].role,
    ).toBe("student");
    expect(
      (
        await request(f.app).post("/api/auth/register").send({
          email: "evil@example.test",
          password: "long-test-password-123",
          full_name: "Sample",
          role: "admin",
        })
      ).status,
    ).toBe(400);
  });
  it("validates credentials, verifies email, refreshes and revokes a signed-out session", async () => {
    expect(
      (
        await request(f.app)
          .post("/api/auth/login")
          .send({ email: "buyer@example.test", password: "wrong" })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(f.app).post("/api/auth/login").send({
          email: "unverified@example.test",
          password: "test-password-12345",
        })
      ).status,
    ).toBe(403);
    const verified = await request(f.app)
      .post("/api/auth/verify")
      .send({ token_hash: ids.unverified, type: "signup" });
    expect(verified.status).toBe(200);
    expect(verified.body.data.user.role).toBe("student");
    const login = await request(f.app)
      .post("/api/auth/login")
      .send({ email: "buyer@example.test", password: "test-password-12345" });
    expect(login.status).toBe(200);
    const session = login.body.data;
    const renewed = await request(f.app)
      .post("/api/auth/refresh")
      .send({ refresh_token: session.refresh_token });
    expect(renewed.status).toBe(200);
    expect(
      (
        await request(f.app)
          .post("/api/auth/logout")
          .set("Authorization", `Bearer ${session.access_token}`)
      ).status,
    ).toBe(204);
    expect(
      (
        await request(f.app)
          .get("/api/me")
          .set("Authorization", `Bearer ${session.access_token}`)
      ).status,
    ).toBe(401);
    expect(
      (
        await request(f.app)
          .get("/api/me")
          .set("Authorization", `Bearer ${renewed.body.data.access_token}`)
      ).status,
    ).toBe(401);
    expect(
      (
        await request(f.app)
          .post("/api/auth/refresh")
          .send({ refresh_token: session.refresh_token })
      ).status,
    ).toBe(400);
  });
  it("uses generic recovery responses and never grants an unverified session", async () => {
    for (const email of ["buyer@example.test", "unknown@example.test"]) {
      const response = await request(f.app)
        .post("/api/auth/recover")
        .send({ email });
      expect(response.status).toBe(202);
      expect(response.body.data.message).toMatch(/If eligible/);
    }
    expect(f.provider.recoveries).toBe(2);
    expect(
      (
        await request(f.app)
          .post("/api/auth/verify")
          .send({ token_hash: "invalid", type: "signup" })
      ).status,
    ).toBe(400);
  });
  it("updates only the owner profile and keeps addresses isolated", async () => {
    const profile = await api("patch", "/api/me").send({
      department_id: ids.department,
      academic_level: 300,
      phone: "08000000000",
    });
    expect(profile.status).toBe(200);
    expect(profile.body.data.academic_level).toBe(300);
    const created = await api("post", "/api/me/addresses").send({
      street: "Sample Street",
      city: "Port Harcourt",
      state: "Rivers",
      is_default: true,
    });
    expect(created.status).toBe(201);
    const address = created.body.data.id;
    expect(
      (
        await api("put", `/api/me/addresses/${address}`, ids.buyer2).send({
          street: "Other",
          city: "Other",
          state: "Other",
        })
      ).status,
    ).toBe(404);
    expect(
      (await api("delete", `/api/me/addresses/${address}`, ids.buyer2)).status,
    ).toBe(404);
    expect(
      (await api("get", "/api/me/addresses", ids.buyer2)).body.data,
    ).toEqual([]);
    expect((await api("delete", `/api/me/addresses/${address}`)).status).toBe(
      204,
    );
  });
  it("blocks suspended accounts on existing tokens and protects the acting administrator", async () => {
    const token = f.token(ids.buyer2);
    expect(
      (
        await api(
          "patch",
          `/api/admin/users/${ids.buyer2}/status`,
          ids.admin,
        ).send({ status: "suspended" })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(f.app)
          .get("/api/me")
          .set("Authorization", `Bearer ${token}`)
      ).status,
    ).toBe(403);
    expect(
      (
        await api(
          "patch",
          `/api/admin/users/${ids.admin}/status`,
          ids.admin,
        ).send({ status: "suspended" })
      ).status,
    ).toBe(409);
    expect(
      (
        await api(
          "patch",
          `/api/admin/users/${ids.buyer2}/status`,
          ids.admin,
        ).send({ status: "active" })
      ).status,
    ).toBe(200);
  });
  it("changes a password only with a matching authenticated refresh session", async () => {
    const login = await request(f.app)
      .post("/api/auth/login")
      .send({ email: "buyer2@example.test", password: "test-password-12345" });
    const other = await request(f.app)
      .post("/api/auth/login")
      .send({ email: "buyer@example.test", password: "test-password-12345" });
    const session = login.body.data;
    expect(
      (
        await request(f.app)
          .post("/api/auth/password")
          .set("Authorization", `Bearer ${session.access_token}`)
          .send({
            password: "new-test-password-123",
            refresh_token: other.body.data.refresh_token,
          })
      ).status,
    ).toBe(400);
    const changed = await request(f.app)
      .post("/api/auth/password")
      .set("Authorization", `Bearer ${session.access_token}`)
      .send({
        password: "new-test-password-123",
        refresh_token: session.refresh_token,
      });
    expect(changed.status).toBe(200);
    expect(
      (
        await request(f.app)
          .get("/api/me")
          .set("Authorization", `Bearer ${session.access_token}`)
      ).status,
    ).toBe(401);
  });
});
