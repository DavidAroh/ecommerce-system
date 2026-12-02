import { Router } from "express";
import { health } from "../controllers/health.js";
import { validate, noInput } from "../middleware/validate.js";
import { catalogRoutes } from "./catalog.js";
import { authRoutes } from "./auth.js";
import { marketplaceRoutes } from "./marketplace.js";
import { orderRoutes } from "./orders.js";
import { paymentRoutes } from "./payments.js";
import { groupBatchRoutes } from "./group-batches.js";

export function apiRoutes(config, catalog, services, payment) {
  const router = Router();
  router.get("/health", validate(noInput), health(config));
  router.get("/ready", validate(noInput), async (req, res) => {
    const result =
      await services.query(`SELECT EXISTS(SELECT 1 FROM public.schema_migrations WHERE name='005_group_batches.sql')
      AND to_regclass('public.checkout_sessions') IS NOT NULL AND to_regclass('public.token_revocations') IS NOT NULL
      AND to_regclass('public.group_batches') IS NOT NULL AND to_regclass('public.group_batch_members') IS NOT NULL AS ready`);
    if (!result.rows[0].ready)
      return res.status(503).json({
        error: {
          code: "DATABASE_NOT_READY",
          message: "Apply pending database migrations.",
          request_id: req.id,
        },
      });
    res.json({ data: { status: "ready", database_verified: true } });
  });
  router.get("/capabilities", validate(noInput), (req, res) =>
    res.json({
      data: {
        currency: "NGN",
        single_seller_per_order: true,
        payment_methods: [
          ...(config.PAY_ON_COLLECTION_ENABLED === "true"
            ? ["pay_on_collection"]
            : []),
          ...(config.PAYSTACK_ENABLED === "true" ? ["paystack"] : []),
        ],
        test_payments_only: true,
        campus_pickup_enabled: config.CAMPUS_PICKUP_ENABLED === "true",
        escrow: false,
        automatic_seller_payouts: false,
      },
    }),
  );
  router.use(catalogRoutes(catalog));
  router.use(authRoutes(services, config));
  router.use(marketplaceRoutes(services, config));
  router.use(orderRoutes(services, config, payment));
  router.use(paymentRoutes(services, payment));
  router.use(groupBatchRoutes(services, config));
  return router;
}
