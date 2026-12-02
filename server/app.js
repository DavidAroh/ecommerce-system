import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { parseConfig } from "./config.js";
import { apiRoutes } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { HttpError } from "./utils/http-error.js";
import { createCatalog } from "./services/catalog.js";
import { createServices } from "./services/context.js";
import { payments } from "./services/payments.js";
import { jobs } from "./services/jobs.js";

export function createApp(config = parseConfig(), dependencies = {}) {
  const app = express();
  const services = createServices(config, {
    ...dependencies,
    database: dependencies.database || dependencies.catalogDatabase,
  });
  const catalog = createCatalog(config, {
    query: (...args) => services.query(...args),
  });
  app.locals.catalog = catalog;
  app.locals.services = services;
  const payment = payments(services, config);
  app.locals.payment = payment;
  app.locals.jobs = jobs(services, config, payment);
  services.runJobs = () => app.locals.jobs.run();
  app.locals.close = async () => {
    await catalog.close();
    await services.close();
  };
  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUST_PROXY === "1" ? 1 : false);
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.setHeader("X-Request-Id", req.id);
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  // NFR-SEC: terminate TLS at the trusted proxy; never accept HTTP in production.
  app.use((req, res, next) => {
    if (config.NODE_ENV === "production" && !req.secure)
      return next(new HttpError(426, "HTTPS_REQUIRED", "HTTPS is required."));
    next();
  });
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", "data:", "https:"],
          upgradeInsecureRequests: config.NODE_ENV === "production" ? [] : null,
        },
      },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          origin === config.FRONTEND_ORIGIN ||
          (config.NODE_ENV !== "production" &&
            [
              `http://localhost:${config.PORT}`,
              `http://127.0.0.1:${config.PORT}`,
            ].includes(origin))
        )
          return callback(null, true);
        callback(
          new HttpError(
            403,
            "ORIGIN_NOT_ALLOWED",
            "This origin is not allowed.",
          ),
        );
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type", "Idempotency-Key"],
      maxAge: 600,
    }),
  );
  // FR-01–FR-04: limiter prepared ahead of the authentication milestone.
  app.use(
    "/api/auth",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMITED",
          message: "Too many attempts. Please try again later.",
        },
      },
    }),
  );
  // FR-18–FR-21: raw bytes must remain available for Paystack signature verification.
  app.use(
    express.json({
      limit: "100kb",
      verify(req, res, buffer) {
        if (
          req.originalUrl.split("?")[0].replace(/\/$/, "") ===
          "/api/payments/webhook"
        )
          req.rawBody = Buffer.from(buffer);
      },
    }),
  );
  app.use("/api", apiRoutes(config, catalog, services, payment));
  app.use(
    express.static(fileURLToPath(new URL("../client/", import.meta.url)), {
      dotfiles: "ignore",
      index: "index.html",
      redirect: false,
      setHeaders(res) {
        res.setHeader("Cache-Control", "no-cache");
      },
    }),
  );
  app.use((req, res, next) => {
    if (
      ["GET", "HEAD"].includes(req.method) &&
      !req.path.startsWith("/api") &&
      req.get("Accept")?.includes("text/html")
    ) {
      return res
        .status(404)
        .sendFile(
          fileURLToPath(new URL("../client/404.html", import.meta.url)),
        );
    }
    next();
  });
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
