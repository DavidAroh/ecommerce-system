import { transaction, one } from "../utils/database.js";

const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export function jobs(services, config, payment) {
  let running = false;
  const idleWaiters = [];
  async function claim(table) {
    return transaction(services.database(), async (client) => {
      await client.query(
        `UPDATE public.${table} SET status=CASE WHEN attempts>=8 THEN 'failed' ELSE 'pending' END,locked_at=NULL
          WHERE status='processing' AND locked_at<now()-interval '5 minutes'`,
      );
      const result = await client.query(
        `SELECT * FROM public.${table} WHERE status='pending' AND available_at<=now() AND attempts<8 ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`,
      );
      if (!result.rows[0]) return null;
      return one(
        client,
        `UPDATE public.${table} SET status='processing',locked_at=now(),attempts=attempts+1 WHERE id=$1 RETURNING *`,
        [result.rows[0].id],
      );
    });
  }
  async function failure(table, row) {
    await services.query(
      `UPDATE public.${table} SET status=$2,locked_at=NULL,last_error='Provider operation failed; retry scheduled.',
    available_at=now()+($3*interval '1 minute') WHERE id=$1`,
      [
        row.id,
        row.attempts >= 8 ? "failed" : "pending",
        Math.min(60, 2 ** row.attempts),
      ],
    );
  }
  async function email(row) {
    const { data, error } = await services
      .admin()
      .auth.admin.getUserById(row.user_id);
    if (error || !data?.user?.email || !data.user.email_confirmed_at)
      throw new Error("Email recipient unavailable");
    let message = String(
      row.payload.message || "Your marketplace activity was updated.",
    );
    const orderTopic = ["order_created", "order_status"].includes(row.topic);
    if (row.topic === "order_created") {
      const order = await one(
        services.database(),
        `SELECT id,total::text,payment_status FROM public.orders WHERE id=$1 AND (user_id=$2 OR seller_id=$2)`,
        [row.payload.entity_id, row.user_id],
      );
      const items = await services.query(
        "SELECT book_snapshot,quantity,unit_price::text FROM public.order_items WHERE order_id=$1 ORDER BY product_id",
        [order.id],
      );
      message +=
        `\nOrder: ${order.id}\nBook total: NGN ${order.total}\nPayment: ${order.payment_status}\n` +
        items.rows
          .map(
            (item) =>
              `${item.book_snapshot.title} · Qty ${item.quantity} · NGN ${item.unit_price} each`,
          )
          .join("\n");
    }
    const link = new URL(
      orderTopic && row.payload.entity_id
        ? `/order-detail.html?id=${encodeURIComponent(row.payload.entity_id)}`
        : "/account.html",
      config.FRONTEND_ORIGIN,
    ).href;
    const result = await services.fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${config.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `rsu-email-${row.id}`,
      },
      body: JSON.stringify({
        from: config.EMAIL_FROM,
        to: [data.user.email],
        subject: "RSU Academic Book Marketplace update",
        text: `${message}\n\n${link}\n\nA student project, not an official university service.`,
        html: `<p>${escape(message)}</p><p><a href="${escape(link)}">Open your marketplace account</a></p><p>A student project, not an official university service.</p>`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok) throw new Error("Email delivery failed");
  }
  return {
    async idle() {
      if (running) await new Promise((resolve) => idleWaiters.push(resolve));
    },
    async run({ limit = 10 } = {}) {
      if (running) return { busy: true };
      running = true;
      try {
        const result = { expired: 0, events: 0, emails: 0, images: 0 };
        await services.query(
          "DELETE FROM public.token_revocations WHERE expires_at<=now()",
        );
        if (config.PAYSTACK_ENABLED === "true")
          for (let index = 0; index < limit; index++) {
            const row = await claim("payment_events");
            if (!row) break;
            try {
              await payment.processEvent(row);
              await services.query(
                "UPDATE public.payment_events SET status='done',locked_at=NULL,last_error=NULL WHERE id=$1",
                [row.id],
              );
              result.events++;
            } catch {
              await failure("payment_events", row);
            }
          }
        result.expired = await payment.expire();
        if (config.PAYSTACK_ENABLED === "true") {
          const refunds = await services.query(
            "SELECT id FROM public.refunds WHERE status IN ('submitting','processing','unknown') AND updated_at<now()-interval '1 minute' ORDER BY updated_at LIMIT $1",
            [limit],
          );
          for (const row of refunds.rows) {
            try {
              await payment.syncRefund(row.id);
            } catch {}
            await services.query(
              "UPDATE public.refunds SET updated_at=now() WHERE id=$1",
              [row.id],
            );
          }
        }
        if (config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY) {
          const cleanup = await services.query(
            "SELECT path FROM public.storage_cleanup WHERE available_at<=now() AND attempts<8 ORDER BY path LIMIT $1",
            [limit],
          );
          for (const row of cleanup.rows) {
            try {
              const removal = await services
                .admin()
                .storage.from("product-images")
                .remove([row.path]);
              if (removal.error) throw removal.error;
              await services.query(
                "DELETE FROM public.storage_cleanup WHERE path=$1",
                [row.path],
              );
              result.images++;
            } catch {
              await services.query(
                "UPDATE public.storage_cleanup SET attempts=attempts+1,available_at=now()+interval '1 hour' WHERE path=$1",
                [row.path],
              );
            }
          }
        }
        if (config.EMAIL_ENABLED === "true")
          for (let index = 0; index < limit; index++) {
            const row = await claim("email_outbox");
            if (!row) break;
            try {
              await email(row);
              await services.query(
                "UPDATE public.email_outbox SET status='sent',sent_at=now(),locked_at=NULL,last_error=NULL WHERE id=$1",
                [row.id],
              );
              result.emails++;
            } catch {
              await failure("email_outbox", row);
            }
          }
        return result;
      } finally {
        running = false;
        while (idleWaiters.length) idleWaiters.shift()();
      }
    },
  };
}
