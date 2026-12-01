import { Router } from "express";
import {
  authenticate,
  approvedSeller,
  allowRoles,
} from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { HttpError } from "../utils/http-error.js";
import * as schema from "../schemas/marketplace.js";
import { orders } from "../services/orders.js";
import { respond } from "./marketplace.js";

export function orderRoutes(services, config, payment) {
  const router = Router(),
    auth = authenticate(services),
    admin = [auth, allowRoles("admin")],
    seller = [auth, approvedSeller(services)],
    store = orders(services, config);
  const v = (body, params, query) =>
    validate(schema.endpoint(body, params, query));
  const id = schema.idParams;
  const create = async (req) => {
    if (config.ORDER_REQUESTS_ENABLED !== "true")
      throw new HttpError(503, "ORDERING_DISABLED", "Ordering is not enabled.");
    const key = schema.uuid.safeParse(req.get("Idempotency-Key"));
    if (!key.success)
      throw new HttpError(
        400,
        "IDEMPOTENCY_KEY_REQUIRED",
        "Provide a UUID Idempotency-Key header.",
      );
    const input = req.validated.body;
    return {
      data:
        input.payment_method === "paystack"
          ? await payment.create(req.user, req.authUser.email, input, key.data)
          : await store.cash(req.user, input, key.data),
    };
  };
  router.post("/checkout", auth, v(schema.checkout), respond(create, 201));
  router.post("/orders", auth, v(schema.checkout), respond(create, 201));
  router.get(
    "/orders",
    auth,
    v(undefined, undefined, schema.orderList),
    respond((req) => store.list(req.user, req.validated.query)),
  );
  router.get(
    "/orders/:id",
    auth,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.detail(req.user, req.validated.params.id),
    })),
  );
  router.post(
    "/orders/:id/cancel",
    auth,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.transition(
        req.user,
        req.validated.params.id,
        "cancelled",
        { scope: "buyer" },
      ),
    })),
  );
  router.get(
    "/seller/orders",
    ...seller,
    v(undefined, undefined, schema.orderList),
    respond((req) => store.list(req.user, req.validated.query, "seller")),
  );
  router.get(
    "/seller/orders/:id",
    ...seller,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.detail(req.user, req.validated.params.id, "seller"),
    })),
  );
  router.patch(
    "/seller/orders/:id/status",
    ...seller,
    v(schema.orderState, id),
    respond(async (req) => ({
      data: await store.transition(
        req.user,
        req.validated.params.id,
        req.validated.body.status,
      ),
    })),
  );
  router.post(
    "/seller/orders/:id/collect",
    ...seller,
    v(schema.collect, id),
    respond(async (req) => ({
      data: await store.transition(
        req.user,
        req.validated.params.id,
        "collected",
        { paymentReceived: req.validated.body.payment_received },
      ),
    })),
  );
  router.get(
    "/admin/orders",
    ...admin,
    v(undefined, undefined, schema.orderList),
    respond((req) => store.list(req.user, req.validated.query, "admin")),
  );
  router.get(
    "/admin/orders/:id",
    ...admin,
    v(undefined, id),
    respond(async (req) => ({
      data: await store.detail(req.user, req.validated.params.id, "admin"),
    })),
  );
  router.patch(
    "/admin/orders/:id/status",
    ...admin,
    v(schema.orderState, id),
    respond(async (req) => ({
      data: await store.transition(
        req.user,
        req.validated.params.id,
        req.validated.body.status,
        { scope: "admin" },
      ),
    })),
  );
  router.post(
    "/admin/orders/:id/collect",
    ...admin,
    v(schema.collect, id),
    respond(async (req) => ({
      data: await store.transition(
        req.user,
        req.validated.params.id,
        "collected",
        {
          scope: "admin",
          paymentReceived: req.validated.body.payment_received,
        },
      ),
    })),
  );
  router.post(
    "/admin/orders/:id/cash-refund",
    ...admin,
    v(schema.refund, id),
    respond(async (req) => ({
      data: await store.cashRefund(
        req.user,
        req.validated.params.id,
        req.validated.body,
      ),
    })),
  );
  return router;
}
