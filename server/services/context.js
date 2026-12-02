import { createHash } from "node:crypto";
import { createDatabase } from "../db/connection.js";
import { createSupabaseAdmin, createSupabaseAuth } from "./supabase.js";
import { HttpError } from "../utils/http-error.js";

export function createServices(config, dependencies = {}) {
  let pool, admin;
  const database = () => {
    if (dependencies.database) return dependencies.database;
    if (!config.DATABASE_URL)
      throw new HttpError(
        503,
        "DATABASE_NOT_CONFIGURED",
        "The marketplace database is not configured.",
      );
    return (pool ??= createDatabase(config));
  };
  const services = {
    database,
    query: (sql, params) => database().query(sql, params),
    admin: () => dependencies.admin || (admin ??= createSupabaseAdmin(config)),
    auth: () =>
      dependencies.auth ? dependencies.auth() : createSupabaseAuth(config),
    fetch: dependencies.fetch || fetch,
    async profile(id) {
      const result = await services.query(
        `SELECT id,full_name,phone,role,status,department_id,academic_level,created_at
        FROM public.users WHERE id=$1`,
        [id],
      );
      const user = result.rows[0];
      if (!user)
        throw new HttpError(
          403,
          "PROFILE_UNAVAILABLE",
          "Your account profile is not ready.",
        );
      if (user.status !== "active")
        throw new HttpError(
          403,
          "ACCOUNT_SUSPENDED",
          "This account has been suspended.",
        );
      return user;
    },
    async requireSeller(id) {
      const result = await services.query(
        `SELECT s.* FROM public.seller_profiles s JOIN public.users u ON u.id=s.user_id
        JOIN public.departments d ON d.id=s.department_id WHERE s.user_id=$1 AND s.verification_status='approved'
          AND u.role='seller' AND u.status='active' AND d.is_active`,
        [id],
      );
      if (!result.rows[0])
        throw new HttpError(
          403,
          "SELLER_ACCESS_REQUIRED",
          "Approved, active seller access is required.",
        );
      return result.rows[0];
    },
    async isRevoked(token) {
      let sessionId = null;
      try {
        const payload = JSON.parse(
          Buffer.from(token.split(".")[1], "base64url").toString(),
        );
        if (
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
            payload.session_id || "",
          )
        )
          sessionId = payload.session_id;
      } catch {}
      const result = await services.query(
        "SELECT 1 FROM public.token_revocations WHERE (token_hash=$1 OR session_id=$2) AND expires_at>now()",
        [createHash("sha256").update(token).digest("hex"), sessionId],
      );
      return result.rows.length > 0;
    },
    async revoke(token, userId) {
      let expiry = Date.now() + 24 * 3600_000,
        sessionId = null;
      try {
        const payload = JSON.parse(
          Buffer.from(token.split(".")[1], "base64url").toString(),
        );
        if (Number.isFinite(payload.exp)) expiry = payload.exp * 1000;
        if (
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
            payload.session_id || "",
          )
        )
          sessionId = payload.session_id;
      } catch {}
      await services.query(
        `INSERT INTO public.token_revocations(token_hash,user_id,expires_at,session_id) VALUES($1,$2,$3,$4)
        ON CONFLICT(token_hash) DO NOTHING`,
        [
          createHash("sha256").update(token).digest("hex"),
          userId,
          sessionId ? "infinity" : new Date(expiry),
          sessionId,
        ],
      );
    },
    async close() {
      await pool?.end();
    },
  };
  return services;
}
