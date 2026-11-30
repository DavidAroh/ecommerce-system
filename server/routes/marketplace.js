import { Router } from "express";
import express from "express";
import { validate } from "../middleware/validate.js";
import {
  authenticate,
  allowRoles,
  approvedSeller,
} from "../middleware/auth.js";
import * as schema from "../schemas/marketplace.js";
import { profiles } from "../services/profiles.js";
import { sellers } from "../services/sellers.js";
import { administration } from "../services/administration.js";
import { cartService } from "../services/cart.js";
import { community } from "../services/community.js";
import { media } from "../services/media.js";
import { one, paginated, transaction, audit } from "../utils/database.js";

export const respond =
  (work, status = 200) =>
  async (req, res) => {
    const result = await work(req);
    if (status === 204) return res.status(204).end();
    res.status(status).json(result);
  };
export function marketplaceRoutes(services, config) {
  const router = Router(),
    auth = authenticate(services),
    admin = [auth, allowRoles("admin")],
    seller = [auth, approvedSeller(services)];
  const profile = profiles(services),
    store = sellers(services, config),
    staff = administration(services),
    cart = cartService(services),
    social = community(services);
  const v = (body, params, query) =>
    validate(schema.endpoint(body, params, query));
  const paged = v(undefined, undefined, schema.listQuery),
    id = schema.idParams;
  const sellerFrom = `FROM public.seller_profiles s JOIN public.users u ON u.id=s.user_id JOIN public.departments d ON d.id=s.department_id`;
  const visibleSeller = `s.verification_status='approved' AND u.role='seller' AND u.status='active' AND d.is_active`;
  router.get(
    "/sellers",
    paged,
    respond((req) =>
      paginated(
        services.database(),
        `s.user_id AS id,s.display_name,s.bio,s.department_id,s.verification_status,s.created_at`,
        sellerFrom,
        visibleSeller,
        [],
        req.validated.query,
      ),
    ),
  );
  router.get(
    "/sellers/:id",
    v(undefined, id),
    respond(async (req) => ({
      data: await one(
        services.database(),
        `SELECT s.user_id AS id,s.display_name,s.bio,s.department_id,s.verification_status ${sellerFrom} WHERE ${visibleSeller} AND s.user_id=$1`,
        [req.validated.params.id],
      ),
    })),
  );
  router.get(
    "/books/:bookId/reviews",
    v(undefined, schema.bookParams, schema.listQuery),
    respond((req) =>
      social.reviews(req.validated.params.bookId, req.validated.query),
    ),
  );
  router.get(
    "/me",
    auth,
    v(),
    respond((req) => ({ data: { ...req.user, email: req.authUser.email } })),
  );
  router.patch(
    "/me",
    auth,
    v(schema.profile),
    respond(async (req) => ({
      data: await profile.update(req.user.id, req.validated.body),
    })),
  );
  router.get(
    "/me/addresses",
    auth,
    v(),
    respond(async (req) => ({ data: await profile.addresses(req.user.id) })),
  );
  router.post(
    "/me/addresses",
    auth,
    v(schema.address),
    respond(
      async (req) => ({
        data: await profile.address(req.user.id, null, req.validated.body),
      }),
      201,
    ),
  );
  router.put(
    "/me/addresses/:id",
    auth,
    v(schema.address, id),
    respond(async (req) => ({
      data: await profile.address(
        req.user.id,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.delete(
    "/me/addresses/:id",
    auth,
    v(undefined, id),
    respond(
      (req) => profile.deleteAddress(req.user.id, req.validated.params.id),
      204,
    ),
  );
  router.get(
    "/notifications",
    auth,
    paged,
    respond(async (req) => ({
      data: await profile.notifications(req.user.id, req.validated.query),
    })),
  );
  router.patch(
    "/notifications/:id/read",
    auth,
    v(undefined, id),
    respond(async (req) => ({
      data: await profile.markRead(req.user.id, req.validated.params.id),
    })),
  );
  router.get(
    "/cart",
    auth,
    v(),
    respond(async (req) => ({ data: await cart.get(req.user.id) })),
  );
  router.post(
    "/cart/items",
    auth,
    v(schema.item),
    respond(
      async (req) => ({
        data: await cart.add(req.user.id, req.validated.body),
      }),
      201,
    ),
  );
  router.patch(
    "/cart/items/:id",
    auth,
    v(schema.itemQuantity, id),
    respond(async (req) => ({
      data: await cart.update(
        req.user.id,
        req.validated.params.id,
        req.validated.body.quantity,
      ),
    })),
  );
  router.delete(
    "/cart/items/:id",
    auth,
    v(undefined, id),
    respond(async (req) => ({
      data: await cart.remove(req.user.id, req.validated.params.id),
    })),
  );
  router.delete(
    "/cart",
    auth,
    v(),
    respond((req) => cart.clear(req.user.id), 204),
  );
  router.get(
    "/wishlist",
    auth,
    paged,
    respond((req) => social.wishlist(req.user.id, req.validated.query)),
  );
  router.put(
    "/wishlist/:bookId",
    auth,
    v(undefined, schema.bookParams),
    respond(
      (req) => social.save(req.user.id, req.validated.params.bookId),
      204,
    ),
  );
  router.delete(
    "/wishlist/:bookId",
    auth,
    v(undefined, schema.bookParams),
    respond(
      (req) => social.unsave(req.user.id, req.validated.params.bookId),
      204,
    ),
  );
  router.post(
    "/books/:bookId/reviews",
    auth,
    v(schema.review, schema.bookParams),
    respond(
      async (req) => ({
        data: await social.review(
          req.user.id,
          req.validated.params.bookId,
          req.validated.body,
        ),
      }),
      201,
    ),
  );
  router.post(
    "/seller/applications",
    auth,
    v(schema.sellerApplication),
    respond(
      async (req) => ({
        data: await store.apply(req.user, req.validated.body),
      }),
      201,
    ),
  );
  router.get(
    "/seller/application",
    auth,
    v(),
    respond(async (req) => ({ data: await store.application(req.user.id) })),
  );
  router.get(
    "/seller/profile",
    ...seller,
    v(),
    respond(async (req) => ({
      data: await services.requireSeller(req.user.id),
    })),
  );
  router.patch(
    "/seller/profile",
    ...seller,
    v(schema.sellerProfile),
    respond(async (req) => ({
      data: await store.updateProfile(req.user.id, req.validated.body),
    })),
  );
  router.get(
    "/seller/dashboard",
    ...seller,
    v(),
    respond(async (req) => ({ data: await store.dashboard(req.user.id) })),
  );
  router.get(
    "/seller/books",
    ...seller,
    v(undefined, undefined, schema.privateList),
    respond((req) => store.books(req.user.id, req.validated.query)),
  );
  router.get(
    "/seller/books/:id",
    ...seller,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.book(req.user.id, req.validated.params.id),
    })),
  );
  router.post(
    "/seller/books",
    ...seller,
    v(schema.book),
    respond(
      async (req) => ({
        data: await store.create(req.user.id, req.validated.body),
      }),
      201,
    ),
  );
  router.post(
    "/seller/books/:id/image",
    ...seller,
    express.raw({ type: () => true, limit: "5mb" }),
    (req, res, next) => {
      const result = schema.idParams.safeParse(req.params);
      if (!result.success || Object.keys(req.query).length)
        return res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid image request.",
            request_id: req.id,
          },
        });
      req.validated = { params: result.data };
      next();
    },
    respond(async (req) => ({
      data: await media(services).upload(
        req.user.id,
        req.validated.params.id,
        req.body,
        req.get("Content-Type")?.split(";")[0],
      ),
    })),
  );
  router.patch(
    "/seller/books/:id",
    ...seller,
    v(schema.bookUpdate, id),
    respond(async (req) => ({
      data: await store.update(
        req.user.id,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.post(
    "/seller/books/:id/status",
    ...seller,
    v(schema.listingState, id),
    respond(async (req) => ({
      data: await store.state(
        req.user.id,
        req.validated.params.id,
        req.validated.body.status,
      ),
    })),
  );
  router.delete(
    "/seller/books/:id",
    ...seller,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.state(req.user.id, req.validated.params.id, "archived"),
    })),
  );
  router.get(
    "/seller/fulfilment-options",
    ...seller,
    v(),
    respond(async (req) => ({ data: await store.options(req.user.id) })),
  );
  router.post(
    "/seller/fulfilment-options",
    ...seller,
    v(schema.fulfilment),
    respond(
      async (req) => ({
        data: await store.option(req.user.id, null, req.validated.body),
      }),
      201,
    ),
  );
  router.patch(
    "/seller/fulfilment-options/:id",
    ...seller,
    v(schema.fulfilmentUpdate, id),
    respond(async (req) => ({
      data: await store.option(
        req.user.id,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.get(
    "/admin/seller-applications",
    ...admin,
    v(undefined, undefined, schema.privateList),
    respond((req) => staff.applications(req.validated.query)),
  );
  router.post(
    "/admin/seller-applications/:id/review",
    ...admin,
    v(schema.sellerReview, id),
    respond(async (req) => ({
      data: await staff.reviewSeller(
        req.user,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.get(
    "/admin/books",
    ...admin,
    v(undefined, undefined, schema.privateList),
    respond((req) => staff.listings(req.validated.query)),
  );
  router.post(
    "/admin/books",
    ...admin,
    v(schema.adminBookCreate),
    respond(async (req) => {
      const { seller_id, ...input } = req.validated.body;
      await services.requireSeller(seller_id);
      return { data: await store.create(seller_id, input, req.user) };
    }, 201),
  );
  router.get(
    "/admin/books/:id",
    ...admin,
    v(undefined, id),
    respond(async (req) => ({
      data: await one(
        services.database(),
        "SELECT * FROM public.products WHERE id=$1",
        [req.validated.params.id],
      ),
    })),
  );
  router.patch(
    "/admin/books/:id",
    ...admin,
    v(schema.bookUpdate, id),
    respond(async (req) => {
      const book = await one(
        services.database(),
        "SELECT seller_id FROM public.products WHERE id=$1 AND seller_id IS NOT NULL",
        [req.validated.params.id],
      );
      return {
        data: await store.update(
          book.seller_id,
          req.validated.params.id,
          req.validated.body,
          req.user,
        ),
      };
    }),
  );
  router.post(
    "/admin/books/:id/status",
    ...admin,
    v(schema.listingState, id),
    respond(async (req) => {
      const book = await one(
        services.database(),
        "SELECT seller_id FROM public.products WHERE id=$1 AND seller_id IS NOT NULL",
        [req.validated.params.id],
      );
      return {
        data: await store.state(
          book.seller_id,
          req.validated.params.id,
          req.validated.body.status,
          req.user,
        ),
      };
    }),
  );
  router.delete(
    "/admin/books/:id",
    ...admin,
    v(undefined, id),
    respond(async (req) => {
      const book = await one(
        services.database(),
        "SELECT seller_id FROM public.products WHERE id=$1 AND seller_id IS NOT NULL",
        [req.validated.params.id],
      );
      return {
        data: await store.state(
          book.seller_id,
          req.validated.params.id,
          "archived",
          req.user,
        ),
      };
    }),
  );
  router.post(
    "/admin/books/:id/review",
    ...admin,
    v(schema.listingReview, id),
    respond(async (req) => ({
      data: await staff.reviewBook(
        req.user,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.get(
    "/admin/users",
    ...admin,
    v(undefined, undefined, schema.privateList),
    respond((req) => staff.users(req.validated.query)),
  );
  router.patch(
    "/admin/users/:id/status",
    ...admin,
    v(schema.userStatus, id),
    respond(async (req) => ({
      data: await staff.userStatus(
        req.user,
        req.validated.params.id,
        req.validated.body.status,
      ),
    })),
  );
  router.delete(
    "/admin/users/:id",
    ...admin,
    v(undefined, id),
    respond(async (req) => ({
      data: await staff.userStatus(
        req.user,
        req.validated.params.id,
        "suspended",
      ),
    })),
  );
  for (const [kind, table, create, update] of [
    ["department", "departments", schema.department, schema.departmentUpdate],
    ["course", "courses", schema.course, schema.courseUpdate],
  ]) {
    router.get(
      `/admin/${table}`,
      ...admin,
      paged,
      respond((req) =>
        paginated(
          services.database(),
          "*",
          `FROM public.${table}`,
          "true",
          [],
          req.validated.query,
          "id ASC",
        ),
      ),
    );
    router.post(
      `/admin/${table}`,
      ...admin,
      v(create),
      respond(
        async (req) => ({
          data: await staff.taxonomy(kind, null, req.validated.body, req.user),
        }),
        201,
      ),
    );
    router.patch(
      `/admin/${table}/:id`,
      ...admin,
      v(update, id),
      respond(async (req) => ({
        data: await staff.taxonomy(
          kind,
          req.validated.params.id,
          req.validated.body,
          req.user,
        ),
      })),
    );
    router.delete(
      `/admin/${table}/:id`,
      ...admin,
      v(undefined, id),
      respond(async (req) => ({
        data: await staff.taxonomy(
          kind,
          req.validated.params.id,
          { is_active: false },
          req.user,
        ),
      })),
    );
  }
  router.get(
    "/orders/:id/issues",
    auth,
    v(undefined, id),
    respond(async (req) => ({
      data: await social.issues(req.user.id, req.validated.params.id),
    })),
  );
  router.post(
    "/orders/:id/issues",
    auth,
    v(schema.issue, id),
    respond(
      async (req) => ({
        data: await social.report(
          req.user.id,
          req.validated.params.id,
          req.validated.body,
        ),
      }),
      201,
    ),
  );
  router.get(
    "/admin/issues",
    ...admin,
    v(undefined, undefined, schema.privateList),
    respond((req) => staff.issues(req.validated.query)),
  );
  router.post(
    "/admin/issues/:id/resolve",
    ...admin,
    v(schema.issueResolution, id),
    respond(async (req) => ({
      data: await staff.resolveIssue(
        req.user,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.patch(
    "/admin/reviews/:id",
    ...admin,
    v(schema.moderation, id),
    respond(async (req) => ({
      data: await social.moderate(
        req.user,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  router.get(
    "/admin/reviews",
    ...admin,
    v(undefined, undefined, schema.privateList),
    respond((req) =>
      paginated(
        services.database(),
        "id,user_id,product_id,rating,comment,moderation_status,moderation_note,created_at",
        "FROM public.reviews",
        req.validated.query.status ? "moderation_status=$1" : "true",
        req.validated.query.status ? [req.validated.query.status] : [],
        req.validated.query,
      ),
    ),
  );
  router.get(
    "/admin/reports",
    ...admin,
    v(undefined, undefined, schema.reportQuery),
    respond((req) => staff.reports(req.validated.query)),
  );
  router.get(
    "/admin/audit-log",
    ...admin,
    paged,
    respond((req) => staff.audit(req.validated.query)),
  );
  router.get(
    "/admin/dashboard",
    ...admin,
    v(),
    respond(async () => ({
      data: (
        await services.query(`SELECT
    (SELECT count(*)::int FROM public.orders WHERE workflow_kind='academic_order') order_count,
    (SELECT coalesce(sum(total),0)::text FROM public.orders WHERE workflow_kind='academic_order' AND payment_status='paid') gross_paid_total,
    (SELECT count(*)::int FROM public.users WHERE created_at>=now()-interval '7 days') new_accounts,
    (SELECT count(*)::int FROM public.products WHERE moderation_status='published' AND stock_qty<=2) low_stock,
    (SELECT count(*)::int FROM public.seller_profiles WHERE verification_status='pending') seller_requests,
    (SELECT count(*)::int FROM public.products WHERE moderation_status='pending_review') listings_to_review`)
      ).rows[0],
    })),
  );
  router.get(
    "/admin/jobs",
    ...admin,
    v(),
    respond(async () => ({
      data: (
        await services.query(`SELECT 'email' AS kind,status,count(*)::int count FROM public.email_outbox GROUP BY status
    UNION ALL SELECT 'payment' AS kind,status,count(*)::int FROM public.payment_events GROUP BY status`)
      ).rows,
    })),
  );
  router.post(
    "/admin/jobs/run",
    ...admin,
    v(),
    respond(async () => ({ data: await services.runJobs() })),
  );
  router.post(
    "/admin/jobs/:kind/:id/retry",
    ...admin,
    v(undefined, schema.jobParams),
    respond(async (req) => {
      const table = { email: "email_outbox", payment: "payment_events" }[
        req.validated.params.kind
      ];
      return {
        data: await transaction(services.database(), async (client) => {
          const row = await one(
            client,
            `UPDATE public.${table} SET status='pending',attempts=0,available_at=now(),locked_at=NULL,last_error=NULL
        WHERE id=$1 AND status='failed' RETURNING id,status`,
            [req.validated.params.id],
          );
          await audit(
            client,
            req.user.id,
            "job_retry",
            req.validated.params.kind,
            row.id,
          );
          return row;
        }),
      };
    }),
  );
  return router;
}
