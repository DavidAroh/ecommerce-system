import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { fixture, ids } from "./helpers/marketplace.js";

let f;
beforeAll(async () => {
  f = await fixture();
}, 60_000);
afterAll(async () => {
  await f?.close();
});

const call = (method, path, user) => {
  const response = request(f.app)[method]("/api" + path);
  return user ? response.set("Authorization", f.header(user)) : response;
};
const create = (seller = ids.seller, changes = {}) =>
  call("post", "/seller/group-batches", seller).send({
    book_id: ids.book,
    fulfilment_option_id: ids.option,
    capacity: 2,
    ...changes,
  });
const close = (id, seller = ids.seller) =>
  call("post", `/seller/group-batches/${id}/close`, seller);
const member = (method, id, user) =>
  call(method, `/group-batches/${id}/membership`, user);

describe("group batch membership", () => {
  it("uses approved seller listings and pickup options and keeps private rows off the public API", async () => {
    expect((await create(ids.buyer)).status).toBe(403);
    expect((await create(ids.seller2)).status).toBe(404);
    expect(
      (await create(ids.seller, { fulfilment_option_id: ids.option2 })).status,
    ).toBe(404);
    const response = await create();
    expect(response.status).toBe(201);
    const id = response.body.data.id;
    try {
      expect((await create()).body.error.code).toBe("BATCH_ALREADY_OPEN");
      expect((await close(id, ids.seller2)).status).toBe(404);
      expect((await member("put", id)).status).toBe(401);
      expect((await member("put", id, ids.seller)).body.error.code).toBe(
        "OWN_BATCH",
      );
      expect((await member("put", id, ids.buyer)).status).toBe(200);
      const list = await call("get", "/group-batches");
      expect(list.body.data[0]).toMatchObject({
        id,
        book_id: ids.book,
        price: "8500.00",
        member_count: 1,
        status: "open",
      });
      expect(JSON.stringify(list.body)).not.toContain(ids.buyer);
      expect(
        (await call("get", "/me/group-batches", ids.buyer2)).body.data,
      ).toEqual([]);
      expect(
        (await call("get", "/me/group-batches", ids.buyer)).body.data[0].id,
      ).toBe(id);
    } finally {
      await close(id);
    }
  });

  it("serializes joins at capacity, makes retries idempotent and leaves book stock untouched", async () => {
    const response = await create();
    expect(response.status).toBe(201);
    const id = response.body.data.id;
    const before = (await call("get", `/books/${ids.book}`)).body.data
      .stock_qty;
    try {
      const users = [ids.buyer, ids.buyer2, ids.pending];
      const outcomes = await Promise.all(
        users.map((user) => member("put", id, user)),
      );
      expect(outcomes.map((result) => result.status).sort()).toEqual([
        200, 200, 409,
      ]);
      const joined =
        users[outcomes.findIndex((result) => result.status === 200)];
      const waitlisted =
        users[outcomes.findIndex((result) => result.status === 409)];
      expect((await member("put", id, joined)).body.data).toEqual({
        joined: true,
        member_count: 2,
      });
      expect((await member("delete", id, joined)).status).toBe(204);
      expect((await member("delete", id, joined)).status).toBe(204);
      expect((await member("put", id, waitlisted)).body.data.member_count).toBe(
        2,
      );
      expect(
        (await call("get", `/books/${ids.book}`)).body.data.stock_qty,
      ).toBe(before);
      expect((await close(id)).status).toBe(200);
      expect((await member("put", id, joined)).body.error.code).toBe(
        "BATCH_CLOSED",
      );
      expect((await call("get", "/group-batches")).body.data).toEqual([]);
    } finally {
      await close(id);
    }
  });

  it("hides an inactive pickup batch while still letting existing members leave", async () => {
    const response = await create();
    expect(response.status).toBe(201);
    const id = response.body.data.id;
    expect((await member("put", id, ids.buyer)).status).toBe(200);
    await f.database.query(
      "UPDATE public.fulfilment_options SET is_active=false WHERE id=$1",
      [ids.option],
    );
    try {
      expect((await call("get", `/group-batches/${id}`)).status).toBe(404);
      expect((await member("put", id, ids.buyer2)).status).toBe(404);
      expect(
        (await call("get", "/me/group-batches", ids.buyer)).body.data[0].status,
      ).toBe("unavailable");
      expect((await member("delete", id, ids.buyer)).status).toBe(204);
      expect((await member("get", id, ids.buyer)).body.data.joined).toBe(false);
    } finally {
      await f.database.query(
        "UPDATE public.fulfilment_options SET is_active=true WHERE id=$1",
        [ids.option],
      );
      await close(id);
    }
  });
});
