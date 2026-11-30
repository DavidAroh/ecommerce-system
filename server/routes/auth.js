import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { authSchemas, endpoint } from "../schemas/marketplace.js";
import { authHandlers } from "../services/auth.js";

export function authRoutes(services, config) {
  const router = Router(),
    handlers = authHandlers(services, config),
    signedIn = authenticate(services);
  for (const name of ["register", "login", "refresh", "recover", "verify"])
    router.post(
      `/auth/${name}`,
      validate(endpoint(authSchemas[name])),
      handlers[name],
    );
  router.post(
    "/auth/password",
    signedIn,
    validate(endpoint(authSchemas.password)),
    handlers.password,
  );
  router.post("/auth/logout", signedIn, validate(endpoint()), handlers.logout);
  return router;
}
