import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../db/migrate.js";
import { seedCatalogAndOrders, seedPeople } from "../db/seed/data.js";

let db;
const people = seedPeople.map((person, index) => ({
  ...person,
  id: `90000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
}));
const adapter = {
  connect: async () => ({
    query: async (sql, params) =>
      params ? db.query(sql, params) : (await db.exec(sql)).at(-1),
    release() {},
  }),
};

beforeAll(async () => {
  db = new PGlite();
  // Isolated PostgreSQL bootstrap matching Supabase-owned surfaces; no remote database is used.
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  await migrate(adapter);
  for (const person of people)
    await db.query(
      "INSERT INTO auth.users(id,raw_user_meta_data) VALUES ($1,$2)",
      [
        person.id,
        JSON.stringify({ full_name: person.full_name, role: "admin" }),
      ],
    );
  await seedCatalogAndOrders(db, people);
}, 60000);
afterAll(async () => {
  await db?.close();
});

describe("migration and seed on isolated PostgreSQL", () => {
  it("creates all required relations and fixtures", async () => {
    const counts =
      await db.query(`SELECT (SELECT count(*)::int FROM public.users) users,
      (SELECT count(*)::int FROM public.products) products,(SELECT count(*)::int FROM public.categories) categories,
      (SELECT count(*)::int FROM public.orders) orders`);
    expect(counts.rows[0]).toEqual({
      users: 3,
      products: 30,
      categories: 6,
      orders: 3,
    });
    const policies = await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity",
    );
    expect(policies.rows).toHaveLength(30);
    expect(policies.rows.map(({ tablename }) => tablename)).toEqual(
      expect.arrayContaining(["group_batches", "group_batch_members"]),
    );
    const access = await db.query(`SELECT
      has_table_privilege('anon', 'public.group_batch_members', 'SELECT') AS guest_can_read,
      has_table_privilege('authenticated', 'public.group_batch_members', 'SELECT') AS user_can_read`);
    expect(access.rows[0]).toEqual({
      guest_can_read: false,
      user_can_read: false,
    });
  });
  it("can rerun migration and seed without duplicating orders or deducting stock twice", async () => {
    const before = await db.query(
      "SELECT id,stock_qty FROM public.products ORDER BY id",
    );
    await migrate(adapter);
    await seedCatalogAndOrders(db, people);
    expect(
      (await db.query("SELECT id,stock_qty FROM public.products ORDER BY id"))
        .rows,
    ).toEqual(before.rows);
    expect(
      (await db.query("SELECT count(*)::int count FROM public.payments"))
        .rows[0].count,
    ).toBe(3);
  });
  it("enforces ownership, money, quantity, and idempotency constraints", async () => {
    await expect(
      db.query("UPDATE public.products SET stock_qty=-1 WHERE id=$1", [
        "20000000-0000-4000-8000-000000000001",
      ]),
    ).rejects.toThrow();
    await expect(db.exec("UPDATE public.orders SET total=1")).rejects.toThrow();
    await expect(
      db.query("UPDATE public.orders SET address_id=$1 WHERE user_id=$2", [
        "30000000-0000-4000-8000-000000000002",
        people[1].id,
      ]),
    ).rejects.toThrow();
    await expect(
      db.exec(
        "UPDATE public.payments SET gateway_ref='fixture-only-1' WHERE gateway_ref='fixture-only-2'",
      ),
    ).rejects.toThrow();
    await expect(
      db.exec(
        "UPDATE public.coupons SET discount_value=101 WHERE discount_type='percent'",
      ),
    ).rejects.toThrow();
  });
  it("defaults new identities to students regardless of metadata", async () => {
    const id = "90000000-0000-4000-8000-000000000099";
    await db.query(
      "INSERT INTO auth.users(id,raw_user_meta_data) VALUES ($1,$2)",
      [id, JSON.stringify({ full_name: "Fixture", role: "admin" })],
    );
    expect(
      (await db.query("SELECT role FROM public.users WHERE id=$1", [id]))
        .rows[0].role,
    ).toBe("student");
    await db.query("DELETE FROM auth.users WHERE id=$1", [id]);
  });
  it("isolates customer order data and denies direct role escalation", async () => {
    await db.exec("SET ROLE authenticated");
    try {
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [
        people[1].id,
      ]);
      const orders = await db.query("SELECT user_id FROM public.orders");
      expect(orders.rows.length).toBe(2);
      expect(orders.rows.every((row) => row.user_id === people[1].id)).toBe(
        true,
      );
      expect(
        (await db.query("SELECT * FROM public.payments")).rows.length,
      ).toBe(2);
      await expect(
        db.query("UPDATE public.users SET role='admin' WHERE id=$1", [
          people[1].id,
        ]),
      ).rejects.toThrow();
    } finally {
      await db.exec("RESET ROLE");
    }
  });
  it("hides private data and legacy boutique inventory from public catalog reads", async () => {
    await db.exec(
      "UPDATE public.products SET is_active=false WHERE sku='AT-01-001'; SET ROLE anon",
    );
    try {
      expect(
        (await db.query("SELECT id FROM public.products")).rows.length,
      ).toBe(0);
      await expect(db.query("SELECT * FROM public.orders")).rejects.toThrow();
    } finally {
      await db.exec(
        "RESET ROLE; UPDATE public.products SET is_active=true WHERE sku='AT-01-001'",
      );
    }
  });
  it("allows active admin reads while denying suspended customer reads", async () => {
    await db.query("UPDATE public.users SET status='suspended' WHERE id=$1", [
      people[1].id,
    ]);
    await db.exec("SET ROLE authenticated");
    try {
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [
        people[1].id,
      ]);
      expect((await db.query("SELECT * FROM public.orders")).rows).toHaveLength(
        0,
      );
      await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [
        people[0].id,
      ]);
      expect((await db.query("SELECT * FROM public.orders")).rows).toHaveLength(
        3,
      );
      expect(
        (await db.query("SELECT * FROM public.audit_log")).rows,
      ).toHaveLength(0);
    } finally {
      await db.exec("RESET ROLE");
      await db.query("UPDATE public.users SET status='active' WHERE id=$1", [
        people[1].id,
      ]);
    }
  });
});
