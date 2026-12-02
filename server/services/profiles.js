import { HttpError } from "../utils/http-error.js";
import { transaction, one, updateRow } from "../utils/database.js";

export function profiles(services) {
  return {
    async update(id, input) {
      if (input.department_id)
        await one(
          services.database(),
          "SELECT id FROM public.departments WHERE id=$1 AND is_active",
          [input.department_id],
          "Choose an active department.",
        );
      await updateRow(services.database(), "users", id, input);
      return services.profile(id);
    },
    async addresses(id) {
      return (
        await services.query(
          "SELECT * FROM public.addresses WHERE user_id=$1 ORDER BY is_default DESC,id",
          [id],
        )
      ).rows;
    },
    async address(id, addressId, input) {
      return transaction(services.database(), async (client) => {
        await client.query(
          "SELECT id FROM public.users WHERE id=$1 FOR UPDATE",
          [id],
        );
        if (addressId) {
          await one(
            client,
            "SELECT id FROM public.addresses WHERE id=$1 AND user_id=$2 FOR UPDATE",
            [addressId, id],
          );
          const used = await client.query(
            "SELECT 1 FROM public.orders WHERE address_id=$1 LIMIT 1",
            [addressId],
          );
          if (used.rows.length)
            throw new HttpError(
              409,
              "ADDRESS_IN_USE",
              "Keep the order address unchanged and add a new address instead.",
            );
        }
        if (input.is_default)
          await client.query(
            "UPDATE public.addresses SET is_default=false WHERE user_id=$1",
            [id],
          );
        if (addressId) return updateRow(client, "addresses", addressId, input);
        return one(
          client,
          `INSERT INTO public.addresses(user_id,street,city,state,country,postal_code,is_default)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [
            id,
            input.street,
            input.city,
            input.state,
            input.country,
            input.postal_code || null,
            input.is_default,
          ],
        );
      });
    },
    async deleteAddress(id, addressId) {
      await one(
        services.database(),
        "SELECT id FROM public.addresses WHERE id=$1 AND user_id=$2",
        [addressId, id],
      );
      const used = await services.query(
        "SELECT 1 FROM public.orders WHERE address_id=$1 LIMIT 1",
        [addressId],
      );
      if (used.rows.length)
        throw new HttpError(
          409,
          "ADDRESS_IN_USE",
          "An address referenced by an order cannot be removed.",
        );
      await services.query(
        "DELETE FROM public.addresses WHERE id=$1 AND user_id=$2",
        [addressId, id],
      );
    },
    async notifications(id, query) {
      const rows = await services.query(
        "SELECT id,kind,message,entity_id,read_at,created_at FROM public.notifications WHERE user_id=$1 ORDER BY created_at DESC,id LIMIT $2 OFFSET $3",
        [id, query.limit, (query.page - 1) * query.limit],
      );
      return rows.rows;
    },
    async markRead(id, notification) {
      return one(
        services.database(),
        "UPDATE public.notifications SET read_at=coalesce(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING id,read_at",
        [notification, id],
      );
    },
  };
}
