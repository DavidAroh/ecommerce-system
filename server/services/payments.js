import { createHash, randomUUID } from "node:crypto";
import { HttpError } from "../utils/http-error.js";
import {
  transaction,
  one,
  toKobo,
  communicate,
  audit,
} from "../utils/database.js";
import {
  lockRequest,
  requestHash,
  reserveSelection,
  restoreItems,
  insertOrder,
  restoreOrder,
} from "./orders.js";
import { paystack, validatePayment, verifyWebhook } from "./paystack.js";

const dto = (row) => ({
  checkout_id: row.id,
  reference: row.reference,
  status: row.status,
  initialization_state: row.initialization_state,
  authorization_url:
    row.status === "pending" && new Date(row.expires_at).getTime() > Date.now()
      ? row.authorization_url
      : null,
  expires_at: row.expires_at,
  order_id: row.order_id,
  total: row.total,
  currency: "NGN",
  type: "checkout",
});
async function release(client, checkout) {
  if (checkout.stock_released) return;
  await restoreItems(client, checkout.items_snapshot);
  await client.query(
    "UPDATE public.checkout_sessions SET stock_released=true WHERE id=$1",
    [checkout.id],
  );
}
export function payments(services, config) {
  const gateway = paystack(services, config);
  async function submitRefund(row, reference) {
    try {
      const data = await gateway.refund({
        ...row,
        transaction_reference: reference,
      });
      if (!/^\d{1,30}$/.test(String(data.id)))
        throw new Error("Invalid refund identifier");
      return one(
        services.database(),
        `UPDATE public.refunds SET gateway_refund_id=$2,
        status=CASE WHEN status='completed' THEN status ELSE 'processing' END,updated_at=now() WHERE id=$1 RETURNING id,status`,
        [row.id, String(data.id)],
      );
    } catch {
      return one(
        services.database(),
        `UPDATE public.refunds SET status=CASE WHEN status='completed' THEN status ELSE 'unknown' END,
        updated_at=now() WHERE id=$1 RETURNING id,status`,
        [row.id],
      );
    }
  }

  async function sync(reference) {
    const found = await services.query(
      "SELECT * FROM public.checkout_sessions WHERE reference=$1",
      [reference],
    );
    const checkout = found.rows[0];
    if (!checkout) return null;
    if (["paid", "refunded"].includes(checkout.status)) return dto(checkout);
    const verified = await gateway.verify(reference),
      success = validatePayment(verified, checkout);
    if (!success)
      return {
        ...dto(checkout),
        provider_status: ["failed", "abandoned", "reversed"].includes(
          verified.status,
        )
          ? "failed"
          : "pending",
      };
    return transaction(services.database(), async (client) => {
      const row = await one(
        client,
        "SELECT *,expires_at<=now() AS expired FROM public.checkout_sessions WHERE id=$1 FOR UPDATE",
        [checkout.id],
      );
      if (["paid", "refunded"].includes(row.status)) return dto(row);
      await client.query(
        "UPDATE public.checkout_sessions SET gateway_transaction_id=$2,paid_at=$3,updated_at=now() WHERE id=$1",
        [row.id, String(verified.id), new Date(verified.paid_at)],
      );
      if (
        row.status !== "pending" ||
        new Date(verified.paid_at).getTime() >
          new Date(row.expires_at).getTime() ||
        row.stock_released
      ) {
        await release(client, row);
        await client.query(
          "UPDATE public.checkout_sessions SET status='refund_required' WHERE id=$1",
          [row.id],
        );
        if (row.status !== "refund_required")
          await communicate(
            client,
            row.user_id,
            "payment_status",
            "A late payment needs administrator refund review. No order was created.",
            row.id,
            `late-payment:${row.id}`,
          );
        return {
          ...dto(row),
          status: "refund_required",
          authorization_url: null,
        };
      }
      const selection = {
        seller_id: row.seller_id,
        fulfilment_option_id: row.fulfilment_option_id,
        fulfilment_snapshot: row.fulfilment_snapshot,
        items: row.items_snapshot,
        contact: row.contact,
        total: row.total,
      };
      const orderId = await insertOrder(
        client,
        row.user_id,
        row.idempotency_key,
        row.request_hash,
        selection,
        "paystack",
        { reference, paidAt: new Date(verified.paid_at) },
      );
      await client.query(
        "UPDATE public.checkout_sessions SET status='paid',order_id=$2,updated_at=now() WHERE id=$1",
        [row.id, orderId],
      );
      return {
        ...dto(row),
        status: "paid",
        order_id: orderId,
        authorization_url: null,
      };
    });
  }
  async function syncRefund(id) {
    let row = await one(
      services.database(),
      `SELECT r.*,c.reference AS transaction_reference,c.gateway_transaction_id FROM public.refunds r
      JOIN public.checkout_sessions c ON c.id=r.checkout_id WHERE r.id=$1`,
      [id],
    );
    if (row.status === "completed") return { id, status: "completed" };
    let data;
    if (row.gateway_refund_id)
      data = await gateway.refundStatus(row.gateway_refund_id);
    else {
      const results = await gateway.findRefund(row);
      if (!Array.isArray(results))
        throw new HttpError(
          502,
          "INVALID_PROVIDER_RESPONSE",
          "The provider returned an invalid refund list.",
        );
      const candidate = results.find(
        (item) => item.reference === row.reference,
      );
      if (!candidate) {
        const repaired = await services.query(
          `UPDATE public.refunds SET status='unknown' WHERE id=$1 AND status='submitting'
          AND updated_at<now()-interval '1 minute' RETURNING status`,
          [id],
        );
        return { id, status: repaired.rows[0]?.status || row.status };
      }
      data = await gateway.refundStatus(String(candidate.id));
    }
    const transactionId =
      typeof data?.transaction === "object"
        ? data.transaction.id
        : data?.transaction;
    if (
      data?.domain !== "test" ||
      data?.currency !== "NGN" ||
      !Number.isSafeInteger(data?.amount) ||
      BigInt(data.amount) !== toKobo(row.amount) ||
      String(transactionId) !== row.gateway_transaction_id ||
      !/^[0-9]{1,30}$/.test(String(data.id))
    )
      throw new HttpError(
        409,
        "REFUND_MISMATCH",
        "The provider refund does not match this payment.",
      );
    if (row.gateway_refund_id && String(data.id) !== row.gateway_refund_id)
      throw new HttpError(
        409,
        "REFUND_MISMATCH",
        "The provider refund identifier does not match.",
      );
    return transaction(services.database(), async (client) => {
      const current = await one(
        client,
        "SELECT * FROM public.refunds WHERE id=$1 FOR UPDATE",
        [id],
      );
      if (current.status === "completed") return { id, status: "completed" };
      const status =
        data.status === "processed"
          ? "completed"
          : data.status === "failed"
            ? "failed"
            : "processing";
      await client.query(
        "UPDATE public.refunds SET status=$2,gateway_refund_id=$3,updated_at=now() WHERE id=$1",
        [id, status, String(data.id)],
      );
      if (status === "completed") {
        if (row.order_id) {
          const order = await one(
            client,
            "SELECT * FROM public.orders WHERE id=$1 FOR UPDATE",
            [row.order_id],
          );
          if (row.return_received) await restoreOrder(client, order);
          await client.query(
            "UPDATE public.orders SET payment_status='refunded',status='refunded',updated_at=now() WHERE id=$1",
            [row.order_id],
          );
          await client.query(
            "UPDATE public.payments SET status='refunded' WHERE order_id=$1",
            [row.order_id],
          );
        }
        const checkout = await one(
          client,
          "UPDATE public.checkout_sessions SET status='refunded',updated_at=now() WHERE id=$1 RETURNING user_id",
          [row.checkout_id],
        );
        await communicate(
          client,
          checkout.user_id,
          "payment_status",
          "The payment provider confirmed your test refund.",
          row.order_id || row.checkout_id,
          `refund-completed:${id}`,
        );
      }
      return { id, status };
    });
  }
  return {
    async create(user, email, input, key) {
      gateway.enabled();
      const hash = requestHash(input);
      const row = await transaction(services.database(), async (client) => {
        await lockRequest(client, user.id, key);
        const order = await client.query(
          "SELECT id FROM public.orders WHERE user_id=$1 AND idempotency_key=$2 AND workflow_kind='academic_order'",
          [user.id, key],
        );
        const prior = await client.query(
          "SELECT * FROM public.checkout_sessions WHERE user_id=$1 AND idempotency_key=$2",
          [user.id, key],
        );
        if (prior.rows[0]) {
          if (prior.rows[0].request_hash !== hash)
            throw new HttpError(
              409,
              "IDEMPOTENCY_CONFLICT",
              "Use a new request key for changed checkout details.",
            );
          return prior.rows[0];
        }
        if (order.rows.length)
          throw new HttpError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This request key belongs to an existing order.",
          );
        const selection = await reserveSelection(client, user, input, config);
        if (toKobo(selection.total) <= 0n)
          throw new HttpError(
            422,
            "PAYMENT_AMOUNT_REQUIRED",
            "Online payments require a positive book total.",
          );
        return one(
          client,
          `INSERT INTO public.checkout_sessions(user_id,seller_id,fulfilment_option_id,fulfilment_snapshot,items_snapshot,contact,total,idempotency_key,request_hash,reference,expires_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now()+($11*interval '1 minute')) RETURNING *`,
          [
            user.id,
            selection.seller_id,
            selection.fulfilment_option_id,
            JSON.stringify(selection.fulfilment_snapshot),
            JSON.stringify(selection.items),
            JSON.stringify(input.contact),
            selection.total,
            key,
            hash,
            `RSU-${randomUUID().replaceAll("-", "").toUpperCase()}`,
            config.CHECKOUT_EXPIRY_MINUTES,
          ],
        );
      });
      if (row.initialization_state === "ready" || row.status !== "pending")
        return dto(row);
      return this.initialize(user.id, row.id, email);
    },
    async initialize(userId, id, email) {
      gateway.enabled();
      const row = await one(
        services.database(),
        "SELECT *,expires_at<=now() AS expired FROM public.checkout_sessions WHERE id=$1 AND user_id=$2",
        [id, userId],
      );
      if (row.initialization_state === "ready" || row.status !== "pending")
        return dto(row);
      if (row.expired)
        throw new HttpError(
          409,
          "CHECKOUT_EXPIRED",
          "Start a new checkout after this reservation is released.",
        );
      const claimed = await services.query(
        "UPDATE public.checkout_sessions SET initialization_state='in_progress' WHERE id=$1 AND initialization_state='not_started' AND status='pending' AND expires_at>now() RETURNING *",
        [id],
      );
      if (!claimed.rows[0])
        throw new HttpError(
          409,
          "PAYMENT_INITIALIZATION_PENDING",
          "Check the existing checkout before retrying.",
        );
      try {
        const initialized = await gateway.initialize(row, email);
        return dto(
          await one(
            services.database(),
            "UPDATE public.checkout_sessions SET initialization_state='ready',authorization_url=$2,updated_at=now() WHERE id=$1 RETURNING *",
            [id, initialized.authorization_url],
          ),
        );
      } catch (error) {
        await services.query(
          "UPDATE public.checkout_sessions SET initialization_state='unknown',updated_at=now() WHERE id=$1",
          [id],
        );
        throw new HttpError(
          503,
          "PAYMENT_INITIALIZATION_UNCERTAIN",
          "Check this checkout before starting another payment.",
          { checkout_id: id, reference: row.reference },
        );
      }
    },
    async get(userId, id) {
      return dto(
        await one(
          services.database(),
          "SELECT * FROM public.checkout_sessions WHERE id=$1 AND user_id=$2",
          [id, userId],
        ),
      );
    },
    async verify(userId, reference) {
      await one(
        services.database(),
        "SELECT id FROM public.checkout_sessions WHERE reference=$1 AND user_id=$2",
        [reference, userId],
      );
      return sync(reference);
    },
    async cancel(userId, id) {
      return transaction(services.database(), async (client) => {
        const row = await one(
          client,
          "SELECT * FROM public.checkout_sessions WHERE id=$1 AND user_id=$2 FOR UPDATE",
          [id, userId],
        );
        if (row.status === "paid")
          throw new HttpError(
            409,
            "ORDER_ALREADY_CREATED",
            "Cancel the created order instead.",
          );
        if (row.status === "pending") {
          await release(client, row);
          await client.query(
            "UPDATE public.checkout_sessions SET status='cancelled',updated_at=now() WHERE id=$1",
            [id],
          );
        }
        return {
          checkout_id: id,
          status: row.status === "pending" ? "cancelled" : row.status,
        };
      });
    },
    async expire(limit = 50) {
      return transaction(services.database(), async (client) => {
        const rows = await client.query(
          "SELECT * FROM public.checkout_sessions WHERE status='pending' AND expires_at<=now() ORDER BY expires_at,id LIMIT $1 FOR UPDATE SKIP LOCKED",
          [limit],
        );
        for (const row of rows.rows) {
          await release(client, row);
          await client.query(
            "UPDATE public.checkout_sessions SET status='expired',updated_at=now() WHERE id=$1",
            [row.id],
          );
        }
        return rows.rows.length;
      });
    },
    async webhook(raw, headers, body) {
      if (!verifyWebhook(raw, headers, config))
        throw new HttpError(
          401,
          "INVALID_WEBHOOK_SIGNATURE",
          "The webhook signature is invalid.",
        );
      if (
        !["charge.success", "refund.processed", "refund.failed"].includes(
          body?.event,
        )
      )
        return { received: true };
      const reference =
        typeof body.data?.reference === "string" &&
        /^RSU-[A-F0-9]{32}$/.test(body.data.reference)
          ? body.data.reference
          : null;
      const refundId =
        body.event.startsWith("refund.") &&
        /^\d{1,30}$/.test(String(body.data?.id))
          ? String(body.data.id)
          : null;
      if (
        (body.event === "charge.success" && !reference) ||
        (body.event.startsWith("refund.") && !refundId)
      )
        return { received: true };
      await services.query(
        `INSERT INTO public.payment_events(dedupe_key,event_type,reference,refund_id) VALUES($1,$2,$3,$4) ON CONFLICT(dedupe_key) DO NOTHING`,
        [
          createHash("sha256").update(raw).digest("hex"),
          body.event,
          reference,
          refundId,
        ],
      );
      return { received: true };
    },
    async processEvent(event) {
      if (event.event_type === "charge.success") {
        const result = await sync(event.reference);
        if (result?.status === "pending")
          throw new HttpError(
            503,
            "PAYMENT_STILL_PENDING",
            "Provider verification is still pending.",
          );
        return result;
      }
      const row = await services.query(
        "SELECT id FROM public.refunds WHERE gateway_refund_id=$1",
        [event.refund_id],
      );
      if (row.rows[0]) return syncRefund(row.rows[0].id);
    },
    async refund(actor, reference, input) {
      gateway.enabled();
      const checkout = await one(
        services.database(),
        "SELECT * FROM public.checkout_sessions WHERE reference=$1",
        [reference],
      );
      if (!["paid", "refund_required"].includes(checkout.status)) {
        const existing = await services.query(
          "SELECT id,status FROM public.refunds WHERE checkout_id=$1",
          [checkout.id],
        );
        if (existing.rows[0]) return existing.rows[0];
        throw new HttpError(
          409,
          "REFUND_NOT_ELIGIBLE",
          "This checkout has no verified payment to refund.",
        );
      }
      const row = await transaction(services.database(), async (client) => {
        const locked = await one(
          client,
          "SELECT * FROM public.checkout_sessions WHERE id=$1 FOR UPDATE",
          [checkout.id],
        );
        const existing = await client.query(
          "SELECT * FROM public.refunds WHERE checkout_id=$1",
          [locked.id],
        );
        if (existing.rows[0]) return { ...existing.rows[0], existing: true };
        if (locked.order_id) {
          const order = await one(
            client,
            "SELECT * FROM public.orders WHERE id=$1 FOR UPDATE",
            [locked.order_id],
          );
          if (order.fulfilment_status !== "collected") {
            await restoreOrder(client, order);
            await client.query(
              "UPDATE public.orders SET fulfilment_status='cancelled',status='cancelled' WHERE id=$1",
              [order.id],
            );
          }
          await client.query(
            "UPDATE public.orders SET payment_status='refund_pending',updated_at=now() WHERE id=$1",
            [order.id],
          );
        }
        const refund = await one(
          client,
          `INSERT INTO public.refunds(checkout_id,order_id,requested_by,reason,return_received,reference,amount)
          VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [
            locked.id,
            locked.order_id,
            actor.id,
            input.reason,
            input.return_received,
            `RSU-REFUND-${randomUUID().replaceAll("-", "").toUpperCase()}`,
            locked.total,
          ],
        );
        await audit(client, actor.id, "refund_requested", "refund", refund.id, {
          reason: input.reason,
          return_received: input.return_received,
        });
        return refund;
      });
      if (row.existing) return { id: row.id, status: row.status };
      return submitRefund(row, reference);
    },
    async retryRefund(actor, id) {
      gateway.enabled();
      await syncRefund(id);
      const row = await transaction(services.database(), async (client) => {
        const result = await client.query(
          `UPDATE public.refunds SET status='submitting',updated_at=now() WHERE id=$1 AND gateway_refund_id IS NULL
          AND (status='unknown' OR (status='submitting' AND updated_at<now()-interval '1 minute')) RETURNING *`,
          [id],
        );
        if (!result.rows[0]) return null;
        await audit(client, actor.id, "refund_retry", "refund", id);
        return result.rows[0];
      });
      if (!row)
        return one(
          services.database(),
          "SELECT id,status FROM public.refunds WHERE id=$1",
          [id],
        );
      const checkout = await one(
        services.database(),
        "SELECT reference FROM public.checkout_sessions WHERE id=$1",
        [row.checkout_id],
      );
      return submitRefund(row, checkout.reference);
    },
    syncRefund,
    async listRefunds() {
      return (
        await services.query(`SELECT r.id,r.checkout_id,r.order_id,r.amount::text,r.status,r.created_at,c.reference
      FROM public.refunds r JOIN public.checkout_sessions c ON c.id=r.checkout_id ORDER BY r.created_at DESC LIMIT 100`)
      ).rows;
    },
  };
}
