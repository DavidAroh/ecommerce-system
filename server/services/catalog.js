import { createDatabase } from "../db/connection.js";
import { HttpError } from "../utils/http-error.js";

const joins = `FROM public.products p
  JOIN public.departments d ON d.id=p.department_id
  JOIN public.seller_profiles s ON s.user_id=p.seller_id
  JOIN public.users u ON u.id=s.user_id
  JOIN public.departments sd ON sd.id=s.department_id`;
// The server connection may bypass RLS: never omit the publication and seller checks here.
const publicBook = `p.is_active AND p.moderation_status='published' AND d.is_active AND sd.is_active
  AND s.verification_status='approved' AND u.role='seller' AND u.status='active'`;
export { joins as publicBookJoins, publicBook as publicBookCondition };
const fields = `p.id,p.name AS title,p.description,p.author,p.edition,p.isbn,p.academic_level,
  p.format,p.condition,p.condition_notes,p.price::text AS price,p.stock_qty,p.image_url,p.created_at,p.updated_at,
  jsonb_build_object('id',d.id,'slug',d.slug,'name',d.name) AS department,
  jsonb_build_object('id',s.user_id,'display_name',s.display_name,'verification_status',s.verification_status) AS seller,
  coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'code',c.code,'title',c.title,
    'academic_level',c.academic_level,'department_id',c.department_id) ORDER BY c.code)
    FROM public.book_courses bc JOIN public.courses c ON c.id=bc.course_id
    JOIN public.departments cd ON cd.id=c.department_id
    WHERE bc.book_id=p.id AND c.is_active AND cd.is_active),'[]'::jsonb) AS courses`;
const sortOrders = {
  newest: "created_at DESC,id ASC",
  price_asc: "price ASC,id ASC",
  price_desc: "price DESC,id ASC",
  title: "title ASC,id ASC",
};
function bindings() {
  const values = [];
  return {
    values,
    add(value) {
      values.push(value);
      return `$${values.length}`;
    },
  };
}
function departmentFilters(query, parameters, alias = "d") {
  const filters = [];
  if (query.department)
    filters.push(`${alias}.slug=${parameters.add(query.department)}`);
  if (query.department_id)
    filters.push(`${alias}.id=${parameters.add(query.department_id)}::uuid`);
  return filters;
}
function response(result, query) {
  const { total, items } = result.rows[0];
  return {
    data: items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit),
    },
  };
}

