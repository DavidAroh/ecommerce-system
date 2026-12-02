import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { randomUUID, createHmac } from "node:crypto";
import request from "supertest";
import { fixture, ids, checkoutInput } from "./helpers/marketplace.js";

let f;
beforeAll(async () => {
  f = await fixture({
    EMAIL_ENABLED: "true",
    RESEND_API_KEY: "test-only",
    EMAIL_FROM: "RSU Test <noreply@example.test>",
  });
}, 60000);
afterAll(async () => {
  await f?.close();
});
const api = (method, path, user = ids.buyer) =>
  request(f.app)[method](path).set("Authorization", f.header(user));
const checkout = (
  body = checkoutInput(),
  key = randomUUID(),
  user = ids.buyer,
) => api("post", "/api/checkout", user).set("Idempotency-Key", key).send(body);
const stock = async () =>
  Number(
    (
      await f.database.query(
        "SELECT stock_qty FROM public.products WHERE id=$1",
        [ids.book],
      )
    ).rows[0].stock_qty,
  );

async function card(quantity = 1) {
  const response = await checkout(
    checkoutInput({
      payment_method: "paystack",
      items: [{ book_id: ids.book, quantity }],
    }),
  );
  expect(response.status).toBe(201);
  return response.body.data;
}
async function paid() {
  const session = await card();
  f.gateway.transactions.get(session.reference).status = "success";
  const confirmed = await api(
    "get",
    `/api/payments/${session.reference}/verify`,
  );
  expect(confirmed.status).toBe(200);
  return { ...session, order_id: confirmed.body.data.order_id };
}
describe("atomic checkout and order lifecycle", () => {
  it("normalizes UUID case for selection and idempotent retries", async () => {
    const id = "50000000-0000-4000-8000-00000000000a",
      key = randomUUID();
    await f.database.query(
      `INSERT INTO public.products(id,seller_id,department_id,name,author,edition,academic_level,format,condition,price,sku,stock_qty,moderation_status)
      VALUES($1,$2,$3,'Case-sensitive identifier test','Sample','1st',200,'paperback','new',5000,'UUID-CASE-TEST',3,'published')`,
      [id, ids.seller, ids.department],
    );
    const first = await checkout(
      checkoutInput({ items: [{ book_id: id.toUpperCase(), quantity: 1 }] }),
      key.toUpperCase(),
    );
    expect(first.status).toBe(201);
    const next = await checkout(
      checkoutInput({ items: [{ book_id: id, quantity: 1 }] }),
      key,
    );
    expect(next.body.data.order_id).toBe(first.body.data.order_id);
    await api("post", `/api/orders/${first.body.data.order_id}/cancel`);
  });
  it("requires a key, server-owned pricing and a single seller and rolls back rejected selections", async () => {
    const before = await stock();
    expect(
      (await api("post", "/api/checkout").send(checkoutInput())).status,
    ).toBe(400);
    expect((await checkout(checkoutInput({ total: 1 }))).status).toBe(400);
    expect(
      (
        await checkout(
          checkoutInput({
            items: [
              { book_id: ids.book, quantity: 1 },
              { book_id: ids.book2, quantity: 1 },
            ],
          }),
        )
      ).status,
    ).toBe(409);
    expect(
      (await checkout(checkoutInput({ fulfilment_option_id: ids.option2 })))
        .status,
    ).toBe(404);
    expect(
      (
        await checkout(
          checkoutInput({ items: [{ book_id: ids.book, quantity: 100 }] }),
        )
      ).status,
    ).toBe(409);
    expect(
      (await checkout(checkoutInput(), randomUUID(), ids.seller)).status,
    ).toBe(409);
    expect(await stock()).toBe(before);
  });
  it("creates one cash order, snapshots items, clears purchased quantities and rejects changed retries", async () => {
    await api("post", "/api/cart/items").send({
      book_id: ids.book,
      quantity: 3,
    });
    const key = randomUUID(),
      before = await stock();
    const created = await checkout(
      checkoutInput({ items: [{ book_id: ids.book, quantity: 2 }] }),
      key,
    );
    expect(created.status).toBe(201);
    const id = created.body.data.order_id;
    const duplicate = await checkout(
      checkoutInput({ items: [{ book_id: ids.book, quantity: 2 }] }),
      key,
    );
    expect(duplicate.body.data.order_id).toBe(id);
    expect(await stock()).toBe(before - 2);
    expect((await api("get", "/api/cart")).body.data.items[0].quantity).toBe(1);
    expect((await checkout(checkoutInput(), key)).status).toBe(409);
    const detail = await api("get", `/api/orders/${id}`);
    expect(detail.body.data.total).toBe("17000.00");
    expect(detail.body.data.payment_status).toBe("not_started");
    expect(detail.body.data.items[0].book_snapshot.edition).toBe("1st Edition");
    expect((await api("get", `/api/orders/${id}`, ids.buyer2)).status).toBe(
      404,
    );
    expect(
      (await api("get", `/api/seller/orders/${id}`, ids.seller2)).status,
    ).toBe(404);
    const seller = await api("get", `/api/seller/orders/${id}`, ids.seller);
    expect(seller.status).toBe(200);
    expect(seller.body.data).not.toHaveProperty("contact_email");
    expect(seller.body.data).not.toHaveProperty("contact_phone");
    await api("post", `/api/orders/${id}/cancel`);
    await api("post", `/api/orders/${id}/cancel`);
    expect(await stock()).toBe(before);
    expect(
      (
        await api("patch", `/api/seller/orders/${id}/status`, ids.seller).send({
          status: "accepted",
        })
      ).status,
    ).toBe(409);
  });
  it("rolls back every checkout write when order creation fails after stock reservation", async () => {
    const before = await stock();
    await f.database.query(
      `CREATE FUNCTION public.reject_test_order() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Injected order failure'; END; $$`,
    );
    await f.database.query(
      "CREATE TRIGGER reject_test_order BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.reject_test_order()",
    );
    try {
      expect((await checkout()).status).toBe(500);
      expect(await stock()).toBe(before);
    } finally {
      await f.database.query("DROP TRIGGER reject_test_order ON public.orders");
      await f.database.query("DROP FUNCTION public.reject_test_order()");
    }
  });
  it("allows only legitimate order transitions and records collection payment before review eligibility", async () => {
    const created = await checkout();
    const id = created.body.data.order_id;
    expect(
      (
        await api("patch", `/api/seller/orders/${id}/status`, ids.seller).send({
          status: "collected",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await api("patch", `/api/seller/orders/${id}/status`, ids.seller).send({
          status: "accepted",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await api("patch", `/api/seller/orders/${id}/status`, ids.seller).send({
          status: "ready",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await api("post", `/api/seller/orders/${id}/collect`, ids.seller).send({
          payment_received: false,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await api("post", `/api/seller/orders/${id}/collect`, ids.seller).send({
          payment_received: true,
        })
      ).status,
    ).toBe(200);
    expect((await api("post", `/api/orders/${id}/cancel`)).status).toBe(409);
    expect(
      (
        await api("post", `/api/books/${ids.book}/reviews`).send({
          rating: 5,
          comment: "Collected the sample book.",
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await api("post", `/api/books/${ids.book}/reviews`).send({
          rating: 4,
          comment: "Duplicate",
        })
      ).status,
    ).toBe(409);
    const issue = await api("post", `/api/orders/${id}/issues`).send({
      reason: "missing_pages",
      description: "Sample issue for review.",
    });
    expect(issue.status).toBe(201);
    expect(
      (await api("get", `/api/orders/${id}/issues`, ids.buyer2)).status,
    ).toBe(404);
    expect(
      (
        await api(
          "post",
          `/api/admin/issues/${issue.body.data.id}/resolve`,
          ids.admin,
        ).send({
          status: "resolved",
          resolution: "Sample issue reviewed with the buyer.",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await api(
          "post",
          `/api/admin/orders/${id}/cash-refund`,
          ids.admin,
        ).send({
          reason: "Sample confirmed cash refund",
          return_received: true,
        })
      ).status,
    ).toBe(200);
    expect(
      (await api("get", `/api/orders/${id}`)).body.data.payment_status,
    ).toBe("refunded");
  });
  it("prevents overselling under competing requests and restores stock exactly once", async () => {
    await f.database.query(
      "UPDATE public.products SET stock_qty=1 WHERE id=$1",
      [ids.book],
    );
    const results = await Promise.all([
      checkout(),
      checkout(checkoutInput(), randomUUID(), ids.buyer2),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await stock()).toBe(0);
    const winner = results.find((result) => result.status === 201),
      user = results[0].status === 201 ? ids.buyer : ids.buyer2;
    await api("post", `/api/orders/${winner.body.data.order_id}/cancel`, user);
    expect(await stock()).toBe(1);
    await f.database.query(
      "UPDATE public.products SET stock_qty=30 WHERE id=$1",
      [ids.book],
    );
  });
});
describe("Paystack test verification and replay safety", () => {
  it("does not create an order for pending payment and verifies ownership, amount, currency and domain", async () => {
    const before = await stock(),
      ordersBefore = (
        await f.database.query(
          "SELECT count(*)::int count FROM public.orders WHERE workflow_kind='academic_order'",
        )
      ).rows[0].count;
    const session = await card();
    expect(await stock()).toBe(before - 1);
    expect(session.authorization_url).toMatch(
      /^https:\/\/checkout.paystack.com/,
    );
    expect(
      (await api("get", `/api/payments/${session.reference}/verify`)).body.data
        .status,
    ).toBe("pending");
    expect(
      (
        await api(
          "get",
          `/api/payments/${session.reference}/verify`,
          ids.buyer2,
        )
      ).status,
    ).toBe(404);
    const data = f.gateway.transactions.get(session.reference);
    data.status = "success";
    for (const [key, value] of [
      ["amount", 1],
      ["currency", "USD"],
      ["domain", "live"],
    ]) {
      const prior = data[key];
      data[key] = value;
      expect(
        (await api("get", `/api/payments/${session.reference}/verify`)).status,
      ).toBe(409);
      data[key] = prior;
    }
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.orders WHERE workflow_kind='academic_order'",
        )
      ).rows[0].count,
    ).toBe(ordersBefore);
    const confirmed = await api(
      "get",
      `/api/payments/${session.reference}/verify`,
    );
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.status).toBe("paid");
    expect(
      (await api("get", `/api/payments/${session.reference}/verify`)).body.data
        .order_id,
    ).toBe(confirmed.body.data.order_id);
    expect(await stock()).toBe(before - 1);
    await api("post", `/api/orders/${confirmed.body.data.order_id}/cancel`);
    expect(await stock()).toBe(before);
  });
  it("deduplicates checkout initialization and retains uncertain requests without charging again", async () => {
    const body = checkoutInput({ payment_method: "paystack" }),
      key = randomUUID(),
      calls = f.gateway.initializeCalls;
    const first = await checkout(body, key),
      again = await checkout(body, key);
    expect(again.body.data.checkout_id).toBe(first.body.data.checkout_id);
    expect(f.gateway.initializeCalls).toBe(calls + 1);
    await api("post", `/api/checkouts/${first.body.data.checkout_id}/cancel`);
    f.gateway.failInitialize = true;
    const uncertainKey = randomUUID(),
      uncertain = await checkout(body, uncertainKey);
    expect(uncertain.status).toBe(503);
    const uncertainId = uncertain.body.error.details.checkout_id;
    f.gateway.failInitialize = false;
    const retried = await checkout(body, uncertainKey);
    expect(retried.status).toBe(409);
    expect(f.gateway.initializeCalls).toBe(calls + 2);
    await api("post", `/api/checkouts/${uncertainId}/cancel`);
  });
  it("checks raw-body HMAC, queues authentic events and ignores forged payment claims", async () => {
    const session = await card();
    const body = {
      event: "charge.success",
      data: { reference: session.reference },
    };
    const raw = JSON.stringify(body);
    expect(
      (
        await request(f.app)
          .post("/api/payments/webhook")
          .set("Content-Type", "application/json")
          .set("x-paystack-signature", "0".repeat(128))
          .send(raw)
      ).status,
    ).toBe(401);
    const signature = createHmac("sha512", f.config.PAYSTACK_SECRET_KEY)
      .update(raw)
      .digest("hex");
    expect(
      (
        await request(f.app)
          .post("/api/payments/webhook")
          .set("Content-Type", "application/json")
          .set("x-paystack-signature", signature)
          .send(raw)
      ).status,
    ).toBe(200);
    await f.app.locals.jobs.run();
    expect(
      (await api("get", `/api/checkouts/${session.checkout_id}`)).body.data
        .status,
    ).toBe("pending");
    f.gateway.transactions.get(session.reference).status = "success";
    const secondRaw = JSON.stringify({
        ...body,
        data: { reference: session.reference, status: "success" },
      }),
      secondSignature = createHmac("sha512", f.config.PAYSTACK_SECRET_KEY)
        .update(secondRaw)
        .digest("hex");
    for (let i = 0; i < 2; i++)
      await request(f.app)
        .post("/api/payments/webhook")
        .set("Content-Type", "application/json")
        .set("x-paystack-signature", secondSignature)
        .send(secondRaw);
    await f.app.locals.jobs.run();
    const completed = await api("get", `/api/checkouts/${session.checkout_id}`);
    expect(completed.body.data.status).toBe("paid");
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.orders WHERE id=$1",
          [completed.body.data.order_id],
        )
      ).rows[0].count,
    ).toBe(1);
  });
  it("expires reservations once and routes late successful payments to refund review", async () => {
    const before = await stock(),
      session = await card();
    await f.database.query(
      "UPDATE public.checkout_sessions SET expires_at=now()-interval '1 minute' WHERE id=$1",
      [session.checkout_id],
    );
    await f.app.locals.jobs.run();
    await f.app.locals.jobs.run();
    expect(await stock()).toBe(before);
    f.gateway.transactions.get(session.reference).status = "success";
    const late = await api("get", `/api/payments/${session.reference}/verify`);
    expect(late.body.data.status).toBe("refund_required");
    expect(late.body.data.order_id).toBeNull();
    expect(await stock()).toBe(before);
  });
  it("processes administrator refunds only after independent provider confirmation", async () => {
    const session = await paid();
    expect(
      (
        await api(
          "post",
          `/api/admin/payments/${session.reference}/refund`,
        ).send({ reason: "Test refund" })
      ).status,
    ).toBe(403);
    const created = await api(
      "post",
      `/api/admin/payments/${session.reference}/refund`,
      ids.admin,
    ).send({
      reason: "Administrator reviewed the sample return.",
      return_received: true,
    });
    expect(created.status).toBe(202);
    const refundId = created.body.data.id,
      calls = f.gateway.refundCalls;
    await api(
      "post",
      `/api/admin/payments/${session.reference}/refund`,
      ids.admin,
    ).send({ reason: "Retry", return_received: true });
    expect(f.gateway.refundCalls).toBe(calls);
    expect(
      (await api("get", `/api/orders/${session.order_id}`)).body.data
        .payment_status,
    ).toBe("refund_pending");
    const row = (
      await f.database.query(
        "SELECT gateway_refund_id FROM public.refunds WHERE id=$1",
        [refundId],
      )
    ).rows[0];
    f.gateway.refunds.get(row.gateway_refund_id).status = "processed";
    const synced = await api(
      "post",
      `/api/admin/refunds/${refundId}/sync`,
      ids.admin,
    );
    expect(synced.body.data.status).toBe("completed");
    expect(
      (await api("get", `/api/orders/${session.order_id}`)).body.data
        .payment_status,
    ).toBe("refunded");
  });
  it("reconciles uncertain refunds before retrying and reuses the original refund reference", async () => {
    const after = await paid();
    f.gateway.failRefund = "after";
    const first = await api(
      "post",
      `/api/admin/payments/${after.reference}/refund`,
      ids.admin,
    ).send({ reason: "Simulated lost refund response." });
    expect(first.body.data.status).toBe("unknown");
    f.gateway.failRefund = null;
    const calls = f.gateway.refundCalls;
    const recovered = await api(
      "post",
      `/api/admin/refunds/${first.body.data.id}/retry`,
      ids.admin,
    );
    expect(recovered.body.data.status).toBe("processing");
    expect(f.gateway.refundCalls).toBe(calls);
    const before = await paid();
    f.gateway.failRefund = "before";
    const second = await api(
      "post",
      `/api/admin/payments/${before.reference}/refund`,
      ids.admin,
    ).send({ reason: "Simulated refund request never accepted." });
    expect(second.body.data.status).toBe("unknown");
    f.gateway.failRefund = null;
    const retried = await api(
      "post",
      `/api/admin/refunds/${second.body.data.id}/retry`,
      ids.admin,
    );
    expect(retried.body.data.status).toBe("processing");
    expect(f.gateway.refundCalls).toBe(calls + 2);
  });
  it("reports confirmed totals separately from pending orders and refund requests", async () => {
    const response = await api("get", "/api/admin/reports", ids.admin);
    expect(response.status).toBe(200);
    expect(response.body.currency).toBe("NGN");
    expect(response.body.timezone).toBe("UTC");
    expect(
      response.body.data.reduce(
        (sum, row) => sum + Number(row.confirmed_total),
        0,
      ),
    ).toBe(8500);
    const dashboard = await api("get", "/api/admin/dashboard", ids.admin);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.gross_paid_total).toBe("8500.00");
  });
  it("queues receipts transactionally and retries provider email failures without storing card details", async () => {
    await checkout();
    f.gateway.failEmail = true;
    await f.database.query(
      "UPDATE public.email_outbox SET available_at=now() WHERE status='pending'",
    );
    await f.app.locals.jobs.run();
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.email_outbox WHERE status='pending' AND attempts>0",
        )
      ).rows[0].count,
    ).toBeGreaterThan(0);
    f.gateway.failEmail = false;
    await f.database.query(
      "UPDATE public.email_outbox SET available_at=now() WHERE status='pending'",
    );
    await f.app.locals.jobs.run({ limit: 100 });
    expect(f.gateway.emails.length).toBeGreaterThan(0);
    const columns = await f.database.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('payments','checkout_sessions','payment_events')",
    );
    expect(columns.rows.map((row) => row.column_name).join(" ")).not.toMatch(
      /card_number|cvv|authorization_code/,
    );
  });
});

it("exposes payment references only through authorized buyer/admin order details", async () => {
  const order = await f.database.query(
    `SELECT o.id,p.gateway_ref FROM public.orders o JOIN public.payments p ON p.order_id=o.id
    WHERE o.user_id=$1 AND o.seller_id=$2 ORDER BY o.id LIMIT 1`,
    [ids.buyer, ids.seller],
  );
  expect(order.rows).toHaveLength(1);
  const id = order.rows[0].id;
  const buyer = await api("get", `/api/orders/${id}`);
  expect(buyer.status).toBe(200);
  expect(buyer.body.data).toHaveProperty(
    "payment_reference",
    order.rows[0].gateway_ref,
  );
  expect((await api("get", `/api/admin/orders/${id}`, ids.admin)).status).toBe(
    200,
  );
  const seller = await api("get", `/api/seller/orders/${id}`, ids.seller);
  expect(seller.body.data).not.toHaveProperty("payment_reference");
  expect((await api("get", `/api/orders/${id}`, ids.buyer2)).status).toBe(404);
});
