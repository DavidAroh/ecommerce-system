// Start the API and static server before this read-only HTTP smoke check.
const clientBase = process.env.CLIENT_BASE_URL || "http://localhost:3001";
const apiBase = process.env.API_BASE_URL || `${clientBase}/api`;
const pages = [
  "index",
  "products",
  "product",
  "cart",
  "checkout",
  "order-confirmation",
  "login",
  "register",
  "forgot-password",
  "account",
  "order-detail",
  "404",
  "browse",
  "Home",
  "page13",
  "page14",
  "page13-v2",
  "page14-v2",
  "cart-preview",
  "checkout-preview",
  "group-order-preview",
  "group-orders",
  "order-confirmation-preview",
  "hub-custodian",
  "course_rep_notification",
  "seller/listings",
  "seller/orders",
  "seller/order-detail",
  ...[
    "dashboard",
    "products",
    "categories",
    "orders",
    "users",
    "coupons",
    "reports",
  ].map((page) => `admin/${page}`),
];
for (const page of pages) {
  const response = await fetch(`${clientBase}/${page}.html`);
  if (
    response.status !== 200 ||
    !response.headers.get("content-type")?.startsWith("text/html")
  )
    throw new Error(`Page failed: ${page}`);
}
for (const pathname of [
  "/missing/nested-page",
  "/server/.env",
  "/.env",
  "/docs/reference/",
]) {
  const response = await fetch(`${clientBase}${pathname}`);
  if (response.status !== 404) throw new Error(`Expected 404 for ${pathname}`);
}
const health = await fetch(`${apiBase}/health`);
if (
  health.status !== 200 ||
  (await health.json()).data.service !== "rsu-academic-marketplace"
)
  throw new Error("API health failed.");
const ready = await fetch(`${apiBase}/ready`);
if (ready.status !== 200 || !(await ready.json()).data.database_verified)
  throw new Error("Database readiness failed.");
const rejected = await fetch(`${apiBase}/health`, {
  headers: { Origin: "https://unapproved.example" },
});
if (rejected.status !== 403) throw new Error("CORS boundary failed.");
console.log(
  `${pages.length} pages served; nested 404/private path checks, live API health and CORS rejection passed.`,
);
