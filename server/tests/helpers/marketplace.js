import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../../db/migrate.js";
import { createApp } from "../../app.js";
import { parseConfig } from "../../config.js";

export const ids = {
  admin: "90000000-0000-4000-8000-000000000001",
  seller: "90000000-0000-4000-8000-000000000002",
  seller2: "90000000-0000-4000-8000-000000000003",
  buyer: "90000000-0000-4000-8000-000000000004",
  buyer2: "90000000-0000-4000-8000-000000000005",
  pending: "90000000-0000-4000-8000-000000000006",
  unverified: "90000000-0000-4000-8000-000000000007",
  department: "40000000-0000-4000-8000-000000000001",
  course: "60000000-0000-4000-8000-000000000001",
  book: "50000000-0000-4000-8000-000000000001",
  book2: "50000000-0000-4000-8000-000000000002",
  option: "70000000-0000-4000-8000-000000000001",
  option2: "70000000-0000-4000-8000-000000000002",
};

// The test adapter serializes PGlite transactions; production uses independent pg connections and row locks.
function poolAdapter(db) {
  let tail = Promise.resolve();
  async function lock() {
    const previous = tail;
    let release;
    tail = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    return release;
  }
  const query = (sql, params) =>
    params
      ? db.query(sql, params)
      : db.exec(sql).then((rows) => rows.at(-1) || { rows: [] });
  return {
    async query(sql, params) {
      const release = await lock();
      try {
        return await query(sql, params);
      } finally {
        release();
      }
    },
    async connect() {
      const release = await lock();
      return { query, release };
    },
  };
}
export async function fixture(environment = {}) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA storage;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb NOT NULL DEFAULT '{}');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  const database = poolAdapter(db);
  await migrate(database);
  const users = new Map(),
    tokens = new Map(),
    refresh = new Map(),
    uploads = new Map();
  const provider = { recoveries: 0 };
  function issue(user, sessionId = randomUUID()) {
    const token = `test.${Buffer.from(JSON.stringify({ sub: user.id, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, session_id: sessionId, jti: randomUUID() })).toString("base64url")}.signed`;
    tokens.set(token, { id: user.id, sessionId });
    const refreshToken = randomUUID();
    refresh.set(refreshToken, { id: user.id, sessionId });
    return {
      user: { ...user },
      session: {
        access_token: token,
        refresh_token: refreshToken,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      },
    };
  }
  async function addUser(id, email, role, confirmed = true) {
    await database.query(
      "INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)",
      [id, JSON.stringify({ full_name: `Sample ${role}` })],
    );
    await database.query("UPDATE public.users SET role=$2 WHERE id=$1", [
      id,
      role,
    ]);
    const user = {
      id,
      email,
      email_confirmed_at: confirmed ? new Date().toISOString() : null,
      password: "test-password-12345",
    };
    users.set(id, user);
    return user;
  }
  for (const [key, role] of [
    ["admin", "admin"],
    ["seller", "seller"],
    ["seller2", "seller"],
    ["buyer", "student"],
    ["buyer2", "student"],
    ["pending", "student"],
    ["unverified", "student"],
  ])
    await addUser(ids[key], `${key}@example.test`, role, key !== "unverified");
  await database.query(
    "INSERT INTO public.departments(id,slug,name) VALUES($1,'engineering','Faculty of Engineering')",
    [ids.department],
  );
  await database.query(
    "INSERT INTO public.courses(id,department_id,code,title,academic_level) VALUES($1,$2,'ENG 201','Sample Course',200)",
    [ids.course, ids.department],
  );
  for (const seller of [ids.seller, ids.seller2])
    await database.query(
      "INSERT INTO public.seller_profiles(user_id,display_name,department_id,verification_status) VALUES($1,'Sample Lecturer',$2,'approved')",
      [seller, ids.department],
    );
  for (const [id, seller] of [
    [ids.book, ids.seller],
    [ids.book2, ids.seller2],
  ]) {
    await database.query(
      `INSERT INTO public.products(id,seller_id,department_id,name,author,edition,academic_level,format,condition,price,sku,stock_qty,moderation_status)
      VALUES($1,$2,$3,'Sample Engineering Book','Sample Author','1st Edition',200,'paperback','new',8500,$1::uuid::text,20,'published')`,
      [id, seller, ids.department],
    );
    await database.query(
      "INSERT INTO public.book_courses(book_id,course_id) VALUES($1,$2)",
      [id, ids.course],
    );
  }
  for (const [option, seller] of [
    [ids.option, ids.seller],
    [ids.option2, ids.seller2],
  ])
    await database.query(
      `INSERT INTO public.fulfilment_options(id,seller_id,kind,title,location,instructions,is_active)
    VALUES($1,$2,'seller_pickup','Seller collection','Sample meeting point','Arrange collection after readiness confirmation.',true)`,
      [option, seller],
    );
  const admin = {
    auth: {
      async getUser(token) {
        const entry = tokens.get(token);
        return entry
          ? { data: { user: users.get(entry.id) }, error: null }
          : { data: {}, error: { status: 401 } };
      },
      admin: {
        async signOut(token) {
          const entry = tokens.get(token);
          for (const [key, value] of refresh)
            if (value.sessionId === entry?.sessionId) refresh.delete(key);
          return { error: null };
        },
        async getUserById(id) {
          return {
            data: { user: users.get(id) },
            error: users.has(id) ? null : { status: 404 },
          };
        },
      },
    },
    storage: {
      from: () => ({
        async upload(path, bytes) {
          uploads.set(path, bytes);
          return { data: { path }, error: null };
        },
        getPublicUrl: (path) => ({
          data: {
            publicUrl: `https://project.supabase.co/storage/v1/object/public/product-images/${path}`,
          },
        }),
        async remove(paths) {
          for (const path of paths) uploads.delete(path);
          return { error: null };
        },
      }),
    },
  };
  const auth = () => {
    let activeUser;
    return {
      auth: {
        async signUp(input) {
          const duplicate = [...users.values()].find(
            (user) => user.email === input.email,
          );
          if (duplicate)
            return {
              data: { user: { id: duplicate.id }, session: null },
              error: null,
            };
          const user = await addUser(
            randomUUID(),
            input.email,
            "student",
            false,
          );
          return { data: { user, session: null }, error: null };
        },
        async signInWithPassword(input) {
          const user = [...users.values()].find(
            (user) =>
              user.email === input.email && user.password === input.password,
          );
          return user
            ? { data: issue(user), error: null }
            : { data: {}, error: { status: 400 } };
        },
        async refreshSession(input) {
          const entry = refresh.get(input.refresh_token);
          return entry
            ? { data: issue(users.get(entry.id), entry.sessionId), error: null }
            : { data: {}, error: { status: 400 } };
        },
        async resetPasswordForEmail() {
          provider.recoveries++;
          return { error: null };
        },
        async verifyOtp(input) {
          const user = users.get(input.token_hash);
          if (!user) return { data: {}, error: { status: 400 } };
          user.email_confirmed_at = new Date().toISOString();
          return { data: issue(user), error: null };
        },
        async setSession(input) {
          const entry = tokens.get(input.access_token),
            other = refresh.get(input.refresh_token);
          if (!entry || !other || entry.id !== other.id)
            return { data: {}, error: { status: 400 } };
          activeUser = users.get(entry.id);
          return { data: issue(activeUser, entry.sessionId), error: null };
        },
        async updateUser(input) {
          activeUser.password = input.password;
          return { data: { user: activeUser }, error: null };
        },
      },
    };
  };
  const gateway = {
    transactions: new Map(),
    refunds: new Map(),
    initializeCalls: 0,
    refundCalls: 0,
    emails: [],
    failInitialize: false,
    failEmail: false,
    failVerify: false,
  };
  const fakeFetch = async (input, init) => {
    const url = new URL(input),
      body = init.body ? JSON.parse(init.body) : null;
    const json = (data) =>
      new Response(JSON.stringify({ status: true, data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    if (url.hostname === "api.resend.com") {
      if (gateway.failEmail) return new Response("{}", { status: 503 });
      gateway.emails.push(body);
      return new Response(JSON.stringify({ id: randomUUID() }), {
        status: 200,
      });
    }
    if (url.hostname !== "api.paystack.co")
      throw new Error("Unexpected test URL");
    if (url.pathname === "/transaction/initialize") {
      gateway.initializeCalls++;
      if (gateway.failInitialize) throw new Error("Network timeout");
      const row = {
        id: 10000 + gateway.initializeCalls,
        reference: body.reference,
        amount: Number(body.amount),
        currency: "NGN",
        domain: "test",
        status: "pending",
        paid_at: new Date().toISOString(),
      };
      gateway.transactions.set(row.reference, row);
      return json({
        reference: body.reference,
        authorization_url: `https://checkout.paystack.com/${body.reference}`,
      });
    }
    if (url.pathname.startsWith("/transaction/verify/")) {
      if (gateway.failVerify) throw new Error("Network timeout");
      const reference = decodeURIComponent(url.pathname.split("/").at(-1));
      return gateway.transactions.has(reference)
        ? json(gateway.transactions.get(reference))
        : new Response("{}", { status: 404 });
    }
    if (url.pathname === "/refund" && init.method === "POST") {
      gateway.refundCalls++;
      if (gateway.failRefund === "before")
        throw new Error("Timeout before provider acceptance");
      const duplicate = [...gateway.refunds.values()].find(
        (row) => row.reference === body.reference,
      );
      if (duplicate) return json(duplicate);
      const transaction = gateway.transactions.get(body.transaction);
      const row = {
        id: 20000 + gateway.refundCalls,
        reference: body.reference,
        amount: Number(body.amount),
        currency: "NGN",
        domain: "test",
        transaction: transaction.id,
        status: "processing",
      };
      gateway.refunds.set(String(row.id), row);
      if (gateway.failRefund === "after")
        throw new Error("Timeout after provider acceptance");
      return json(row);
    }
    if (url.pathname === "/refund")
      return json(
        [...gateway.refunds.values()].filter(
          (row) => row.reference === url.searchParams.get("reference"),
        ),
      );
    if (url.pathname.startsWith("/refund/"))
      return json(gateway.refunds.get(url.pathname.split("/").at(-1)));
    throw new Error("Unexpected provider route");
  };
  const config = parseConfig({
    NODE_ENV: "test",
    SUPABASE_URL: "https://project.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-only",
    SUPABASE_PUBLISHABLE_KEY: "test-only",
    PAYSTACK_ENABLED: "true",
    PAYSTACK_SECRET_KEY: "sk_test_fixture",
    JOBS_ENABLED: "false",
    ...environment,
  });
  const app = createApp(config, { database, admin, auth, fetch: fakeFetch });
  return {
    app,
    db,
    database,
    config,
    gateway,
    users,
    tokens,
    uploads,
    provider,
    auth,
    admin,
    addUser,
    token: (userId) => issue(users.get(userId)).session.access_token,
    header: (userId) =>
      `Bearer ${issue(users.get(userId)).session.access_token}`,
    async close() {
      await app.locals.close();
      await db.close();
    },
  };
}
export const checkoutInput = (changes = {}) => ({
  items: [{ book_id: ids.book, quantity: 1 }],
  fulfilment_option_id: ids.option,
  contact: {
    name: "Sample Buyer",
    email: "buyer@example.test",
    phone: "08000000000",
  },
  payment_method: "pay_on_collection",
  ...changes,
});
export const listingInput = (changes = {}) => ({
  title: "Another Sample Book",
  author: "Sample Author",
  edition: "First Edition",
  department_id: ids.department,
  academic_level: 200,
  format: "paperback",
  condition: "new",
  price: 5000,
  stock_qty: 5,
  course_ids: [ids.course],
  ...changes,
});
