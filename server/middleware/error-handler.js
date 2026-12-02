import { HttpError } from "../utils/http-error.js";

export function notFound(req, res, next) {
  next(new HttpError(404, "NOT_FOUND", "This API endpoint does not exist."));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const databaseErrors = {
    23505: [
      409,
      "RECORD_EXISTS",
      "A record with these details already exists.",
    ],
    23503: [
      409,
      "RECORD_REFERENCED",
      "A referenced record is unavailable or still in use.",
    ],
    23514: [
      422,
      "INVALID_RECORD",
      "The record does not satisfy the required constraints.",
    ],
    22003: [
      422,
      "AMOUNT_OUT_OF_RANGE",
      "The requested amount is outside the supported range.",
    ],
    "42P01": [
      503,
      "DATABASE_NOT_READY",
      "Apply the pending database migrations.",
    ],
    42703: [
      503,
      "DATABASE_NOT_READY",
      "Apply the pending database migrations.",
    ],
  };
  if (!(error instanceof HttpError) && databaseErrors[error.code])
    error = new HttpError(...databaseErrors[error.code]);
  const malformed = error.type === "entity.parse.failed";
  const tooLarge = error.type === "entity.too.large";
  const status = malformed
    ? 400
    : tooLarge
      ? 413
      : error instanceof HttpError
        ? error.status
        : 500;
  if (status >= 500)
    console.error(`[${req.id}] Request failed (${error.name || "Error"}).`);
  res.status(status).json({
    error: {
      code: malformed
        ? "INVALID_JSON"
        : tooLarge
          ? "BODY_TOO_LARGE"
          : error instanceof HttpError
            ? error.code
            : "INTERNAL_ERROR",
      message: malformed
        ? "Request body must be valid JSON."
        : tooLarge
          ? "Request body is too large."
          : error instanceof HttpError
            ? error.message
            : "Something went wrong. Please try again.",
      ...(error instanceof HttpError && error.details
        ? { details: error.details }
        : {}),
      request_id: req.id,
    },
  });
}
