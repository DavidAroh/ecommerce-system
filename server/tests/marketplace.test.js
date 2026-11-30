import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import { fixture, ids, listingInput } from "./helpers/marketplace.js";
let f, listing;
beforeAll(async () => {
  f = await fixture();
}, 60000);
afterAll(async () => {
  await f?.close();
});
const api = (method, path, user = ids.seller) =>
  request(f.app)[method](path).set("Authorization", f.header(user));
describe("seller and administrator workflows", () => {
  it("requires approval and records an administrator decision without trusting role requests", async () => {
    expect((await api("get", "/api/seller/books", ids.pending)).status).toBe(
      403,
    );
    const applied = await api(
      "post",
      "/api/seller/applications",
      ids.pending,
    ).send({
      display_name: "Sample Applicant",
      bio: "Fictional test biography",
      department_id: ids.department,
      affiliation: "Sample faculty affiliation",
      evidence_note: "Fictional evidence note for integration testing.",
    });
    expect(applied.status).toBe(201);
    expect(applied.body.data.verification_status).toBe("pending");
    expect(
      (
        await api(
          "post",
          `/api/admin/seller-applications/${ids.pending}/review`,
          ids.pending,
        ).send({ decision: "approved", note: "Sample review" })
      ).status,
    ).toBe(403);
    const reviewed = await api(
      "post",
      `/api/admin/seller-applications/${ids.pending}/review`,
      ids.admin,
    ).send({
      decision: "approved",
      note: "Development fixture reviewed, not an actual RSU affiliation.",
    });
    expect(reviewed.status).toBe(200);
    expect((await api("get", "/api/seller/books", ids.pending)).status).toBe(
      200,
    );
    expect(
      (
        await api(
          "post",
          `/api/admin/seller-applications/${ids.pending}/review`,
          ids.admin,
        ).send({ decision: "approved", note: "Repeat" })
      ).status,
    ).toBe(409);
  });
  it("creates a draft, enforces ownership and publishes only through moderation", async () => {
    const created = await api("post", "/api/seller/books").send(
      listingInput({ description: "Preserve this description" }),
    );
    expect(created.status).toBe(201);
    listing = created.body.data.id;
    expect((await request(f.app).get(`/api/books/${listing}`)).status).toBe(
      404,
    );
    expect(
      (
        await api("patch", `/api/seller/books/${listing}`, ids.seller2).send({
          stock_qty: 7,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await api("patch", `/api/seller/books/${listing}`).send({
          stock_qty: 7,
        })
      ).status,
    ).toBe(200);
    const detail = (await api("get", `/api/seller/books/${listing}`)).body.data;
    expect(detail.description).toBe("Preserve this description");
    expect(detail.course_ids).toEqual([ids.course]);
    expect(
      (
        await api("post", `/api/seller/books/${listing}/status`).send({
          status: "published",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api("post", `/api/seller/books/${listing}/status`).send({
          status: "pending_review",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await api("post", `/api/admin/books/${listing}/review`, ids.admin).send(
          {
            decision: "published",
            note: "Reviewed test edition and metadata.",
          },
        )
      ).status,
    ).toBe(200);
    expect((await request(f.app).get(`/api/books/${listing}`)).status).toBe(
      200,
    );
  });
  it("withdraws changed published content for review and validates metadata and prices", async () => {
    expect(
      (
        await api("patch", `/api/seller/books/${listing}`).send({
          price: 1.234,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api("patch", `/api/seller/books/${listing}`).send({
          seller_id: ids.seller2,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api("patch", `/api/seller/books/${listing}`).send({
          title: "Changed sample title",
        })
      ).status,
    ).toBe(200);
    expect((await request(f.app).get(`/api/books/${listing}`)).status).toBe(
      404,
    );
    expect(
      (await api("get", `/api/seller/books/${listing}`)).body.data
        .moderation_status,
    ).toBe("draft");
  });
  it("uploads supported owned images and rejects forged types and cross-seller updates", async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6S6kAAAAASUVORK5CYII=",
      "base64",
    );
    expect(
      (
        await api("post", `/api/seller/books/${listing}/image`, ids.seller2)
          .set("Content-Type", "image/png")
          .send(png)
      ).status,
    ).toBe(404);
    expect(
      (
        await api("post", `/api/seller/books/${listing}/image`)
          .set("Content-Type", "image/png")
          .send(Buffer.from("not an image"))
      ).status,
    ).toBe(415);
    const image = await api("post", `/api/seller/books/${listing}/image`)
      .set("Content-Type", "image/png")
      .send(png);
    expect(image.status).toBe(200);
    expect(image.body.data.image_url).toMatch(
      /^https:\/\/project.supabase.co\/storage/,
    );
    expect(f.uploads.size).toBe(1);
    expect(
      (
        await api("post", `/api/seller/books/${listing}/image`)
          .set("Content-Type", "image/png")
          .send(png)
      ).status,
    ).toBe(200);
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.storage_cleanup",
        )
      ).rows[0].count,
    ).toBe(1);
    await f.app.locals.jobs.run();
    expect(f.uploads.size).toBe(1);
  });
  it("keeps campus pickup disabled until configured and checks option ownership", async () => {
    expect(
      (
        await api("post", "/api/seller/fulfilment-options").send({
          kind: "campus_pickup",
          title: "Unconfirmed hub",
          location: "Unconfirmed",
          instructions: "Not operational",
          is_active: true,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await api(
          "patch",
          `/api/seller/fulfilment-options/${ids.option}`,
          ids.seller2,
        ).send({ title: "Hijack" })
      ).status,
    ).toBe(404);
    const option = await api("post", "/api/seller/fulfilment-options").send({
      kind: "seller_pickup",
      title: "Sample seller collection",
      location: "Sample confirmed meeting point",
      instructions: "Test arrangement",
      is_active: true,
    });
    expect(option.status).toBe(201);
  });
  it("allows only administrators to change academic taxonomy and hides inactive departments", async () => {
    expect(
      (
        await api("post", "/api/admin/departments").send({
          slug: "law",
          name: "Law",
        })
      ).status,
    ).toBe(403);
    const created = await api("post", "/api/admin/departments", ids.admin).send(
      { slug: "law", name: "Faculty of Law" },
    );
    expect(created.status).toBe(201);
    const course = await api("post", "/api/admin/courses", ids.admin).send({
      department_id: created.body.data.id,
      code: "LAW 211",
      title: "Sample Law",
      academic_level: 200,
    });
    expect(course.status).toBe(201);
    expect(
      (
        await api(
          "delete",
          `/api/admin/departments/${created.body.data.id}`,
          ids.admin,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await request(f.app).get(
          `/api/courses?department_id=${created.body.data.id}`,
        )
      ).body.data,
    ).toEqual([]);
    expect(
      (await api("get", "/api/admin/audit-log", ids.admin)).body.data.length,
    ).toBeGreaterThan(0);
  });
  it("isolates private notifications and keeps the public directory free of private identities", async () => {
    const notifications = await api("get", "/api/notifications", ids.pending);
    expect(notifications.body.data.length).toBeGreaterThan(0);
    const id = notifications.body.data[0].id;
    expect(
      (await api("patch", `/api/notifications/${id}/read`, ids.buyer)).status,
    ).toBe(404);
    expect(
      (await api("patch", `/api/notifications/${id}/read`, ids.pending)).status,
    ).toBe(200);
    const directory = await request(f.app).get("/api/sellers?limit=1&page=2");
    expect(directory.status).toBe(200);
    expect(directory.body.pagination.page).toBe(2);
    expect(JSON.stringify(directory.body)).not.toMatch(
      /@example.test|evidence_note|phone/,
    );
  });
});
describe("persistent cart and saved books", () => {
  it("allows only administrators to requeue failed background work", async () => {
    const row = await f.database.query(
      `INSERT INTO public.email_outbox(user_id,topic,payload,dedupe_key,status,attempts)
      VALUES($1,'order_status','{"message":"Sample queued notice"}','retry-test','failed',8) RETURNING id`,
      [ids.buyer],
    );
    const id = row.rows[0].id;
    expect(
      (await api("post", `/api/admin/jobs/email/${id}/retry`, ids.buyer))
        .status,
    ).toBe(403);
    expect(
      (await api("post", `/api/admin/jobs/email/${id}/retry`, ids.admin))
        .status,
    ).toBe(200);
    expect(
      (
        await f.database.query(
          "SELECT attempts,status FROM public.email_outbox WHERE id=$1",
          [id],
        )
      ).rows[0],
    ).toEqual({ attempts: 0, status: "pending" });
  });
  it("exposes readiness and lets administrators manage listings with inventory revision checks", async () => {
    expect((await request(f.app).get("/api/ready")).status).toBe(200);
    const created = await api("post", "/api/admin/books", ids.admin).send({
      ...listingInput(),
      seller_id: ids.seller,
    });
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    await api("post", `/api/seller/books/${id}/status`).send({
      status: "pending_review",
    });
    await api("post", `/api/admin/books/${id}/review`, ids.admin).send({
      decision: "published",
      note: "Sample administrative review.",
    });
    const before = (await api("get", `/api/seller/books/${id}`)).body.data;
    expect(
      (
        await api("patch", `/api/admin/books/${id}`, ids.admin).send({
          stock_qty: 10,
        })
      ).status,
    ).toBe(409);
    await f.database.query(
      "UPDATE public.products SET stock_qty=stock_qty-1 WHERE id=$1",
      [id],
    );
    expect(
      (
        await api("patch", `/api/admin/books/${id}`, ids.admin).send({
          stock_qty: 10,
          expected_revision: before.revision,
        })
      ).status,
    ).toBe(409);
    const current = (await api("get", `/api/seller/books/${id}`)).body.data;
    expect(
      (
        await api("patch", `/api/admin/books/${id}`, ids.admin).send({
          stock_qty: 10,
          expected_revision: current.revision,
        })
      ).status,
    ).toBe(200);
    expect(
      (await api("delete", `/api/admin/books/${id}`, ids.admin)).status,
    ).toBe(200);
    expect((await request(f.app).get(`/api/books/${id}`)).status).toBe(404);
  });
  it("enforces stock, cart ownership and persistent quantities with server totals", async () => {
    expect(
      (
        await api("post", "/api/cart/items", ids.buyer).send({
          book_id: ids.book,
          quantity: 21,
        })
      ).status,
    ).toBe(409);
    const added = await api("post", "/api/cart/items", ids.buyer).send({
      book_id: ids.book,
      quantity: 2,
    });
    expect(added.status).toBe(201);
    expect(added.body.data.total).toBe("17000.00");
    const id = added.body.data.items[0].id;
    expect(
      (
        await api("patch", `/api/cart/items/${id}`, ids.buyer2).send({
          quantity: 1,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await api("patch", `/api/cart/items/${id}`, ids.buyer).send({
          quantity: 3,
        })
      ).body.data.total,
    ).toBe("25500.00");
    expect((await api("get", "/api/cart", ids.buyer2)).body.data.items).toEqual(
      [],
    );
    expect(
      (await api("delete", `/api/cart/items/${id}`, ids.buyer)).body.data.total,
    ).toBe("0.00");
  });
  it("uses idempotent wishlist saves and requires paid collection for reviews", async () => {
    expect(
      (await api("put", `/api/wishlist/${ids.book}`, ids.buyer)).status,
    ).toBe(204);
    expect(
      (await api("put", `/api/wishlist/${ids.book}`, ids.buyer)).status,
    ).toBe(204);
    expect(
      (await api("get", "/api/wishlist", ids.buyer)).body.pagination.total,
    ).toBe(1);
    expect((await api("get", "/api/wishlist", ids.buyer2)).body.data).toEqual(
      [],
    );
    expect(
      (
        await api("post", `/api/books/${ids.book}/reviews`, ids.buyer).send({
          rating: 5,
          comment: "Not purchased",
        })
      ).status,
    ).toBe(403);
    expect(
      (await api("delete", `/api/wishlist/${ids.book}`, ids.buyer)).status,
    ).toBe(204);
  });
});
