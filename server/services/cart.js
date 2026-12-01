import { HttpError } from "../utils/http-error.js";
import { transaction, one, toKobo, fromKobo } from "../utils/database.js";
import { publicBookJoins, publicBookCondition } from "./catalog.js";

export function cartService(services) {
  async function cart(client, userId) {
    return one(
      client,
      "SELECT id FROM public.carts WHERE user_id=$1 FOR UPDATE",
      [userId],
    );
  }
  return {
    async get(userId) {
      const result = await services.query(
        `SELECT ci.id,ci.product_id AS book_id,ci.quantity,b.title,b.price,b.stock_qty,b.image_url,b.seller_id,b.seller_name,
        (b.id IS NOT NULL) AS available FROM public.cart_items ci JOIN public.carts c ON c.id=ci.cart_id
        LEFT JOIN LATERAL(SELECT p.id,p.name AS title,p.price::text,p.stock_qty,p.image_url,p.seller_id,s.display_name AS seller_name
          ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=ci.product_id) b ON true
        WHERE c.user_id=$1 ORDER BY ci.id`,
        [userId],
      );
      let subtotal = 0n;
      const items = result.rows.map((item) => {
        const valid = item.available && item.quantity <= item.stock_qty;
        const amount = item.available
          ? toKobo(item.price) * BigInt(item.quantity)
          : null;
        if (amount !== null) subtotal += amount;
        return {
          ...item,
          line_total: amount === null ? null : fromKobo(amount),
          quantity_available: valid,
        };
      });
      return {
        items,
        subtotal: fromKobo(subtotal),
        tax: "0.00",
        shipping_fee: "0.00",
        total: fromKobo(subtotal),
        currency: "NGN",
        count: items.reduce((sum, item) => sum + item.quantity, 0),
        can_checkout:
          items.length > 0 && items.every((item) => item.quantity_available),
        single_seller_per_order: true,
      };
    },
    async add(userId, input) {
      await transaction(services.database(), async (client) => {
        const owned = await cart(client, userId);
        const book = await one(
          client,
          `SELECT p.id,p.stock_qty ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=$1 FOR SHARE OF p`,
          [input.book_id],
          "This book is unavailable.",
        );
        const prior = await client.query(
          "SELECT quantity FROM public.cart_items WHERE cart_id=$1 AND product_id=$2",
          [owned.id, input.book_id],
        );
        const quantity = (prior.rows[0]?.quantity || 0) + input.quantity;
        if (quantity > book.stock_qty || quantity > 100)
          throw new HttpError(
            409,
            "INSUFFICIENT_STOCK",
            "The requested quantity is not available.",
          );
        await client.query(
          `INSERT INTO public.cart_items(cart_id,product_id,quantity) VALUES($1,$2,$3)
          ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=excluded.quantity`,
          [owned.id, input.book_id, quantity],
        );
        await client.query(
          "UPDATE public.carts SET updated_at=now() WHERE id=$1",
          [owned.id],
        );
      });
      return this.get(userId);
    },
    async update(userId, id, quantity) {
      await transaction(services.database(), async (client) => {
        const owned = await cart(client, userId);
        const item = await one(
          client,
          "SELECT product_id FROM public.cart_items WHERE id=$1 AND cart_id=$2",
          [id, owned.id],
        );
        const book = await one(
          client,
          `SELECT p.stock_qty ${publicBookJoins} WHERE ${publicBookCondition} AND p.id=$1 FOR SHARE OF p`,
          [item.product_id],
          "This book is unavailable.",
        );
        if (quantity > book.stock_qty)
          throw new HttpError(
            409,
            "INSUFFICIENT_STOCK",
            "The requested quantity is not available.",
          );
        await client.query(
          "UPDATE public.cart_items SET quantity=$2 WHERE id=$1",
          [id, quantity],
        );
      });
      return this.get(userId);
    },
    async remove(userId, id) {
      await one(
        services.database(),
        `DELETE FROM public.cart_items ci USING public.carts c
      WHERE ci.id=$1 AND ci.cart_id=c.id AND c.user_id=$2 RETURNING ci.id`,
        [id, userId],
      );
      return this.get(userId);
    },
    async clear(userId) {
      await services.query(
        "DELETE FROM public.cart_items WHERE cart_id IN(SELECT id FROM public.carts WHERE user_id=$1)",
        [userId],
      );
    },
  };
}
