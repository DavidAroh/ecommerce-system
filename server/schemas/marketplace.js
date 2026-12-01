import { z } from "zod";
export const uuid = z.uuid().transform((value) => value.toLowerCase());
const text = (max) => z.string().trim().min(1).max(max);
export const level = z.coerce
  .number()
  .int()
  .refine(
    (n) => [100, 200, 300, 400, 500, 600, 700].includes(n),
    "Choose a supported academic level.",
  );
export const pagination = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};
export const price = z
  .number()
  .finite()
  .min(0)
  .max(99999999.99)
  .refine(
    (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
    "Use at most two decimal places.",
  );
export const listQuery = z.object(pagination).strict();
export const bookQuery = z
  .object({
    ...pagination,
    search: z.string().trim().max(100).optional(),
    department_id: uuid.optional(),
    seller_id: uuid.optional(),
    course: z.string().trim().max(20).optional(),
    level: level.optional(),
    format: z.enum(["paperback", "hardcover", "spiral_bound"]).optional(),
    condition: z
      .enum(["new", "like_new", "very_good", "good", "fair"])
      .optional(),
    min_price: z.coerce.number().min(0).max(99999999.99).optional(),
    max_price: z.coerce.number().min(0).max(99999999.99).optional(),
    sort: z
      .enum(["newest", "price_asc", "price_desc", "title"])
      .default("newest"),
  })
  .strict()
  .refine(
    (q) =>
      q.min_price === undefined ||
      q.max_price === undefined ||
      q.min_price <= q.max_price,
    { message: "Maximum price must be at least the minimum price." },
  );
export const profile = z
  .object({
    full_name: text(150).optional(),
    phone: text(30).min(7).nullable().optional(),
    department_id: uuid.nullable().optional(),
    academic_level: level.nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field.");
export const sellerApplication = z
  .object({
    display_name: text(150),
    bio: z.string().trim().max(2000).default(""),
    department_id: uuid,
    affiliation: text(300),
    evidence_note: text(3000),
  })
  .strict();
export const sellerReview = z
  .object({ decision: z.enum(["approved", "rejected"]), note: text(3000) })
  .strict();
const bookFields = {
  title: text(200),
  description: z.string().trim().max(10000),
  author: text(200),
  edition: text(100),
  isbn: z.string().trim().max(30).nullable(),
  department_id: uuid,
  academic_level: level,
  format: z.enum(["paperback", "hardcover", "spiral_bound"]),
  condition: z.enum(["new", "like_new", "very_good", "good", "fair"]),
  condition_notes: z.string().trim().max(2000),
  price,
  stock_qty: z.number().int().min(0).max(100000),
  course_ids: z
    .array(uuid)
    .max(20)
    .refine(
      (values) => new Set(values).size === values.length,
      "Duplicate course references.",
    ),
};
export const book = z
  .object({
    ...bookFields,
    description: bookFields.description.default(""),
    isbn: bookFields.isbn.optional(),
    condition_notes: bookFields.condition_notes.default(""),
    course_ids: bookFields.course_ids.default([]),
  })
  .strict();
export const bookUpdate = z
  .object({ ...bookFields, expected_revision: z.number().int().positive() })
  .partial()
  .strict()
  .refine(
    (value) => Object.keys(value).length > 0,
    "Provide at least one field.",
  );
export const adminBookCreate = book.extend({ seller_id: uuid }).strict();
export const fulfilment = z
  .object({
    kind: z.enum(["seller_pickup", "campus_pickup"]),
    title: text(150),
    location: text(300),
    instructions: text(2000),
    is_active: z.boolean().default(false),
  })
  .strict();
export const department = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .max(100),
    name: text(150),
    is_active: z.boolean().default(true),
  })
  .strict();
export const course = z
  .object({
    department_id: uuid,
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,5} [0-9]{3}$/),
    title: text(200),
    academic_level: level,
    is_active: z.boolean().default(true),
  })
  .strict();
export const quantity = z.number().int().min(1).max(100);
export const orderRequest = z
  .object({
    items: z
      .array(z.object({ book_id: uuid, quantity }).strict())
      .min(1)
      .max(50)
      .refine(
        (items) =>
          new Set(items.map((item) => item.book_id)).size === items.length,
        "Duplicate book IDs.",
      ),
    fulfilment_option_id: uuid,
    contact: z
      .object({
        name: text(150),
        email: z.email().max(254),
        phone: text(30).min(7),
      })
      .strict(),
  })
  .strict();