export function createCatalog(config, suppliedDatabase) {
  let pool;
  async function run(sql, values = []) {
    if (!suppliedDatabase && !config.DATABASE_URL)
      throw new HttpError(
        503,
        "DATABASE_NOT_CONFIGURED",
        "The academic catalogue database is not configured.",
      );
    try {
      const database = suppliedDatabase || (pool ??= createDatabase(config));
      return await database.query(sql, values);
    } catch (error) {
      if (["42P01", "42703"].includes(error.code))
        throw new HttpError(
          503,
          "CATALOG_NOT_READY",
          "The academic catalogue requires the pending database migrations.",
        );
      if (
        ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "08006", "57P01"].includes(
          error.code,
        )
      )
        throw new HttpError(
          503,
          "CATALOG_UNAVAILABLE",
          "The academic catalogue is temporarily unavailable.",
        );
      throw error;
    }
  }
  async function taxonomy(select, from, filters, order, query, parameters) {
    const limit = parameters.add(query.limit),
      offset = parameters.add((query.page - 1) * query.limit);
    const result = await run(
      `WITH matched AS (SELECT ${select} ${from} WHERE ${filters.join(" AND ")}),
      page_rows AS (SELECT *,row_number() OVER (ORDER BY ${order}) AS position FROM matched
        ORDER BY ${order} LIMIT ${limit} OFFSET ${offset})
      SELECT (SELECT count(*)::int FROM matched) AS total,
        coalesce((SELECT jsonb_agg(to_jsonb(r)-'position' ORDER BY position) FROM page_rows r),'[]'::jsonb) AS items`,
      parameters.values,
    );
    return response(result, query);
  }
  return {
    async departments(query) {
      return taxonomy(
        "d.id,d.slug,d.name",
        "FROM public.departments d",
        ["d.is_active"],
        "name ASC,id ASC",
        query,
        bindings(),
      );
    },
    async courses(query) {
      const parameters = bindings();
      const filters = [
        "c.is_active",
        "d.is_active",
        ...departmentFilters(query, parameters),
      ];
      if (query.level)
        filters.push(`c.academic_level=${parameters.add(query.level)}`);
      if (query.code) filters.push(`c.code=${parameters.add(query.code)}`);
      return taxonomy(
        `c.id,c.code,c.title,c.academic_level,
        jsonb_build_object('id',d.id,'slug',d.slug,'name',d.name) AS department`,
        "FROM public.courses c JOIN public.departments d ON d.id=c.department_id",
        filters,
        "code ASC,id ASC",
        query,
        parameters,
      );
    },
    async books(query) {
      const parameters = bindings();
      const filters = [publicBook, ...departmentFilters(query, parameters)];
      for (const [key, column] of [
        ["seller_id", "seller_id"],
        ["level", "academic_level"],
        ["format", "format"],
        ["condition", "condition"],
      ]) {
        if (query[key] !== undefined)
          filters.push(`p.${column}=${parameters.add(query[key])}`);
      }
      if (query.min_price !== undefined)
        filters.push(`p.price>=${parameters.add(query.min_price)}`);
      if (query.max_price !== undefined)
        filters.push(`p.price<=${parameters.add(query.max_price)}`);
      if (query.in_stock === true) filters.push("p.stock_qty>0");
      if (query.in_stock === false) filters.push("p.stock_qty=0");
      if (query.course)
        filters.push(`EXISTS(SELECT 1 FROM public.book_courses bc JOIN public.courses c ON c.id=bc.course_id
        JOIN public.departments cd ON cd.id=c.department_id WHERE bc.book_id=p.id AND c.is_active AND cd.is_active
        AND c.code=${parameters.add(query.course)})`);
      if (query.search) {
        // LIKE wildcards are literal user text; SQL values always remain bound parameters.
        const search = parameters.add(
          `%${query.search.replace(/[\\%_]/g, "\\$&")}%`,
        );
        const code = parameters.add(
          query.search.toUpperCase().replace(/\s/g, ""),
        );
        filters.push(`(p.name ILIKE ${search} OR p.author ILIKE ${search} OR p.edition ILIKE ${search}
          OR p.isbn ILIKE ${search} OR s.display_name ILIKE ${search} OR d.name ILIKE ${search}
          OR EXISTS(SELECT 1 FROM public.book_courses bc JOIN public.courses c ON c.id=bc.course_id
            JOIN public.departments cd ON cd.id=c.department_id WHERE bc.book_id=p.id AND c.is_active AND cd.is_active
            AND replace(c.code,' ','')=${code}))`);
      }
      const order = sortOrders[query.sort];
      const limit = parameters.add(query.limit),
        offset = parameters.add((query.page - 1) * query.limit);
      const result = await run(
        `WITH matched AS (SELECT p.id,p.name AS title,p.price,p.created_at ${joins}
        WHERE ${filters.join(" AND ")}),
        page_ids AS (SELECT id,row_number() OVER (ORDER BY ${order}) AS position FROM matched
          ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}),
        payload AS (SELECT ${fields},page_ids.position ${joins} JOIN page_ids ON page_ids.id=p.id)
        SELECT (SELECT count(*)::int FROM matched) AS total,
          coalesce((SELECT jsonb_agg(to_jsonb(r)-'position' ORDER BY position) FROM payload r),'[]'::jsonb) AS items`,
        parameters.values,
      );
      return response(result, query);
    },
    async book(id) {
      const result = await run(
        `SELECT ${fields} ${joins} WHERE ${publicBook} AND p.id=$1::uuid`,
        [id],
      );
      if (!result.rows[0])
        throw new HttpError(404, "BOOK_NOT_FOUND", "This book is unavailable.");
      const options = await run(
        `SELECT id,kind,title FROM public.fulfilment_options WHERE seller_id=$1 AND is_active
        AND (kind='seller_pickup' OR $2::boolean) ORDER BY title,id`,
        [result.rows[0].seller.id, config.CAMPUS_PICKUP_ENABLED === "true"],
      );
      return { data: { ...result.rows[0], fulfilment_options: options.rows } };
    },
    async close() {
      await pool?.end();
    },
  };
}
