import { Router } from "express";
import { authenticate, allowRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../schemas/marketplace.js";
import { respond } from "./marketplace.js";

export function paymentRoutes(services, payment) {
  const router = Router(),
    auth = authenticate(services),
    admin = [auth, allowRoles("admin")];
  const v = (body, params, query) =>
    validate(schema.endpoint(body, params, query));
  router.post(
    "/payments/webhook",
    respond((req) => payment.webhook(req.rawBody, req.headers, req.body)),
  );
  router.post(
    "/payments/initialize",
    auth,
    v(schema.checkoutId),
    respond(async (req) => ({
      data: await payment.initialize(
        req.user.id,
        req.validated.body.checkout_id,
        req.authUser.email,
      ),
    })),
  );
  router.get(
    "/checkouts/:id",
    auth,
    v(undefined, schema.idParams),
    respond(async (req) => ({
      data: await payment.get(req.user.id, req.validated.params.id),
    })),
  );
  router.post(
    "/checkouts/:id/cancel",
    auth,
    v(undefined, schema.idParams),
    respond(async (req) => ({
      data: await payment.cancel(req.user.id, req.validated.params.id),
    })),
  );
  router.get(
    "/payments/:reference/verify",
    auth,
    v(undefined, schema.referenceParams),
    respond(async (req) => ({
      data: await payment.verify(req.user.id, req.validated.params.reference),
    })),
  );
  router.get(
    "/admin/refunds",
    ...admin,
    v(),
    respond(async () => ({ data: await payment.listRefunds() })),
  );
  router.post(
    "/admin/payments/:reference/refund",
    ...admin,
    v(schema.refund, schema.referenceParams),
    respond(
      async (req) => ({
        data: await payment.refund(
          req.user,
          req.validated.params.reference,
          req.validated.body,
        ),
      }),
      202,
    ),
  );
  router.post(
    "/admin/refunds/:id/sync",
    ...admin,
    v(undefined, schema.idParams),
    respond(async (req) => ({
      data: await payment.syncRefund(req.validated.params.id),
    })),
  );
  router.post(
    "/admin/refunds/:id/retry",
    ...admin,
    v(undefined, schema.idParams),
    respond(
      async (req) => ({
        data: await payment.retryRefund(req.user, req.validated.params.id),
      }),
      202,
    ),
  );
  return router;
}
