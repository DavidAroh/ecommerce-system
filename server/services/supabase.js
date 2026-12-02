import { createClient } from "@supabase/supabase-js";
import { HttpError } from "../utils/http-error.js";
const timeoutFetch = (url, options = {}) =>
  fetch(url, {
    ...options,
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)])
      : AbortSignal.timeout(10000),
  });

export function createSupabaseAdmin(config) {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    throw new HttpError(
      503,
      "SERVICE_NOT_CONFIGURED",
      "Supabase has not been configured.",
    );
  }
  return createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    global: { fetch: timeoutFetch },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

// A new client per Auth operation prevents session state crossing between requests.
export function createSupabaseAuth(config) {
  const key = config.SUPABASE_PUBLISHABLE_KEY || config.SUPABASE_ANON_KEY;
  if (!config.SUPABASE_URL || !key)
    throw new HttpError(
      503,
      "SERVICE_NOT_CONFIGURED",
      "Supabase public Auth has not been configured.",
    );
  return createClient(config.SUPABASE_URL, key, {
    global: { fetch: timeoutFetch },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
