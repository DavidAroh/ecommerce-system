import { createClient } from "@supabase/supabase-js";
import { HttpError } from "../utils/http-error.js";

export function createSupabaseAdmin(config) {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    throw new HttpError(
      503,
      "SERVICE_NOT_CONFIGURED",
      "Supabase has not been configured.",
    );
  }
  return createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
