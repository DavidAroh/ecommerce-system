import { createHash, randomUUID } from "node:crypto";
import { HttpError } from "../utils/http-error.js";
import {
  transaction,
  one,
  toKobo,
  fromKobo,
  paginated,
  audit,
  communicate,
} from "../utils/database.js";
import { publicBookJoins, publicBookCondition } from "./catalog.js";

export const requestHash = (input) =>
  createHash("sha256")
    .update(
      JSON.stringify({
        ...input,
        items: [...input.items].sort((a, b) =>
          a.book_id.localeCompare(b.book_id),
        ),
      }),
    )
    .digest("hex");
export async function lockRequest(client, userId, key) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    `${userId}:${key}`,
  ]);
}
export async function reserveSelection(client, user, input, config) {
  const ids = input.items.map((item) => item.book_id).sort();
  const rows = await client.query(
    `SELECT p.id,p.name AS title,p.author,p.edition,p.isbn,p.format,p.condition,p.price::text,p.stock_qty,p.seller_id,s.display_name AS seller_name
    ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=ANY($1::uuid[]) ORDER BY p.id FOR UPDATE OF p`,
    [ids],
  );
  if (rows.rows.length !== ids.length)
    throw new HttpError(
      409,
      "BOOK_UNAVAILABLE",
      "One or more selected books are unavailable.",
    );
  const sellerId = rows.rows[0].seller_id;
  if (rows.rows.some((book) => book.seller_id !== sellerId))
    throw new HttpError(
      409,
      "MIXED_SELLERS",
      "Place a separate order for each seller.",
    );
  if (sellerId === user.id)
    throw new HttpError(
      409,
      "SELF_PURCHASE",
      "You cannot order your own book listings.",
    );
  const option = await one(
    client,
    "SELECT id,kind,title,location,instructions FROM public.fulfilment_options WHERE id=$1 AND seller_id=$2 AND is_active FOR SHARE",
    [input.fulfilment_option_id, sellerId],
    "This collection option is unavailable.",
  );
  if (
    option.kind === "campus_pickup" &&
    config.CAMPUS_PICKUP_ENABLED !== "true"
  )
    throw new HttpError(
      409,
      "CAMPUS_PICKUP_UNCONFIRMED",
      "Campus collection is not enabled.",
    );
  let total = 0n;
  const items = rows.rows.map((book) => {
    const quantity = input.items.find(
      (item) => item.book_id === book.id,
    ).quantity;
    if (quantity > book.stock_qty)
      throw new HttpError(
        409,
        "INSUFFICIENT_STOCK",
        "The selected quantity is no longer available.",
      );
    total += toKobo(book.price) * BigInt(quantity);
    return {
      book_id: book.id,
      title: book.title,
      author: book.author,
      edition: book.edition,
      isbn: book.isbn,
      format: book.format,
      condition: book.condition,
      unit_price: book.price,
      quantity,
    };
  });
  if (total > 9999999999n)
    throw new HttpError(
      422,
      "ORDER_AMOUNT_TOO_LARGE",
      "Reduce the quantity or split this order.",
    );
  for (const item of items)
    await client.query(
      "UPDATE public.products SET stock_qty=stock_qty-$2,updated_at=now() WHERE id=$1",
      [item.book_id, item.quantity],
    );
  return {
    seller_id: sellerId,
    fulfilment_option_id: option.id,
    fulfilment_snapshot: { ...option, seller_name: rows.rows[0].seller_name },
    items,
    total: fromKobo(total),
    contact: input.contact,
  };
}
export async function restoreItems(client, items) {
  for (const item of [...items].sort((a, b) =>
    a.book_id.localeCompare(b.book_id),
  ))
    await client.query(
      "UPDATE public.products SET stock_qty=stock_qty+$2,updated_at=now() WHERE id=$1",
      [item.book_id, item.quantity],
    );
}
export async function insertOrder(
  client,
  userId,
  key,
  hash,
  selection,
  method,
  { reference = null, paidAt = null } = {},
) {
  const id = randomUUID(),
    paid = Boolean(paidAt);
  await client.query(
    `INSERT INTO public.orders(id,user_id,seller_id,fulfilment_option_id,fulfilment_snapshot,workflow_kind,
    fulfilment_status,payment_status,contact_name,contact_email,contact_phone,idempotency_key,request_hash,
    subtotal,tax,shipping_fee,discount,total,status,payment_method) VALUES($1,$2,$3,$4,$5,'academic_order','requested',$6,$7,$8,$9,$10,$11,$12,0,0,0,$12,$13,$14)`,
    [
      id,
      userId,
      selection.seller_id,
      selection.fulfilment_option_id,
      JSON.stringify(selection.fulfilment_snapshot),
      paid ? "paid" : "not_started",
      selection.contact.name,
      selection.contact.email,
      selection.contact.phone,
      key,
      hash,
      selection.total,
      paid ? "paid" : "pending",
      method,
    ],
  );
  for (const item of selection.items) {
    await client.query(
      "INSERT INTO public.order_items(order_id,product_id,quantity,unit_price,book_snapshot) VALUES($1,$2,$3,$4,$5)",
      [id, item.book_id, item.quantity, item.unit_price, JSON.stringify(item)],
    );
    const current = await client.query(
      `SELECT ci.id,ci.quantity FROM public.cart_items ci JOIN public.carts c ON c.id=ci.cart_id
      WHERE c.user_id=$1 AND ci.product_id=$2 FOR UPDATE OF ci`,
      [userId, item.book_id],
    );
    if (current.rows[0]) {
      if (current.rows[0].quantity > item.quantity)
        await client.query(
          "UPDATE public.cart_items SET quantity=quantity-$2 WHERE id=$1",
          [current.rows[0].id, item.quantity],
        );
      else
        await client.query("DELETE FROM public.cart_items WHERE id=$1", [
          current.rows[0].id,
        ]);
    }
  }
  await client.query(
    "INSERT INTO public.payments(order_id,gateway_ref,amount,status,paid_at) VALUES($1,$2,$3,$4,$5)",
    [id, reference, selection.total, paid ? "successful" : "initiated", paidAt],
  );
  await client.query(
    "INSERT INTO public.order_events(order_id,actor_id,status) VALUES($1,$2,'requested')",
    [id, userId],
  );
  await communicate(
    client,
    userId,
    "order_created",
    "Your academic book order has been created.",
    id,
    `order:${id}:buyer`,
  );
  await communicate(
    client,
    selection.seller_id,
    "order_created",
    "A new academic book order needs your attention.",
    id,
    `order:${id}:seller`,
  );
  return id;
}
export async function restoreOrder(client, order) {
  if (order.stock_restored) return;
  const items = await client.query(
    "SELECT product_id AS book_id,quantity FROM public.order_items WHERE order_id=$1 ORDER BY product_id",
    [order.id],
  );
  await restoreItems(client, items.rows);
  await client.query(
    "UPDATE public.orders SET stock_restored=true WHERE id=$1",
    [order.id],
  );
}
export function orders(services, config) {
  const fields = `id,user_id,seller_id,total::text,subtotal::text,payment_method,payment_status,fulfilment_status,status,created_at,updated_at`;
  return {
    async cash(user, input, key) {
      if (config.PAY_ON_COLLECTION_ENABLED !== "true")
        throw new HttpError(
          409,
          "PAY_ON_COLLECTION_DISABLED",
          "Pay-on-collection is not enabled.",
        );
      const hash = requestHash(input);
      return transaction(services.database(), async (client) => {
        await lockRequest(client, user.id, key);
        const pending = await client.query(
          "SELECT request_hash FROM public.checkout_sessions WHERE user_id=$1 AND idempotency_key=$2",
          [user.id, key],
        );
        if (pending.rows.length)
          throw new HttpError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "This request key belongs to another checkout.",
          );
        const existing = await client.query(
          "SELECT id,request_hash,payment_status FROM public.orders WHERE user_id=$1 AND idempotency_key=$2 AND workflow_kind='academic_order'",
          [user.id, key],
        );
        if (existing.rows[0]) {
          if (existing.rows[0].request_hash !== hash)
            throw new HttpError(
              409,
              "IDEMPOTENCY_CONFLICT",
              "Use a new request key when changing checkout details.",
            );
          return {
            order_id: existing.rows[0].id,
            payment_status: existing.rows[0].payment_status,
            type: "order",
          };
        }
        const selection = await reserveSelection(client, user, input, config);
        const id = await insertOrder(
          client,
          user.id,
          key,
          hash,
          selection,
          "pay_on_collection",
        );
        return { order_id: id, payment_status: "not_started", type: "order" };
      });
    },
    async list(user, query, scope = "buyer") {
      const params = [];
      let where = "workflow_kind='academic_order'";
      if (scope !== "admin") {
        params.push(user.id);
        where += ` AND ${scope === "seller" ? "seller_id" : "user_id"}=$1`;
      }
      if (query.status) {
        params.push(query.status);
        where += ` AND fulfilment_status=$${params.length}`;
      }
      const selected =
        scope === "seller" ? fields.replace("user_id,", "") : fields;
      return paginated(
        services.database(),
        selected,
        "FROM public.orders",
        where,
        params,
        query,
      );
    },
    async detail(user, id, scope = "buyer") {
      const params = [id];
      let where = "id=$1 AND workflow_kind='academic_order'";
      if (scope !== "admin") {
        params.push(user.id);
        where += ` AND ${scope === "seller" ? "seller_id" : "user_id"}=$2`;
      }
      const order = await one(
        services.database(),
        `SELECT ${fields},fulfilment_snapshot,contact_name,contact_email,contact_phone FROM public.orders WHERE ${where}`,
        params,
      );
      if (scope === "seller") {
        delete order.user_id;
        delete order.contact_email;
        delete order.contact_phone;
      }
      const items = await services.query(
        "SELECT product_id AS book_id,quantity,unit_price::text,book_snapshot FROM public.order_items WHERE order_id=$1 ORDER BY product_id",
        [id],
      );
      const events = await services.query(
        "SELECT status,created_at FROM public.order_events WHERE order_id=$1 ORDER BY created_at,id",
        [id],
      );
      return {
        ...order,
        ...(scope !== "seller"
          ? {
              payment_reference:
                (
                  await services.query(
                    "SELECT gateway_ref FROM public.payments WHERE order_id=$1",
                    [id],
                  )
                ).rows[0]?.gateway_ref || null,
            }
          : {}),
        items: items.rows,
        events: events.rows,
        currency: "NGN",
      };
    },
    async transition(
      user,
      id,
      status,
      { scope = "seller", paymentReceived = false } = {},
    ) {
      return transaction(services.database(), async (client) => {
        const params = [id];
        let where = "id=$1 AND workflow_kind='academic_order'";
        if (scope !== "admin") {
          params.push(user.id);
          where += ` AND ${scope === "buyer" ? "user_id" : "seller_id"}=$2`;
        }
        const order = await one(
          client,
          `SELECT * FROM public.orders WHERE ${where} FOR UPDATE`,
          params,
        );
        if (scope === "buyer" && status !== "cancelled")
          throw new HttpError(
            403,
            "FORBIDDEN",
            "Buyers can only cancel their own uncollected orders.",
          );
        if (status === order.fulfilment_status)
          return {
            id,
            status: order.fulfilment_status,
            payment_status: order.payment_status,
          };
        const allowed = {
          requested: ["accepted", "cancelled", "rejected"],
          accepted: ["ready", "cancelled"],
          ready: ["collected", "cancelled"],
        };
        if (!allowed[order.fulfilment_status]?.includes(status))
          throw new HttpError(
            409,
            "INVALID_ORDER_TRANSITION",
            "This order cannot move to that state.",
          );
        if (
          status === "accepted" &&
          order.payment_method === "paystack" &&
          order.payment_status !== "paid"
        )
          throw new HttpError(
            409,
            "PAYMENT_NOT_CONFIRMED",
            "Verify payment before preparing this order.",
          );
        let payment = order.payment_status,
          overall = status === "collected" ? "delivered" : order.status;
        if (["cancelled", "rejected"].includes(status)) {
          await restoreOrder(client, order);
          overall = "cancelled";
          if (payment === "paid") payment = "refund_pending";
        }
        if (status === "collected") {
          if (order.payment_method === "pay_on_collection") {
            if (!paymentReceived)
              throw new HttpError(
                409,
                "PAYMENT_CONFIRMATION_REQUIRED",
                "Confirm that the buyer paid the full book total at collection.",
              );
            payment = "paid";
            await client.query(
              "UPDATE public.payments SET status='successful',paid_at=now() WHERE order_id=$1",
              [id],
            );
          } else if (payment !== "paid")
            throw new HttpError(
              409,
              "PAYMENT_NOT_CONFIRMED",
              "Payment is not confirmed.",
            );
        }
        await client.query(
          "UPDATE public.orders SET fulfilment_status=$2,payment_status=$3,status=$4,updated_at=now() WHERE id=$1",
          [id, status, payment, overall],
        );
        await client.query(
          "INSERT INTO public.order_events(order_id,actor_id,status) VALUES($1,$2,$3)",
          [id, user.id, status],
        );
        await audit(client, user.id, "order_status", "order", id, {
          status,
          payment_received: paymentReceived,
        });
        await communicate(
          client,
          order.user_id,
          "order_status",
          `Your book order is ${status.replaceAll("_", " ")}.`,
          id,
          `order:${id}:${status}:buyer`,
        );
        if (user.id !== order.seller_id)
          await communicate(
            client,
            order.seller_id,
            "order_status",
            `A book order is ${status.replaceAll("_", " ")}.`,
            id,
            `order:${id}:${status}:seller`,
          );
        return { id, status, payment_status: payment };
      });
    },
    async cashRefund(actor, id, input) {
      return transaction(services.database(), async (client) => {
        const order = await one(
          client,
          "SELECT * FROM public.orders WHERE id=$1 AND workflow_kind='academic_order' AND payment_method='pay_on_collection' FOR UPDATE",
          [id],
        );
        if (order.payment_status === "refunded")
          return { id, payment_status: "refunded" };
        if (!["paid", "refund_pending"].includes(order.payment_status))
          throw new HttpError(
            409,
            "REFUND_NOT_ELIGIBLE",
            "This order has no recorded payment to refund.",
          );
        if (input.return_received) await restoreOrder(client, order);
        await client.query(
          "UPDATE public.orders SET payment_status='refunded',status='refunded',updated_at=now() WHERE id=$1",
          [id],
        );
        await client.query(
          "UPDATE public.payments SET status='refunded' WHERE order_id=$1",
          [id],
        );
        await audit(
          client,
          actor.id,
          "cash_refund_recorded",
          "order",
          id,
          input,
        );
        await communicate(
          client,
          order.user_id,
          "payment_status",
          "An administrator recorded your pay-on-collection refund.",
          id,
          `cash-refund:${id}`,
        );
        return { id, payment_status: "refunded" };
      });
    },
  };
}
