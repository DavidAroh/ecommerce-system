import { parseConfig } from "../../config.js";
import { createDatabase } from "../connection.js";
import { createSupabaseAdmin } from "../../services/supabase.js";
import { academicPeople, seedAcademic } from "./academic.js";

const config = parseConfig();
let database;
try {
  if (config.NODE_ENV !== "development" || config.SEED_ENABLED !== "true")
    throw new Error("Seed requires development mode and SEED_ENABLED=true.");
  if (!config.SEED_PASSWORD || config.SEED_PASSWORD.length < 16)
    throw new Error("Set SEED_PASSWORD to at least 16 characters.");
  const supabase = createSupabaseAdmin(config);
  database = createDatabase(config);
  const preflight = await database.query(
    "SELECT to_regclass('public.schema_migrations') IS NOT NULL AS ready",
  );
  if (!preflight.rows[0].ready)
    throw new Error("Apply migrations before seeding.");
  const people = [];
  for (const fixture of academicPeople) {
    let existing;
    for (let page = 1; ; page++) {
      const { data, error } = await supabase.auth.admin.listUsers({
        page,
        perPage: 100,
      });
      if (error) throw new Error("Cannot list seed identities.");
      existing = data.users.find(
        (user) => user.email?.toLowerCase() === fixture.email,
      );
      if (existing || data.users.length < 100) break;
    }
    if (existing && existing.app_metadata?.rsu_seed !== true)
      throw new Error("A fixture email belongs to a non-fixture identity.");
    if (!existing) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: fixture.email,
        password: config.SEED_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: fixture.full_name },
        app_metadata: { rsu_seed: true },
      });
      if (error)
        throw new Error(
          "Cannot create seed identity. Apply the migration first.",
        );
      existing = data.user;
    }
    people.push({ ...fixture, id: existing.id });
  }
  const client = await database.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(942801538)");
    await seedAcademic(client, people);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  console.log(
    "Academic fixtures ready: 1 admin, 2 sellers, 2 students, 6 departments and 11 sample books. No real payments or official hubs were created.",
  );
} catch (error) {
  console.error(
    error.message.startsWith("Seed ") || error.message.startsWith("Set SEED_")
      ? error.message
      : "Seed failed. Verify migrations and service configuration. Existing fixture identities are retained for a safe retry.",
  );
  process.exitCode = 1;
} finally {
  await database?.end();
}
