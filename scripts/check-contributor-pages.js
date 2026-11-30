// Run through playwright-cli run-code with a dedicated local browser session.
// Playwright CLI wraps this function expression; a trailing semicolon breaks it.
// prettier-ignore
async (page) => {
  const errors = [];
  const broken = [];
  const checks = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().endsWith("favicon.ico")) {
      broken.push({ url: response.url(), status: response.status() });
    }
  });
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
    checks.push(message);
  };
  const go = async (path) => {
    await page.goto(`http://localhost:5500/${path}`);
    await page.locator("[data-design-notice]").waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  await go("products.html");
  await page.locator('#results [data-panel="results"] .book').first().waitFor();
  assert(
    (await page.locator('#results [data-panel="results"] .book').count()) === 6,
    "Catalogue page size",
  );
  assert(
    (await page.locator(".showing").textContent()).includes("11"),
    "Shared catalogue count",
  );
  await page.getByRole("button", { name: "Next", exact: true }).click();
  assert(
    (await page.locator('#results [data-panel="results"] .book').count()) === 5,
    "Second catalogue page",
  );
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Search materials" })
    .fill("zzzz-no-book");
  assert(
    await page.locator('[data-panel="empty"]').isVisible(),
    "Empty search state",
  );
  await page
    .getByRole("button", { name: "Clear all filters", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Faculty of Law 1", exact: true })
    .check();
  assert(
    (await page.locator('#results [data-panel="results"] .book').count()) === 1,
    "Department filtering",
  );
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.locator(".levels button").filter({ hasText: "200 Level" }).click();
  await page.locator(".levels button").filter({ hasText: "300 Level" }).click();
  const beforeReload = await page.locator(".showing").textContent();
  await page.reload();
  await page.locator('#results [data-panel="results"] .book').first().waitFor();
  assert(
    (await page.locator(".showing").textContent()) === beforeReload,
    "Multiple levels survive reload",
  );
  await go("browse.html?search=ENG201");
  assert(
    page.url().includes("/products.html?"),
    "Browse alias preserves canonical route",
  );
  assert(
    (await page.locator('#results [data-panel="results"] .book').count()) === 2,
    "Alias course search preserved",
  );

  await page.evaluate(() => localStorage.setItem("rsu.preview.cart.v1", "[]"));
  await page.locator("#results [data-panel=results] .btn-req").first().click();
  await page.goto("http://localhost:5500/cart.html");
  await page.locator("[data-cart-items]").waitFor();
  assert(
    (await page.locator("main").textContent()).includes("Thermodynamics"),
    "Catalogue add appears in shared cart",
  );
  await go("product.html?id=electric-circuits");
  assert(
    (await page.locator("h1").textContent()).includes(
      "Fundamentals of Electric Circuits",
    ),
    "Detail respects selected book ID",
  );
  await page.locator("#plus").click();
  assert(
    (await page.locator("#qty").textContent()) === "2",
    "Single quantity handler",
  );
  await page.locator(".add-cart").click();
  const cart = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("rsu.preview.cart.v1")),
  );
  assert(
    cart.some((item) => item.id === "electric-circuits" && item.quantity === 2),
    "Detail uses shared cart and selected quantity",
  );
  await page.getByRole("tab").first().focus();
  await page.keyboard.press("ArrowRight");
  assert(
    await page.locator("#book-panel-1").isVisible(),
    "Keyboard detail tabs",
  );
  assert(
    !(await page.locator("#book-panel-0").isVisible()),
    "Inactive panel hidden",
  );
  await go("product.html?id=does-not-exist");
  assert(
    (await page.locator("h1").textContent()) === "Book Not Found",
    "Invalid book recovery",
  );

  for (const path of [
    "products.html",
    "product.html",
    "page13.html",
    "page14.html",
    "Home.html",
  ]) {
    for (const width of [1440, 768, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await go(path);
      const metrics = await page.evaluate(() => ({
        width: innerWidth,
        scroll: document.documentElement.scrollWidth,
        brokenImages: [...document.images]
          .filter((image) => image.complete && !image.naturalWidth)
          .map((image) => image.getAttribute("src")),
        overflow: [...document.querySelectorAll("body *")]
          .filter((node) => {
            const rect = node.getBoundingClientRect();
            return rect.width > 0 && rect.right > innerWidth + 2;
          })
          .slice(0, 6)
          .map((node) => node.tagName + "." + node.className),
      }));
      assert(metrics.scroll <= width + 2, `${path} fits ${width}px`);
      assert(
        metrics.brokenImages.length === 0,
        `${path} images load at ${width}px`,
      );
    }
  }
  await go("page13.html");
  await page.locator("#confirmBtn").click();
  assert(
    (await page.locator("#toast").textContent()).includes(
      "no funds were released",
    ),
    "Tracker cannot claim a real payout",
  );
  await go("page14.html");
  await page.locator("#notifyBtn").click();
  assert(
    (await page.locator("#toast").textContent()).includes(
      "no pickup desk was notified",
    ),
    "Tracker cannot claim a real notification",
  );
  assert(
    errors.length === 0,
    `No browser exceptions: ${JSON.stringify(errors)}`,
  );
  assert(
    broken.length === 0,
    `No broken local requests: ${JSON.stringify(broken)}`,
  );
  return {
    checks: checks.length,
    responsive_visits: 15,
    errors,
    broken,
    result: "passed",
  };
}
