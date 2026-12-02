import { HttpError } from "../utils/http-error.js";
import {
  one,
  transaction,
  communicate,
  audit,
  paginated,
} from "../utils/database.js";
import { publicBookJoins, publicBookCondition } from "./catalog.js";

export function community(services) {
  return {
    async wishlist(userId, query) {
      return paginated(
        services.database(),
        `w.id,w.product_id AS book_id,b.title,b.price,b.image_url,
      (b.id IS NOT NULL) AS available`,
        `FROM public.wishlist w LEFT JOIN LATERAL(SELECT p.id,p.name AS title,p.price::text,p.image_url ${publicBookJoins}
        WHERE ${publicBookCondition} AND p.id=w.product_id) b ON true`,
        "w.user_id=$1",
        [userId],
        query,
        "id ASC",
      );
    },
    async save(userId, bookId) {
      await one(
        services.database(),
        `SELECT p.id ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=$1`,
        [bookId],
        "This book is unavailable.",
      );
      await services.query(
        "INSERT INTO public.wishlist(user_id,product_id) VALUES($1,$2) ON CONFLICT(user_id,product_id) DO NOTHING",
        [userId, bookId],
      );
    },
    async unsave(userId, bookId) {
      await services.query(
        "DELETE FROM public.wishlist WHERE user_id=$1 AND product_id=$2",
        [userId, bookId],
      );
    },
    async reviews(bookId, query) {
      await one(
        services.database(),
        `SELECT p.id ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=$1`,
        [bookId],
        "This book is unavailable.",
      );
      return paginated(
        services.database(),
        "id,rating,comment,created_at,'Verified purchaser'::text AS reviewer",
        "FROM public.reviews",
        "product_id=$1 AND moderation_status='published'",
        [bookId],
        query,
      );
    },
    async review(userId, bookId, input) {
      return transaction(services.database(), async (client) => {
        const purchase = await client.query(
          `SELECT 1 FROM public.orders o JOIN public.order_items oi ON oi.order_id=o.id
        WHERE o.user_id=$1 AND oi.product_id=$2 AND o.workflow_kind='academic_order' AND o.fulfilment_status='collected' AND o.payment_status='paid' LIMIT 1`,
          [userId, bookId],
        );
        if (!purchase.rows.length)
          throw new HttpError(
            403,
            "VERIFIED_PURCHASE_REQUIRED",
            "Only buyers who paid for and collected this book can review it.",
          );
        return one(
          client,
          "INSERT INTO public.reviews(user_id,product_id,rating,comment) VALUES($1,$2,$3,$4) RETURNING id,rating,comment,created_at",
          [userId, bookId, input.rating, input.comment],
        );
      });
    },
    async moderate(actor, id, input) {
      return transaction(services.database(), async (client) => {
        const result = await one(
          client,
          `UPDATE public.reviews SET moderation_status=$2,moderation_note=$3,updated_at=now() WHERE id=$1
        RETURNING id,moderation_status`,
          [id, input.status, input.note],
        );
        await audit(client, actor.id, "review_moderation", "review", id, input);
        return result;
      });
    },
    async report(userId, orderId, input) {
      return transaction(services.database(), async (client) => {
        await one(
          client,
          "SELECT id FROM public.orders WHERE id=$1 AND user_id=$2 AND workflow_kind='academic_order'",
          [orderId, userId],
        );
        const row = await one(
          client,
          "INSERT INTO public.order_issues(order_id,user_id,reason,description) VALUES($1,$2,$3,$4) RETURNING *",
          [orderId, userId, input.reason, input.description],
        );
        await communicate(
          client,
          userId,
          "issue_status",
          "Your order issue has been recorded for review.",
          orderId,
          `issue-created:${row.id}`,
        );
        return row;
      });
    },
    async issues(userId, orderId) {
      await one(
        services.database(),
        "SELECT id FROM public.orders WHERE id=$1 AND user_id=$2 AND workflow_kind='academic_order'",
        [orderId, userId],
      );
      return (
        await services.query(
          "SELECT id,reason,description,status,resolution,created_at,updated_at FROM public.order_issues WHERE order_id=$1 AND user_id=$2 ORDER BY created_at DESC",
          [orderId, userId],
        )
      ).rows;
    },
  };
}
