import { randomUUID } from "node:crypto";
import { HttpError } from "../utils/http-error.js";
import {
  transaction,
  one,
  updateRow,
  paginated,
  audit,
  communicate,
} from "../utils/database.js";

export const privateBookFields = `p.id,p.name AS title,p.description,p.author,p.edition,p.isbn,p.department_id,p.academic_level,
  p.format,p.condition,p.condition_notes,p.price::text,p.stock_qty,p.image_url,p.moderation_status,p.moderation_note,p.is_active,p.created_at,p.updated_at,p.revision`;
async function taxonomy(client, input) {
  if (input.department_id)
    await one(
      client,
      "SELECT id FROM public.departments WHERE id=$1 AND is_active",
      [input.department_id],
      "Choose an active department.",
    );
  if (input.course_ids?.length) {
    const rows = await client.query(
      `SELECT c.id FROM public.courses c JOIN public.departments d ON d.id=c.department_id
    WHERE c.id=ANY($1::uuid[]) AND c.is_active AND d.is_active`,
      [input.course_ids],
    );
    if (rows.rows.length !== input.course_ids.length)
      throw new HttpError(
        422,
        "INVALID_COURSES",
        "Choose active course references.",
      );
  }
}
async function courseLinks(client, id, ids) {
  if (ids === undefined) return;
  await client.query("DELETE FROM public.book_courses WHERE book_id=$1", [id]);
  for (const course of ids)
    await client.query(
      "INSERT INTO public.book_courses(book_id,course_id) VALUES($1,$2)",
      [id, course],
    );
}
export function sellers(services, config) {
  async function owned(client, seller, id) {
    return one(
      client,
      "SELECT * FROM public.products WHERE id=$1 AND seller_id=$2 FOR UPDATE",
      [id, seller],
    );
  }
  return {
    async application(userId) {
      const result = await services.query(
        `SELECT s.*,a.affiliation,a.evidence_note,a.review_note,a.submitted_at,a.reviewed_at
        FROM public.seller_profiles s JOIN public.seller_applications a ON a.user_id=s.user_id WHERE s.user_id=$1`,
        [userId],
      );
      return result.rows[0] || null;
    },
    async apply(user, input) {
      if (!["student", "customer", "seller"].includes(user.role))
        throw new HttpError(
          403,
          "ROLE_NOT_ELIGIBLE",
          "This account cannot submit a seller request.",
        );
      return transaction(services.database(), async (client) => {
        await client.query(
          "SELECT id FROM public.users WHERE id=$1 FOR UPDATE",
          [user.id],
        );
        await taxonomy(client, input);
        const current = await client.query(
          "SELECT verification_status FROM public.seller_profiles WHERE user_id=$1",
          [user.id],
        );
        if (current.rows[0]?.verification_status === "approved")
          throw new HttpError(
            409,
            "ALREADY_APPROVED",
            "This seller account is already approved.",
          );
        if (current.rows[0]?.verification_status === "pending")
          throw new HttpError(
            409,
            "APPLICATION_PENDING",
            "Your seller request is already awaiting review.",
          );
        await client.query(
          `INSERT INTO public.seller_profiles(user_id,display_name,bio,department_id) VALUES($1,$2,$3,$4)
          ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,bio=excluded.bio,department_id=excluded.department_id,verification_status='pending'`,
          [user.id, input.display_name, input.bio, input.department_id],
        );
        await client.query(
          `INSERT INTO public.seller_applications(user_id,affiliation,evidence_note) VALUES($1,$2,$3)
          ON CONFLICT(user_id) DO UPDATE SET affiliation=excluded.affiliation,evidence_note=excluded.evidence_note,review_note=NULL,reviewed_at=NULL,reviewed_by=NULL,submitted_at=now()`,
          [user.id, input.affiliation, input.evidence_note],
        );
        return { verification_status: "pending" };
      });
    },
    async updateProfile(userId, input) {
      return updateRow(
        services.database(),
        "seller_profiles",
        userId,
        input,
        "user_id",
      );
    },
    async books(userId, query) {
      const values = [userId];
      let where = "p.seller_id=$1";
      if (query.status) {
        values.push(query.status);
        where += ` AND p.moderation_status=$${values.length}`;
      }
      if (query.search) {
        values.push(`%${query.search.replace(/[\\%_]/g, "\\$&")}%`);
        where += ` AND (p.name ILIKE $${values.length} OR p.author ILIKE $${values.length})`;
      }
      return paginated(
        services.database(),
        privateBookFields,
        "FROM public.products p",
        where,
        values,
        query,
      );
    },
    async book(userId, id) {
      const result = await one(
        services.database(),
        `SELECT ${privateBookFields} FROM public.products p WHERE p.id=$1 AND p.seller_id=$2`,
        [id, userId],
      );
      const courses = await services.query(
        "SELECT course_id FROM public.book_courses WHERE book_id=$1 ORDER BY course_id",
        [id],
      );
      return {
        ...result,
        course_ids: courses.rows.map((row) => row.course_id),
      };
    },
    async create(userId, input, actor = null) {
      return transaction(services.database(), async (client) => {
        await taxonomy(client, input);
        const id = randomUUID();
        await client.query(
          `INSERT INTO public.products(id,seller_id,name,description,author,edition,isbn,department_id,academic_level,
          format,condition,condition_notes,price,stock_qty,sku,moderation_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'draft')`,
          [
            id,
            userId,
            input.title,
            input.description,
            input.author,
            input.edition,
            input.isbn || null,
            input.department_id,
            input.academic_level,
            input.format,
            input.condition,
            input.condition_notes,
            input.price,
            input.stock_qty,
            `RSU-${id}`,
          ],
        );
        await courseLinks(client, id, input.course_ids);
        if (actor)
          await audit(client, actor.id, "book_create", "book", id, {
            seller_id: userId,
          });
        return { id, moderation_status: "draft" };
      });
    },
    async update(userId, id, input, actor = null) {
      return transaction(services.database(), async (client) => {
        const book = await owned(client, userId, id);
        if (
          input.stock_qty !== undefined &&
          book.published_at &&
          input.expected_revision === undefined
        )
          throw new HttpError(
            409,
            "BOOK_REVISION_REQUIRED",
            "Read the latest listing and include expected_revision when changing published inventory.",
          );
        if (
          input.expected_revision !== undefined &&
          input.expected_revision !== book.revision
        )
          throw new HttpError(
            409,
            "STALE_BOOK_REVISION",
            "This listing changed. Reload it before updating inventory.",
          );
        await taxonomy(client, input);
        if (book.moderation_status === "archived")
          throw new HttpError(
            409,
            "LISTING_ARCHIVED",
            "Archived books cannot be edited.",
          );
        const { course_ids, title, expected_revision, ...fields } = input;
        if (title !== undefined) fields.name = title;
        if (
          Object.keys(input).some(
            (key) => !["stock_qty", "expected_revision"].includes(key),
          ) &&
          ["published", "pending_review"].includes(book.moderation_status)
        ) {
          fields.moderation_status = "draft";
          fields.moderation_note = null;
        }
        fields.updated_at = new Date();
        const updated = await updateRow(client, "products", id, fields);
        await courseLinks(client, id, course_ids);
        if (actor)
          await audit(client, actor.id, "book_update", "book", id, input);
        return {
          id,
          moderation_status: fields.moderation_status || book.moderation_status,
          revision: updated.revision,
        };
      });
    },
    async state(userId, id, status, actor = null) {
      return transaction(services.database(), async (client) => {
        const book = await owned(client, userId, id);
        if (book.moderation_status === status)
          return { id, moderation_status: status };
        const allowed = {
          draft: ["pending_review", "archived"],
          pending_review: ["draft", "archived"],
          published: ["paused", "archived"],
          rejected: ["draft", "archived"],
          paused: ["pending_review", "draft", "archived"],
          archived: [],
        };
        if (!allowed[book.moderation_status]?.includes(status))
          throw new HttpError(
            409,
            "INVALID_LISTING_TRANSITION",
            "This listing cannot move to that state.",
          );
        await client.query(
          "UPDATE public.products SET moderation_status=$2,updated_at=now() WHERE id=$1",
          [id, status],
        );
        if (actor)
          await audit(client, actor.id, "listing_state", "book", id, {
            status,
          });
        return { id, moderation_status: status };
      });
    },
    async options(userId) {
      return (
        await services.query(
          "SELECT * FROM public.fulfilment_options WHERE seller_id=$1 ORDER BY id",
          [userId],
        )
      ).rows;
    },
    async option(userId, id, input) {
      return transaction(services.database(), async (client) => {
        const current = id
          ? await one(
              client,
              "SELECT * FROM public.fulfilment_options WHERE id=$1 AND seller_id=$2 FOR UPDATE",
              [id, userId],
            )
          : null;
        if (
          (input.kind || current?.kind) === "campus_pickup" &&
          config.CAMPUS_PICKUP_ENABLED !== "true"
        )
          throw new HttpError(
            409,
            "CAMPUS_PICKUP_UNCONFIRMED",
            "Campus collection must be configured before it can be offered.",
          );
        if (id) return updateRow(client, "fulfilment_options", id, input);
        return one(
          client,
          `INSERT INTO public.fulfilment_options(seller_id,kind,title,location,instructions,is_active)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
          [
            userId,
            input.kind,
            input.title,
            input.location,
            input.instructions,
            input.is_active,
          ],
        );
      });
    },
    async dashboard(userId) {
      return (
        await services.query(
          `SELECT
      (SELECT count(*)::int FROM public.products WHERE seller_id=$1 AND moderation_status='published') active_listings,
      (SELECT count(*)::int FROM public.products WHERE seller_id=$1 AND moderation_status IN ('draft','pending_review')) drafts_and_pending,
      (SELECT count(*)::int FROM public.orders WHERE seller_id=$1 AND workflow_kind='academic_order' AND fulfilment_status IN ('requested','accepted')) orders_to_action,
      (SELECT count(*)::int FROM public.orders WHERE seller_id=$1 AND workflow_kind='academic_order' AND fulfilment_status='ready') ready_for_collection`,
          [userId],
        )
      ).rows[0];
    },
  };
}
