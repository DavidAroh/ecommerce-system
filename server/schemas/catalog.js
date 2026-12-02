import { z } from "zod";

const empty = z.object({}).strict();
const pagination = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
const department = {
  department: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .optional(),
  department_id: z.uuid().optional(),
};
const level = z.coerce
  .number()
  .int()
  .refine((value) => [100, 200, 300, 400, 500, 600, 700].includes(value));
const price = z.coerce.number().finite().min(0).max(99999999.99);
const courseCode = z
  .string()
  .trim()
  .max(20)
  .toUpperCase()
  .regex(/^[A-Z]{2,5}\s*[0-9]{3}$/)
  .transform((value) =>
    value.replace(/\s/g, "").replace(/([A-Z]+)([0-9]+)/, "$1 $2"),
  );
const endpoint = (query, params = empty) =>
  z.object({ params, query, body: empty.optional() });

export const listDepartments = endpoint(z.object(pagination).strict());
export const listCourses = endpoint(
  z
    .object({
      ...pagination,
      ...department,
      level: level.optional(),
      code: courseCode.optional(),
    })
    .strict(),
);
export const listBooks = endpoint(
  z
    .object({
      ...pagination,
      ...department,
      search: z.string().trim().max(100).optional(),
      seller_id: z.uuid().optional(),
      course: courseCode.optional(),
      level: level.optional(),
      format: z.enum(["paperback", "hardcover", "spiral_bound"]).optional(),
      condition: z
        .enum(["new", "like_new", "very_good", "good", "fair"])
        .optional(),
      min_price: price.optional(),
      max_price: price.optional(),
      in_stock: z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional(),
      sort: z
        .enum(["newest", "price_asc", "price_desc", "title"])
        .default("newest"),
    })
    .strict()
    .refine(
      (value) =>
        value.min_price === undefined ||
        value.max_price === undefined ||
        value.min_price <= value.max_price,
      {
        message: "Maximum price must be at least the minimum price.",
        path: ["max_price"],
      },
    ),
);
export const getBook = endpoint(empty, z.object({ id: z.uuid() }).strict());
