import { Router } from "express";
import { z } from "zod";
import { authenticate, approvedSeller } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { endpoint, idParams, listQuery, uuid } from "../schemas/marketplace.js";
import { groupBatches } from "../services/group-batches.js";
import { respond } from "./marketplace.js";

const createBatch = z
  .object({
    book_id: uuid,
    fulfilment_option_id: uuid,
    capacity: z.number().int().min(2).max(500),
  })
  .strict();

export function groupBatchRoutes(services, config) {
  const router = Router();
  const auth = authenticate(services);
  const seller = [auth, approvedSeller(services)];
  const store = groupBatches(services, config);
  const page = validate(endpoint(undefined, undefined, listQuery));
  const id = validate(endpoint(undefined, idParams));
  const wrap = (work, status) =>
    respond(async (req) => ({ data: await work(req) }), status);

  router.get(
    "/group-batches",
    page,
    respond((req) => store.list(req.validated.query)),
  );
  router.get(
    "/group-batches/:id",
    id,
    wrap((req) => store.detail(req.validated.params.id)),
  );
  router.get(
    "/me/group-batches",
    auth,
    page,
    respond((req) => store.list(req.validated.query, { member: req.user.id })),
  );
  router.get(
    "/group-batches/:id/membership",
    auth,
    id,
    wrap((req) => store.membership(req.validated.params.id, req.user.id)),
  );
  router.put(
    "/group-batches/:id/membership",
    auth,
    id,
    wrap((req) => store.join(req.validated.params.id, req.user.id)),
  );
  router.delete(
    "/group-batches/:id/membership",
    auth,
    id,
    respond((req) => store.leave(req.validated.params.id, req.user.id), 204),
  );

  router.get(
    "/seller/group-batches",
    ...seller,
    page,
    respond((req) => store.list(req.validated.query, { seller: req.user.id })),
  );
  router.post(
    "/seller/group-batches",
    ...seller,
    validate(endpoint(createBatch)),
    wrap((req) => store.create(req.user.id, req.validated.body), 201),
  );
  router.post(
    "/seller/group-batches/:id/close",
    ...seller,
    id,
    wrap((req) => store.close(req.validated.params.id, req.user.id)),
  );
  return router;
}
