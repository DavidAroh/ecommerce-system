import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../app.js";
import { parseConfig } from "../config.js";
import { migrate } from "../db/migrate.js";

const id = (group, index) =>
  `${group}0000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const department = (index) => id(4, index);
const seller = (index) => id(8, index);
const book = (index) => id(5, index);
const course = (index) => id(6, index);
let database, app;

beforeAll(async () => {
  database = new PGlite();
  await database.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  const adapter = {
    connect: async () => ({
      query: async (sql, params) =>
        params
          ? database.query(sql, params)
          : (await database.exec(sql)).at(-1),
      release() {},
    }),
  };
  await migrate(adapter);
  for (const [index, slug, name, active] of [
    [1, "engineering", "Faculty of Engineering", true],
    [2, "law", "Faculty of Law", true],
    [3, "inactive", "Inactive Department", false],
  ]) {
    await database.query(
      "INSERT INTO public.departments(id,slug,name,is_active) VALUES($1,$2,$3,$4)",
      [department(index), slug, name, active],
    );
  }
  for (const [index, dept, code, active] of [
    [1, 1, "ENG 201", true],
    [2, 1, "ENG 202", false],
    [3, 3, "HID 301", true],
    [4, 2, "LAW 211", true],
    [5, 1, "ENG 203", true],
  ]) {
    await database.query(
      "INSERT INTO public.courses(id,department_id,code,title,academic_level,is_active) VALUES($1,$2,$3,$4,200,$5)",
      [course(index), department(dept), code, `Sample ${code} course`, active],
    );
  }
  for (const [index, status, role, verification, dept] of [
    [1, "active", "seller", "approved", 1],
    [2, "active", "seller", "pending", 1],
    [3, "suspended", "seller", "approved", 1],
    [4, "active", "seller", "approved", 3],
    [5, "active", "student", "approved", 1],
  ]) {
    await database.query(
      "INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)",
      [
        seller(index),
        JSON.stringify({
          full_name: "PRIVATE LEGAL NAME",
          phone: "08000000000",
        }),
      ],
    );
    await database.query(
      "UPDATE public.users SET role=$2,status=$3 WHERE id=$1",
      [seller(index), role, status],
    );
    await database.query(
      "INSERT INTO public.seller_profiles(user_id,display_name,bio,department_id,verification_status) VALUES($1,$2,$3,$4,$5)",
      [
        seller(index),
        `Lecturer Example ${index}`,
        "PRIVATE BIO",
        department(dept),
        verification,
      ],
    );
    await database.query(
      "INSERT INTO public.seller_applications(user_id,affiliation,evidence_note) VALUES($1,$2,$3)",
      [seller(index), "PRIVATE AFFILIATION", "PRIVATE EVIDENCE"],
    );
  }
  const fixtures = [
    {
      index: 1,
      title: "Applied Fluid Mechanics",
      price: 8500,
      author: "Flow Author",
    },
    {
      index: 2,
      title: "Engineering Mathematics",
      price: 6500,
      condition: "like_new",
    },
    {
      index: 3,
      title: "Constitutional Law",
      price: 12000,
      department: 2,
      format: "hardcover",
    },
    {
      index: 4,
      title: "Out of Stock Engineering Text",
      price: 9500,
      stock: 0,
      level: 300,
    },
    ...[
      "draft",
      "pending_review",
      "paused",
      "rejected",
      "archived",
      "legacy",
    ].map((status, index) => ({ index: index + 5, status })),
    { index: 11, active: false },
    { index: 12, seller: 2 },
    { index: 13, seller: 3 },
    { index: 14, department: 3 },
    { index: 15, seller: 4 },
    { index: 16, seller: 5 },
  ];
  for (const item of fixtures) {
    await database.query(
      `INSERT INTO public.products(id,name,description,price,sku,stock_qty,is_active,seller_id,department_id,
      author,edition,isbn,academic_level,format,condition,moderation_status) VALUES($1,$2,'Fixture description',$3,$4,$5,$6,$7,$8,$9,'6th SI Edition','9780000000001',$10,$11,$12,$13)`,
      [
        book(item.index),
        item.title || `Hidden Sample ${item.index}`,
        item.price || 5000,
        `CATALOG-TEST-${item.index}`,
        item.stock ?? 4,
        item.active ?? true,
        seller(item.seller || 1),
        department(item.department || 1),
        item.author || "Sample Author",
        item.level || 200,
        item.format || "paperback",
        item.condition || "new",
        item.status || "published",
      ],
    );
  }
  for (const [bookIndex, courseIndex] of [
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 1],
    [3, 4],
  ])
    await database.query(
      "INSERT INTO public.book_courses(book_id,course_id) VALUES($1,$2)",
      [book(bookIndex), course(courseIndex)],
    );
  app = createApp(parseConfig({ NODE_ENV: "test" }), {
    catalogDatabase: database,
  });
}, 60000);

afterAll(async () => {
  await app?.locals.catalog.close();
  await database?.close();
});

describe("public academic catalogue", () => {
  it("returns paginated active departments and courses, including empty pages with a truthful total", async () => {
    const departments = await request(app).get(
      "/api/departments?limit=1&page=2",
    );
    expect(departments.status).toBe(200);
    expect(departments.body.data[0].slug).toBe("law");
    expect(departments.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      pages: 2,
    });
    const courses = await request(app).get(
      "/api/courses?department=engineering&code=eng201&level=200",
    );
    expect(courses.body.data.map((item) => item.code)).toEqual(["ENG 201"]);
    const all = await request(app).get("/api/courses");
    expect(all.body.data.map((item) => item.code)).toEqual([
      "ENG 201",
      "ENG 203",
      "LAW 211",
    ]);
    const empty = await request(app).get("/api/books?limit=2&page=999");
    expect(empty.body.data).toEqual([]);
    expect(empty.body.pagination.total).toBe(4);
  });
  it("exposes only published, active books from approved active sellers and active departments", async () => {
    const response = await request(app).get("/api/books");
    expect(response.status).toBe(200);
    expect(response.body.pagination.total).toBe(4);
    expect(response.body.data.map((item) => item.id).sort()).toEqual(
      [1, 2, 3, 4].map(book),
    );
    for (let index = 5; index <= 16; index++)
      expect((await request(app).get(`/api/books/${book(index)}`)).status).toBe(
        404,
      );
  });
  it("returns book metadata and active course references without private seller information", async () => {
    const response = await request(app).get(`/api/books/${book(1)}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      title: "Applied Fluid Mechanics",
      price: "8500.00",
      author: "Flow Author",
      format: "paperback",
      condition: "new",
      department: { slug: "engineering" },
      seller: { display_name: "Lecturer Example 1" },
    });
    expect(response.body.data.courses.map((item) => item.code)).toEqual([
      "ENG 201",
    ]);
    expect(response.body.data.seller).toEqual({
      id: seller(1),
      display_name: "Lecturer Example 1",
      verification_status: "approved",
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /PRIVATE|08000000000|evidence_note|contact_email|review_note|phone/,
    );
  });
  it("combines course, department, level, format, condition and price filters", async () => {
    const response = await request(app)
      .get("/api/books")
      .query({
        department: "engineering",
        course: "eng201",
        level: 200,
        format: "paperback",
        condition: "like_new",
        min_price: 6000,
        max_price: 7000,
        seller_id: seller(1),
      });
    expect(response.body.data.map((item) => item.id)).toEqual([book(2)]);
    const mismatch = await request(app).get(
      "/api/books?department=law&course=ENG201",
    );
    expect(mismatch.body.data).toEqual([]);
    expect(mismatch.body.pagination.total).toBe(0);
  });
  it("searches title, author, edition, ISBN, seller, department and normalized course codes", async () => {
    for (const [search, expected] of [
      ["fluid", [1]],
      ["Flow Author", [1]],
      ["eng201", [1, 2]],
      ["ENG 201", [1, 2]],
      ["Faculty of Law", [3]],
      ["Lecturer Example 1", [1, 2, 3, 4]],
      ["6th SI", [1, 2, 3, 4]],
      ["9780000000001", [1, 2, 3, 4]],
    ]) {
      const response = await request(app).get("/api/books").query({ search });
      expect(response.status).toBe(200);
      expect(response.body.data.map((item) => item.id).sort()).toEqual(
        expected.map(book),
      );
    }
  });
  it("treats SQL and LIKE metacharacters as literal search text", async () => {
    for (const search of ["%", "_", "' OR TRUE --", "\\"]) {
      const response = await request(app).get("/api/books").query({ search });
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    }
  });
  it("sorts prices numerically, uses stable pagination and distinguishes in-stock from out-of-stock", async () => {
    const low = await request(app).get("/api/books?sort=price_asc&limit=2");
    const next = await request(app).get(
      "/api/books?sort=price_asc&limit=2&page=2",
    );
    expect(low.body.data.map((item) => item.price)).toEqual([
      "6500.00",
      "8500.00",
    ]);
    expect(next.body.data.map((item) => item.price)).toEqual([
      "9500.00",
      "12000.00",
    ]);
    const out = await request(app).get("/api/books?in_stock=false");
    expect(out.body.data.map((item) => item.id)).toEqual([book(4)]);
    const stock = await request(app).get("/api/books?in_stock=true");
    expect(stock.body.pagination.total).toBe(3);
  });
  it("rejects malformed, repeated, unbounded and unrecognized inputs", async () => {
    for (const path of [
      "/api/books/not-a-uuid",
      "/api/books?limit=51",
      "/api/books?page=1.5",
      "/api/books?page=1001",
      "/api/books?level=250",
      "/api/books?min_price=9000&max_price=1",
      "/api/books?sort=price;DROP",
      "/api/books?search=a&search=b",
      "/api/books?moderation_status=draft",
      "/api/books?in_stock=1",
      "/api/courses?code=invalid",
      "/api/departments?unknown=1",
    ]) {
      const response = await request(app).get(path);
      expect(response.status, path).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
  it("keeps catalogue mutations private and validates or authenticates new workflow routes", async () => {
    for (const [path, status] of [
      ["/api/books", 404],
      ["/api/auth/register", 400],
      ["/api/orders", 401],
      ["/api/payments/initialize", 401],
    ]) {
      expect((await request(app).post(path).send({})).status).toBe(status);
    }
    expect(
      (
        await request(app)
          .put(`/api/books/${book(1)}`)
          .send({ price: 1 })
      ).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/books/${book(1)}`)).status).toBe(
      404,
    );
    expect(
      (
        await database.query(
          "SELECT price::text AS price FROM public.products WHERE id=$1",
          [book(1)],
        )
      ).rows[0].price,
    ).toBe("8500.00");
  });
  it("returns an honest unavailable state when no database is configured", async () => {
    const unconfigured = createApp(parseConfig({ NODE_ENV: "test" }));
    const response = await request(unconfigured).get("/api/books");
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("DATABASE_NOT_CONFIGURED");
    expect(
      (await request(unconfigured).get("/api/books?limit=500")).status,
    ).toBe(400);
  });
  it("returns a safe setup error for a database without the academic migration", async () => {
    const emptyDatabase = new PGlite();
    try {
      const unprepared = createApp(parseConfig({ NODE_ENV: "test" }), {
        catalogDatabase: emptyDatabase,
      });
      const response = await request(unprepared).get("/api/books");
      expect(response.status).toBe(503);
      expect(response.body.error.code).toBe("CATALOG_NOT_READY");
      expect(JSON.stringify(response.body)).not.toMatch(
        /SELECT |JOIN |postgres:\/\//,
      );
    } finally {
      await emptyDatabase.close();
    }
  });
  it("does not close an injected database owned by the calling application", async () => {
    await app.locals.catalog.close();
    expect((await database.query("SELECT 1 AS value")).rows[0].value).toBe(1);
  });
});
