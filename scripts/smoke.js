// Milestone 1 local HTTP smoke check. Start the API and static server first.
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
  const response = await fetch(`http://localhost:5500/${page}.html`);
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
  const response = await fetch(`http://localhost:5500${pathname}`);
  if (response.status !== 404) throw new Error(`Expected 404 for ${pathname}`);
}
const health = await fetch("http://localhost:3000/api/health");
if (
  health.status !== 200 ||
  (await health.json()).data.service !== "rsu-academic-marketplace"
)
  throw new Error("API health failed.");
const rejected = await fetch("http://localhost:3000/api/health", {
  headers: { Origin: "https://unapproved.example" },
});
if (rejected.status !== 403) throw new Error("CORS boundary failed.");
console.log(
  "19 pages served; nested 404/private path checks, live API health and CORS rejection passed.",
);
