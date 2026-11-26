import { z } from "zod";

const optionalText = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().optional(),
);
const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default("127.0.0.1"),
  FRONTEND_ORIGIN: z.url().default("http://localhost:5500"),
  TRUST_PROXY: z.enum(["0", "1"]).default("0"),
  SUPABASE_URL: optionalText,
  SUPABASE_SERVICE_ROLE_KEY: optionalText,
  DATABASE_URL: optionalText,
  DATABASE_SSL: z.enum(["true", "false"]).default("true"),
  DATABASE_SSL_CA_PATH: optionalText,
  PAYSTACK_SECRET_KEY: optionalText,
  PAYSTACK_PUBLIC_KEY: optionalText,
  RESEND_API_KEY: optionalText,
  EMAIL_FROM: optionalText,
  CURRENCY: z.literal("NGN").default("NGN"),
  TAX_RATE: z.coerce.number().min(0).max(1).default(0.075),
  STANDARD_SHIPPING_FEE: z.coerce.number().nonnegative().default(2500),
  EXPRESS_SHIPPING_FEE: z.coerce.number().nonnegative().default(5000),
  SEED_ENABLED: z.enum(["true", "false"]).default("false"),
  SEED_PASSWORD: optionalText,
});

export function parseConfig(environment = process.env) {
  const result = schema.safeParse(environment);
  if (!result.success) {
    throw new Error(
      `Invalid environment fields: ${result.error.issues.map((issue) => issue.path.join(".")).join(", ")}`,
    );
  }
  const config = result.data;
  config.FRONTEND_ORIGIN = new URL(config.FRONTEND_ORIGIN).origin;
  if (
    config.SUPABASE_URL &&
    new URL(config.SUPABASE_URL).protocol !== "https:"
  ) {
    throw new Error("SUPABASE_URL must use HTTPS.");
  }
  if (config.NODE_ENV === "production") {
    if (!config.FRONTEND_ORIGIN.startsWith("https:"))
      throw new Error("Production frontend must use HTTPS.");
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY)
      throw new Error("Production requires Supabase configuration.");
    if (config.DATABASE_SSL !== "true")
      throw new Error("Production database must use TLS.");
    if (config.SEED_ENABLED === "true")
      throw new Error("Seed is disabled in production.");
  }
  return Object.freeze(config);
}
