import { HttpError } from "./http-error.js";

export async function transaction(database, work) {
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    const value = await work(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function one(
  database,
  sql,
  parameters = [],
  message = "This record does not exist.",
) {
  const result = await database.query(sql, parameters);
  if (!result.rows[0]) throw new HttpError(404, "NOT_FOUND", message);
  return result.rows[0];
}
export async function audit(client, actor, action, entity, id, details = {}) {
  await client.query(
    "INSERT INTO public.audit_log(admin_id,action,entity,entity_id,details) VALUES($1,$2,$3,$4,$5)",
    [actor, action, entity, id, JSON.stringify(details)],
  );
}
export async function notify(client, user, kind, message, id) {
  await client.query(
    "INSERT INTO public.notifications(user_id,kind,message,entity_id) VALUES($1,$2,$3,$4)",
    [user, kind, message, id],
  );
}
export async function communicate(
  client,
  user,
  topic,
  message,
  entityId,
  dedupeKey,
) {
  await notify(client, user, topic, message, entityId);
  await client.query(
    `INSERT INTO public.email_outbox(user_id,topic,payload,dedupe_key) VALUES($1,$2,$3,$4)
    ON CONFLICT(dedupe_key) DO NOTHING`,
    [user, topic, JSON.stringify({ message, entity_id: entityId }), dedupeKey],
  );
}
export async function updateRow(client, table, id, values, idColumn = "id") {
  const entries = Object.entries(values);
  if (!entries.length)
    return one(client, `SELECT * FROM public.${table} WHERE ${idColumn}=$1`, [
      id,
    ]);
  const assignments = entries.map(([column], i) => `${column}=$${i + 2}`);
  return one(
    client,
    `UPDATE public.${table} SET ${assignments.join(",")} WHERE ${idColumn}=$1 RETURNING *`,
    [id, ...entries.map(([, value]) => value)],
  );
}
export async function paginated(
  database,
  select,
  from,
  where,
  params,
  query,
  order = "created_at DESC,id ASC",
) {
  const values = [...params, query.limit, (query.page - 1) * query.limit];
  const result = await database.query(
    `WITH matched AS (SELECT ${select} ${from} WHERE ${where}),
    page_rows AS(SELECT *,row_number() OVER(ORDER BY ${order}) AS position FROM matched ORDER BY ${order} LIMIT $${params.length + 1} OFFSET $${params.length + 2})
    SELECT (SELECT count(*)::int FROM matched) total,coalesce((SELECT jsonb_agg(to_jsonb(r)-'position' ORDER BY position) FROM page_rows r),'[]'::jsonb) data`,
    values,
  );
  const row = result.rows[0];
  return {
    data: row.data,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: row.total,
      pages: Math.ceil(row.total / query.limit),
    },
  };
}
export function toKobo(value) {
  const text = typeof value === "number" ? value.toFixed(2) : String(value);
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new HttpError(422, "INVALID_AMOUNT", "Invalid monetary amount.");
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}
export const fromKobo = (value) =>
  `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