export const orderState = z
  .object({
    status: z.enum(["accepted", "ready", "collected", "cancelled", "rejected"]),
  })
  .strict();
export const orderList = z
  .object({
    ...pagination,
    status: z
      .enum([
        "requested",
        "accepted",
        "ready",
        "collected",
        "cancelled",
        "rejected",
      ])
      .optional(),
  })
  .strict();
export const password = z.string().min(12).max(128);
export const authSchemas = {
  register: z
    .object({
      email: z.email().max(254),
      password,
      full_name: text(150),
      phone: text(30).min(7).optional(),
      account_type: z.enum(["student", "seller_request"]).default("student"),
    })
    .strict(),
  login: z
    .object({ email: z.email().max(254), password: z.string().min(1).max(128) })
    .strict(),
  refresh: z.object({ refresh_token: text(4096) }).strict(),
  recover: z.object({ email: z.email().max(254) }).strict(),
  verify: z
    .object({ token_hash: text(4096), type: z.enum(["signup", "recovery"]) })
    .strict(),
  password: z.object({ password, refresh_token: text(4096) }).strict(),
};
export const endpoint = (
  body = z.object({}).strict().optional(),
  params = z.object({}).strict(),
  query = z.object({}).strict(),
) => z.object({ body, params, query });
export const idParams = z.object({ id: uuid }).strict();
export const bookParams = z.object({ bookId: uuid }).strict();
export const item = z.object({ book_id: uuid, quantity }).strict();
export const itemQuantity = z.object({ quantity }).strict();
export const review = z
  .object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(3000).default(""),
  })
  .strict();
export const listingState = z
  .object({ status: z.enum(["draft", "pending_review", "paused", "archived"]) })
  .strict();
export const listingReview = z
  .object({ decision: z.enum(["published", "rejected"]), note: text(2000) })
  .strict();
export const fulfilmentUpdate = z
  .object({
    kind: z.enum(["seller_pickup", "campus_pickup"]).optional(),
    title: text(150).optional(),
    location: text(300).optional(),
    instructions: text(2000).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const sellerProfile = z
  .object({
    display_name: text(150).optional(),
    bio: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const departmentUpdate = z
  .object({
    slug: z
      .string()
      .max(100)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .optional(),
    name: text(150).optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const courseUpdate = z
  .object({
    department_id: uuid.optional(),
    code: z
      .string()
      .trim()
      .max(20)
      .toUpperCase()
      .regex(/^[A-Z]{2,5} [0-9]{3}$/)
      .optional(),
    title: text(200).optional(),
    academic_level: level.optional(),
    is_active: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const userStatus = z
  .object({ status: z.enum(["active", "suspended"]) })
  .strict();
export const issue = z
  .object({
    reason: z.enum([
      "wrong_book",
      "damaged",
      "missing_pages",
      "collection",
      "other",
    ]),
    description: text(3000),
  })
  .strict();
export const issueResolution = z
  .object({ status: z.enum(["resolved", "closed"]), resolution: text(3000) })
  .strict();
export const moderation = z
  .object({ status: z.enum(["published", "hidden"]), note: text(2000) })
  .strict();
export const address = z
  .object({
    street: text(300),
    city: text(100),
    state: text(100),
    country: text(100).default("Nigeria"),
    postal_code: z.string().trim().max(20).nullable().optional(),
    is_default: z.boolean().default(false),
  })
  .strict();
export const privateList = z
  .object({
    ...pagination,
    status: z.string().max(30).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();
export const reportQuery = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    period: z.enum(["day", "week", "month"]).default("day"),
  })
  .strict()
  .refine(
    (q) => !q.from || !q.to || q.from <= q.to,
    "End date must follow start date.",
  );
export const checkout = orderRequest
  .extend({ payment_method: z.enum(["paystack", "pay_on_collection"]) })
  .strict();
export const checkoutId = z.object({ checkout_id: uuid }).strict();
export const referenceParams = z
  .object({ reference: z.string().regex(/^RSU-[A-F0-9]{32}$/) })
  .strict();
export const collect = z
  .object({ payment_received: z.boolean().default(false) })
  .strict();
export const refund = z
  .object({ reason: text(2000), return_received: z.boolean().default(false) })
  .strict();
export const jobParams = z
  .object({ kind: z.enum(["email", "payment"]), id: uuid })
  .strict();
