import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { fixture, ids } from "./helpers/marketplace.js";
import { academicPeople, seedAcademic } from "../db/seed/academic.js";

let f, people;
beforeAll(async () => {
  f = await fixture();
  // Isolated PostgreSQL only; this test never creates users in a Supabase project.
  await f.database.query("DELETE FROM public.book_courses");
  await f.database.query("DELETE FROM public.products");
  await f.database.query("DELETE FROM public.courses");
  await f.database.query("DELETE FROM public.fulfilment_options");
  await f.database.query("DELETE FROM public.seller_profiles");
  await f.database.query("DELETE FROM public.departments");
  people = academicPeople.map((person, index) => ({
    ...person,
    id: [ids.admin, ids.seller, ids.seller2, ids.buyer, ids.buyer2][index],
  }));
  const client = await f.database.connect();
  try {
    await client.query("BEGIN");
    await seedAcademic(client, people);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}, 60000);
afterAll(async () => {
  await f?.close();
});
describe("academic development seed", () => {
  it("creates fictional academic inventory without inventing official hubs", async () => {
    const result = await f.database.query(
      "SELECT (SELECT count(*)::int FROM public.departments) departments,(SELECT count(*)::int FROM public.products) books,(SELECT count(*)::int FROM public.products WHERE moderation_status='published') published",
    );
    expect(result.rows[0]).toEqual({
      departments: 6,
      books: 11,
      published: 11,
    });
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.fulfilment_options WHERE kind='campus_pickup'",
        )
      ).rows[0].count,
    ).toBe(0);
    expect(
      (
        await f.database.query("SELECT role FROM public.users WHERE id=$1", [
          ids.buyer,
        ])
      ).rows[0].role,
    ).toBe("student");
  });
  it("does not duplicate records or reset consumed stock on reruns", async () => {
    await f.database.query(
      "UPDATE public.products SET stock_qty=0 WHERE id=$1",
      [ids.book],
    );
    const client = await f.database.connect();
    try {
      await client.query("BEGIN");
      await seedAcademic(client, people);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    expect(
      (
        await f.database.query(
          "SELECT stock_qty FROM public.products WHERE id=$1",
          [ids.book],
        )
      ).rows[0].stock_qty,
    ).toBe(0);
    expect(
      (
        await f.database.query(
          "SELECT count(*)::int count FROM public.products",
        )
      ).rows[0].count,
    ).toBe(11);
  });
  it("denies public access to private backend state and moderation fields", async () => {
    const client = await f.database.connect();
    try {
      await client.query("SET ROLE anon");
      expect(
        (await client.query("SELECT id FROM public.products")).rows.length,
      ).toBe(11);
      for (const table of [
        "checkout_sessions",
        "refunds",
        "payment_events",
        "email_outbox",
        "token_revocations",
        "storage_cleanup",
        "seller_applications",
      ])
        await expect(
          client.query(`SELECT * FROM public.${table}`),
        ).rejects.toThrow();
      await expect(
        client.query("SELECT moderation_note FROM public.products"),
      ).rejects.toThrow();
      await expect(
        client.query("SELECT location FROM public.fulfilment_options"),
      ).rejects.toThrow();
      await expect(
        client.query("UPDATE public.users SET role='admin'"),
      ).rejects.toThrow();
    } finally {
      await client.query("RESET ROLE");
      client.release();
    }
  });
});
