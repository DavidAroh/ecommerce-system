import { readFileSync } from "node:fs";
import pg from "pg";

export function createDatabase(config) {
  if (!config.DATABASE_URL)
    throw new Error(
      "Set DATABASE_URL in server/.env before running database commands.",
    );
  const url = new URL(config.DATABASE_URL);
  if (
    ["sslmode", "sslcert", "sslkey", "sslrootcert"].some((key) =>
      url.searchParams.has(key),
    )
  ) {
    throw new Error(
      "Remove SSL query parameters from DATABASE_URL; configure DATABASE_SSL and DATABASE_SSL_CA_PATH instead.",
    );
  }
  return new pg.Pool({
    connectionString: config.DATABASE_URL,
    ssl:
      config.DATABASE_SSL === "true"
        ? {
            rejectUnauthorized: true,
            ...(config.DATABASE_SSL_CA_PATH
              ? { ca: readFileSync(config.DATABASE_SSL_CA_PATH, "utf8") }
              : {}),
          }
        : false,
    max: 3,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
  });
}
