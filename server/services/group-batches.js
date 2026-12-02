import { HttpError } from "../utils/http-error.js";
import { one, paginated, transaction } from "../utils/database.js";
import { publicBookJoins, publicBookCondition } from "./catalog.js";

export function groupBatches(services, config) {
  const pickupKind =
    config.CAMPUS_PICKUP_ENABLED === "true"
      ? "TRUE"
      : "pickup.kind = 'seller_pickup'";
  const visible = `(${publicBookCondition}) AND pickup.is_active AND ${pickupKind}`;
  const from = `${publicBookJoins}
    JOIN public.group_batches batch ON batch.book_id=p.id AND batch.seller_id=s.user_id
    JOIN public.fulfilment_options pickup ON pickup.id=batch.fulfilment_option_id`;
  const count = `(SELECT count(*)::int FROM public.group_batch_members member WHERE member.batch_id=batch.id)`;
  const fields = `batch.id,batch.book_id,batch.seller_id,batch.capacity,batch.created_at,batch.closed_at,
    p.name AS title,p.author,p.edition,p.image_url,p.price::text AS price,s.display_name AS seller_name,
    pickup.title AS pickup_title,${count} AS member_count,
    CASE WHEN batch.closed_at IS NOT NULL THEN 'closed'
      WHEN NOT (${visible}) OR p.stock_qty=0 THEN 'unavailable'
      WHEN ${count} >= batch.capacity THEN 'full' ELSE 'open' END AS status`;
  const database = () => services.database();

  return {
    list(query, { seller, member } = {}) {
      if (seller)
        return paginated(
          database(),
          fields,
          from,
          "batch.seller_id=$1",
          [seller],
          query,
        );
      if (member)
        return paginated(
          database(),
          fields,
          from,
          "EXISTS(SELECT 1 FROM public.group_batch_members member WHERE member.batch_id=batch.id AND member.user_id=$1)",
          [member],
          query,
        );
      return paginated(
        database(),
        fields,
        from,
        `${visible} AND batch.closed_at IS NULL AND p.stock_qty>0`,
        [],
        query,
      );
    },
    detail(id) {
      return one(
        database(),
        `SELECT ${fields} ${from} WHERE ${visible} AND batch.id=$1`,
        [id],
        "This group batch is unavailable.",
      );
    },
    async membership(id, user) {
      return one(
        database(),
        `SELECT EXISTS(SELECT 1 FROM public.group_batch_members WHERE batch_id=$1 AND user_id=$2) AS joined`,
        [id, user],
      );
    },
    create(sellerId, input) {
      return transaction(database(), async (client) => {
        await one(
          client,
          `SELECT p.id ${publicBookJoins}
           JOIN public.fulfilment_options pickup ON pickup.seller_id=p.seller_id
           WHERE ${visible} AND p.id=$1 AND p.seller_id=$2 AND pickup.id=$3 AND p.stock_qty>0
           FOR SHARE OF p,pickup`,
          [input.book_id, sellerId, input.fulfilment_option_id],
          "Select one of your published books in stock and an active pickup option.",
        );
        const result = await client.query(
          `INSERT INTO public.group_batches(book_id,seller_id,fulfilment_option_id,capacity)
           VALUES($1,$2,$3,$4) ON CONFLICT(book_id) WHERE closed_at IS NULL DO NOTHING RETURNING id`,
          [input.book_id, sellerId, input.fulfilment_option_id, input.capacity],
        );
        if (!result.rows[0])
          throw new HttpError(
            409,
            "BATCH_ALREADY_OPEN",
            "Close the existing batch for this book before opening another.",
          );
        return result.rows[0];
      });
    },
    close(id, sellerId) {
      return one(
        database(),
        `UPDATE public.group_batches SET closed_at=coalesce(closed_at,now())
        WHERE id=$1 AND seller_id=$2 RETURNING id,closed_at`,
        [id, sellerId],
      );
    },
    join(id, user) {
      return transaction(database(), async (client) => {
        const batch = await one(
          client,
          `SELECT id,seller_id,closed_at,capacity FROM public.group_batches WHERE id=$1 FOR UPDATE`,
          [id],
        );
        const [state] = (
          await client.query(
            `SELECT
          EXISTS(SELECT 1 FROM public.group_batch_members WHERE batch_id=$1 AND user_id=$2) AS joined,
          (SELECT count(*)::int FROM public.group_batch_members WHERE batch_id=$1) AS member_count`,
            [id, user],
          )
        ).rows;
        if (state.joined) return state;
        if (batch.closed_at)
          throw new HttpError(
            409,
            "BATCH_CLOSED",
            "The seller has closed this batch.",
          );
        if (batch.seller_id === user)
          throw new HttpError(
            409,
            "OWN_BATCH",
            "You cannot join a batch you manage.",
          );
        await one(
          client,
          `SELECT p.id ${from} WHERE ${visible} AND batch.id=$1 AND p.stock_qty>0 FOR SHARE OF p,pickup`,
          [id],
          "This group batch is unavailable.",
        );
        if (state.member_count >= batch.capacity)
          throw new HttpError(409, "BATCH_FULL", "The batch is full.");
        await client.query(
          "INSERT INTO public.group_batch_members(batch_id,user_id) VALUES($1,$2)",
          [id, user],
        );
        return { joined: true, member_count: state.member_count + 1 };
      });
    },
    async leave(id, user) {
      await transaction(database(), async (client) => {
        const result = await client.query(
          "SELECT id FROM public.group_batches WHERE id=$1 FOR UPDATE",
          [id],
        );
        if (result.rows[0])
          await client.query(
            "DELETE FROM public.group_batch_members WHERE batch_id=$1 AND user_id=$2",
            [id, user],
          );
      });
    },
  };
}
