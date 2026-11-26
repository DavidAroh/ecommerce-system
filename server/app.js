import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { parseConfig } from "./config.js";
import { apiRoutes } from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { HttpError } from "./utils/http-error.js";
import { createCatalog } from "./services/catalog.js";

export function createApp(config = parseConfig(), { catalogDatabase } = {}) {
  const app = express();
  const catalog = createCatalog(config, catalogDatabase);
  app.locals.catalog = catalog;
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
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === config.FRONTEND_ORIGIN)
          return callback(null, true);
        callback(
          new HttpError(
            403,
            "ORIGIN_NOT_ALLOWED",
            "This origin is not allowed.",
          ),
        );
      },
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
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
        if (req.originalUrl.split("?")[0] === "/api/payments/webhook")
          req.rawBody = Buffer.from(buffer);
      },
    }),
  );
  app.use("/api", apiRoutes(config, catalog));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
