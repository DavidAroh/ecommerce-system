import { Router } from "express";
import { health } from "../controllers/health.js";
import { validate, noInput } from "../middleware/validate.js";
import { catalogRoutes } from "./catalog.js";

export function apiRoutes(config, catalog) {
  const router = Router();
  router.get("/health", validate(noInput), health(config));
  router.use(catalogRoutes(catalog));
  return router;
}
