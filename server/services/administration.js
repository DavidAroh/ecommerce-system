import { HttpError } from "../utils/http-error.js";
import {
  transaction,
  one,
  updateRow,
  paginated,
  audit,
  communicate,
} from "../utils/database.js";

export function administration(services) {
  return {
    async applications(query) {
      return paginated(
        services.database(),
        `s.user_id AS id,s.display_name,s.department_id,s.verification_status,a.affiliation,a.evidence_note,a.review_note,a.submitted_at AS created_at`,
        "FROM public.seller_profiles s JOIN public.seller_applications a ON a.user_id=s.user_id",
        query.status ? "s.verification_status=$1" : "true",
        query.status ? [query.status] : [],
        query,
      );
    },
    async reviewSeller(actor, id, input) {
      return transaction(services.database(), async (client) => {
        if (actor.id === id)
          throw new HttpError(
            403,
            "SELF_REVIEW",
            "You cannot review your own seller request.",
          );
        const user = await one(
          client,
          "SELECT id,role,status FROM public.users WHERE id=$1 FOR UPDATE",
          [id],
        );
        const seller = await one(
          client,
          "SELECT * FROM public.seller_profiles WHERE user_id=$1 FOR UPDATE",
          [id],
        );
        if (user.role === "admin" || user.status !== "active")
          throw new HttpError(
            409,
            "SELLER_NOT_ELIGIBLE",
            "Only active non-admin accounts can receive seller access.",
          );
        if (seller.verification_status !== "pending")
          throw new HttpError(
            409,
            "APPLICATION_REVIEWED",
            "This request has already been reviewed.",
          );
        await one(
          client,
          "SELECT id FROM public.departments WHERE id=$1 AND is_active",
          [seller.department_id],
          "The seller department is inactive.",
        );
        await client.query(
          "UPDATE public.seller_profiles SET verification_status=$2 WHERE user_id=$1",
          [id, input.decision],
        );
        await client.query(
          "UPDATE public.seller_applications SET review_note=$2,reviewed_by=$3,reviewed_at=now() WHERE user_id=$1",
          [id, input.note, actor.id],
        );
        await client.query("UPDATE public.users SET role=$2 WHERE id=$1", [
          id,
          input.decision === "approved" ? "seller" : "student",
        ]);
        await audit(client, actor.id, "seller_review", "seller", id, input);
        await communicate(
          client,
          id,
          "seller_review",
          `Your seller request was ${input.decision}.`,
          id,
          `seller-review:${id}:${Date.now()}`,
        );
        return { id, verification_status: input.decision };
      });
    },
    async listings(query) {
      return paginated(
        services.database(),
        "p.id,p.name AS title,p.seller_id,p.author,p.price::text,p.stock_qty,p.moderation_status,p.created_at",
        "FROM public.products p",
        query.status
          ? "p.moderation_status=$1"
          : "p.moderation_status<>'legacy'",
        query.status ? [query.status] : [],
        query,
      );
    },
    async reviewBook(actor, id, input) {
      return transaction(services.database(), async (client) => {
        const book = await one(
          client,
          "SELECT * FROM public.products WHERE id=$1 FOR UPDATE",
          [id],
        );
        if (book.seller_id === actor.id)
          throw new HttpError(
            403,
            "SELF_REVIEW",
            "You cannot moderate your own listing.",
          );
        if (book.moderation_status !== "pending_review")
          throw new HttpError(
            409,
            "LISTING_NOT_PENDING",
            "Only pending listings can be reviewed.",
          );
        if (input.decision === "published") {
          await one(
            client,
            `SELECT s.user_id FROM public.seller_profiles s JOIN public.users u ON u.id=s.user_id
          JOIN public.departments d ON d.id=s.department_id WHERE s.user_id=$1 AND s.verification_status='approved'
          AND u.role='seller' AND u.status='active' AND d.is_active`,
            [book.seller_id],
            "This seller is not active and approved.",
          );
          await one(
            client,
            "SELECT id FROM public.departments WHERE id=$1 AND is_active",
            [book.department_id],
            "The book department is inactive.",
          );
        }
        await client.query(
          `UPDATE public.products SET moderation_status=$2,moderation_note=$3,updated_at=now(),
        published_at=CASE WHEN $2='published' THEN now() ELSE published_at END WHERE id=$1`,
          [id, input.decision, input.note],
        );
        await audit(client, actor.id, "listing_review", "book", id, input);
        await communicate(
          client,
          book.seller_id,
          "listing_review",
          `Your book listing was ${input.decision}.`,
          id,
          `listing-review:${id}:${Date.now()}`,
        );
        return { id, moderation_status: input.decision };
      });
    },
    async users(query) {
      return paginated(
        services.database(),
        "id,full_name,role,status,department_id,academic_level,created_at",
        "FROM public.users",
        query.status ? "status=$1" : "true",
        query.status ? [query.status] : [],
        query,
      );
    },
    async userStatus(actor, id, status) {
      return transaction(services.database(), async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(942801540)");
        const user = await one(
          client,
          "SELECT id,role FROM public.users WHERE id=$1 FOR UPDATE",
          [id],
        );
        if (id === actor.id && status === "suspended")
          throw new HttpError(
            409,
            "SELF_SUSPENSION",
            "You cannot deactivate your own admin account.",
          );
        if (user.role === "admin" && status === "suspended") {
          const count = await client.query(
            "SELECT count(*)::int count FROM public.users WHERE role='admin' AND status='active'",
          );
          if (count.rows[0].count <= 1)
            throw new HttpError(
              409,
              "LAST_ADMIN",
              "Keep at least one active administrator.",
            );
        }
        await client.query("UPDATE public.users SET status=$2 WHERE id=$1", [
          id,
          status,
        ]);
        await audit(client, actor.id, "user_status", "user", id, { status });
        return { id, status };
      });
    },
    async taxonomy(kind, id, input, actor) {
      const table = kind === "department" ? "departments" : "courses";
      return transaction(services.database(), async (client) => {
        if (input.department_id)
          await one(
            client,
            "SELECT id FROM public.departments WHERE id=$1 AND is_active",
            [input.department_id],
          );
        let record;
        if (id) record = await updateRow(client, table, id, input);
        else if (kind === "department")
          record = await one(
            client,
            "INSERT INTO public.departments(slug,name,is_active) VALUES($1,$2,$3) RETURNING *",
            [input.slug, input.name, input.is_active],
          );
        else
          record = await one(
            client,
            "INSERT INTO public.courses(department_id,code,title,academic_level,is_active) VALUES($1,$2,$3,$4,$5) RETURNING *",
            [
              input.department_id,
              input.code,
              input.title,
              input.academic_level,
              input.is_active,
            ],
          );
        await audit(
          client,
          actor.id,
          `${kind}_${id ? "update" : "create"}`,
          kind,
          record.id,
        );
        return record;
      });
    },
    async issues(query) {
      return paginated(
        services.database(),
        "*",
        "FROM public.order_issues",
        query.status ? "status=$1" : "true",
        query.status ? [query.status] : [],
        query,
      );
    },
    async resolveIssue(actor, id, input) {
      return transaction(services.database(), async (client) => {
        const issue = await one(
          client,
          "SELECT * FROM public.order_issues WHERE id=$1 FOR UPDATE",
          [id],
        );
        if (issue.status !== "open")
          throw new HttpError(
            409,
            "ISSUE_CLOSED",
            "This issue has already been resolved or closed.",
          );
        const result = await updateRow(client, "order_issues", id, {
          ...input,
          resolved_by: actor.id,
          updated_at: new Date(),
        });
        await audit(client, actor.id, "issue_resolution", "issue", id, input);
        await communicate(
          client,
          issue.user_id,
          "issue_status",
          `Your order issue was ${input.status}.`,
          issue.order_id,
          `issue:${id}:${input.status}`,
        );
        return result;
      });
    },
    async reports(query) {
      const from = query.from || "1970-01-01",
        to = query.to || "9999-12-30";
      const period = { day: "day", week: "week", month: "month" }[query.period];
      const rows = await services.query(
        `SELECT date_trunc('${period}',created_at AT TIME ZONE 'UTC')::date AS period,
        count(*)::int orders,coalesce(sum(total) FILTER(WHERE payment_status='paid'),'0')::text confirmed_total,
        count(*) FILTER(WHERE fulfilment_status='collected')::int collected
        FROM public.orders WHERE workflow_kind='academic_order' AND created_at >= ($1::date::timestamp AT TIME ZONE 'UTC')
          AND created_at < (($2::date+1)::timestamp AT TIME ZONE 'UTC')
        GROUP BY 1 ORDER BY 1 DESC LIMIT 1000`,
        [from, to],
      );
      return { data: rows.rows, currency: "NGN", timezone: "UTC" };
    },
    async audit(query) {
      return paginated(
        services.database(),
        "id,admin_id,action,entity,entity_id,details,created_at",
        "FROM public.audit_log",
        "true",
        [],
        query,
      );
    },
  };
}
