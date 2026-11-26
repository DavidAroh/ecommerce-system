import { HttpError } from "../utils/http-error.js";

export function notFound(req, res, next) {
  next(new HttpError(404, "NOT_FOUND", "This API endpoint does not exist."));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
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
