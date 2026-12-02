// Open the app in a fresh dedicated Playwright CLI session, then run this file.
// Playwright CLI wraps this function expression; a trailing semicolon breaks it.
// prettier-ignore
async (page) => {
  const base = page.url().startsWith("http") ? page.url().split("/").slice(0, 3).join("/") : "http://localhost:3001";
  const errors = [];
  const checks = [];
  page.on("pageerror", error => errors.push(error.message));
  const check = (ok, message) => {
    if (!ok) throw new Error(message);
    checks.push(message);
  };
  await page.goto(base + "/login.html");
  await page.evaluate(async () => (await import("/js/auth.js")).clearSession());
  await page.goto(base + "/products.html");
  await page.locator("body[data-live-ready=true]").waitFor();
  const cards = page.locator('#results [data-panel="results"] .book h3 a');
  check(await cards.count() > 0, "Live published catalogue loads");
  const detail = await cards.first().getAttribute("href");
  check(/id=[0-9a-f-]{36}/.test(detail), "Catalogue links use database UUIDs");
  await page.getByRole("searchbox", { name: "Search materials" }).fill("zzzz-no-matching-test-book");
  check(await page.locator('[data-panel="empty"]').isVisible(), "Empty search state");
  await page.goto(base + "/browse.html?search=zzzz-no-matching-test-book");
  await page.waitForURL("**/products.html?*");
  await page.locator("body[data-live-ready=true]").waitFor();
  check(page.url().includes("search=zzzz-no-matching-test-book"), "Browse alias preserves search");
  await page.goto(base + "/" + detail.replace(/^\//, ""));
  await page.locator("body[data-live-ready=true]").waitFor();
  check((await page.locator("h1").textContent()).trim().length > 0, "Database book detail loads");
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/products.html");
    await page.locator("body[data-live-ready=true]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Catalogue fits " + width + "px");
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["account.html", "cart.html", "checkout.html", "seller/listings.html", "seller/orders.html", "admin/dashboard.html", "hub-custodian.html", "course_rep_notification.html"]) {
    await page.goto(base + "/" + path);
    await page.waitForURL("**/login.html?next=*");
    check(true, "Signed-out guard: " + path);
  }
  await page.goto(base + "/cart-preview.html");
  await page.waitForURL("**/login.html?next=*");
  check(true, "Legacy cart alias reaches protected live cart");
  check(errors.length === 0, "No browser exceptions: " + errors.join("; "));
  return { checks: checks.length, results: checks };
}
