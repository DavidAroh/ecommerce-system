import { z } from "zod";
import { HttpError } from "../utils/http-error.js";

// NFR-SEC: every implemented endpoint validates all input surfaces.
export const noInput = z.object({
  params: z.object({}).strict(),
  query: z.object({}).strict(),
  body: z.object({}).strict().optional(),
});

export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse({
      params: req.params,
      query: req.query,
      body: req.body,
    });
    if (!parsed.success) {
      return next(
        new HttpError(
          400,
          "VALIDATION_ERROR",
          "Please check the request fields.",
          parsed.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        ),
      );
    }
    req.validated = parsed.data;
    next();
  };
}
