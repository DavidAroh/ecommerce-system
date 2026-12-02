import { catalogue } from "./live-data.js";
import { initMarketplace } from "./marketplace.js";
import { escapeHTML as e, money } from "./ui.js";

initMarketplace();
document.querySelector("main").inert = true;
const { books, departments } = await catalogue().catch((error) => {
  const box = document.createElement("p");
  box.setAttribute("role", "alert");
  box.textContent = error.message;
  document.querySelector("main").prepend(box);
  return { books: [], departments: [] };
});
const search = document.querySelector(".q-box input");
const clearSearch = document.querySelector(".q-clear");
const price = document.querySelector("#max-price");
const sort = document.querySelector(".sort select");
const results = document.querySelector("#results");
const grid = results.querySelector('[data-panel="results"]');
const pager = document.querySelector(".pager");
const fields = document.querySelectorAll(".filters fieldset.f-group");
const url = new URLSearchParams(location.search);
let page = Math.max(1, Math.floor(Number(url.get("page")) || 1));
const pageSize = 6;
const filterToggle = document.querySelector(".catalogue-filter-toggle");
filterToggle.addEventListener("click", () => {
  const open = filterToggle.getAttribute("aria-expanded") === "true";
  filterToggle.setAttribute("aria-expanded", String(!open));
});

fields[0].innerHTML =
  "<legend>Academic departments</legend>" +
  departments
    .map(
      (d) =>
        '<label class="check"><input type="checkbox" name="department" value="' +
        e(d.id) +
        '"><span>' +
        e(d.name) +
        "</span><em>" +
        books.filter((b) => b.department === d.id).length +
        "</em></label>",
    )
    .join("");
fields[2].innerHTML =
  "<legend>Format &amp; Condition</legend>" +
  ["Paperback", "Hardcover", "Spiral Bound"]
    .map(
      (format) =>
        '<label class="check"><input type="checkbox" name="format" value="' +
        format +
        '"><span>' +
        format +
        "</span></label>",
    )
    .join("") +
  '<div class="cond-chips">' +
  ["New", "Like New", "Very Good", "Good", "Fair"]
    .map(
      (condition) =>
        '<button type="button" aria-pressed="false">' + condition + "</button>",
    )
    .join("") +
  "</div>";
fields[3].innerHTML =
  "<legend>Collection</legend><p>Select a seller collection option during checkout.</p>";
const verified = document.querySelector(".verified-toggle");
verified.querySelector("input").checked = false;
verified.querySelector("input").disabled = true;
verified.querySelector("span").innerHTML =
  "<b>Seller approval</b>Approved marketplace listings";
sort.replaceChildren(
  ...[
    ["newest", "Catalogue order"],
    ["price_asc", "Price: Low to High"],
    ["price_desc", "Price: High to Low"],
    ["title", "Title A–Z"],
  ].map(([value, label]) => new Option(label, value)),
);
sort.value = url.get("sort") || "newest";
if (!sort.value) sort.value = "newest";
search.value = url.get("search") || "";
price.value = Math.min(
  Number(price.max),
  Math.max(Number(price.min), Number(url.get("maxPrice")) || Number(price.max)),
);
for (const input of document.querySelectorAll(
  '.filters input[type="checkbox"]',
)) {
  input.checked = url.getAll(input.name).includes(input.value);
}
for (const button of document.querySelectorAll(
  ".levels button, .cond-chips button",
)) {
  const selected = button.closest(".levels")
    ? (url.get("level") || "")
        .split(",")
        .includes(button.textContent.match(/\d+/)?.[0])
    : url.getAll("condition").includes(button.textContent);
  button.setAttribute("aria-pressed", String(selected));
}

function selected(name) {
  return [
    ...document.querySelectorAll('.filters input[name="' + name + '"]:checked'),
  ].map((node) => node.value);
}
function pressed(selector) {
  return [
    ...document.querySelectorAll(selector + ' button[aria-pressed="true"]'),
  ].map((node) => node.textContent);
}
function showState(state) {
  results.dataset.state = state;
  results
    .querySelectorAll("[data-panel]")
    .forEach((panel) => (panel.hidden = panel.dataset.panel !== state));
  pager.hidden = state !== "results";
}
function bookCard(book) {
  const target = "product.html?id=" + encodeURIComponent(book.id);
  return (
    '<article class="book"><a class="cover" href="' +
    target +
    '"><img src="' +
    e(book.image) +
    '" alt="Cover of ' +
    e(book.title) +
    '" loading="lazy" width="480" height="560">' +
    (book.course ? '<span class="code">' + e(book.course) + "</span>" : "") +
    '<span class="cond">' +
    e(book.condition) +
    '</span></a><p class="cat">' +
    e(departments.find((d) => d.id === book.department)?.name || "") +
    '</p><h3><a href="' +
    target +
    '">' +
    e(book.title) +
    '</a></h3><p class="by">By ' +
    e(book.author) +
    " · " +
    e(book.edition) +
    '</p><p class="tags"><span class="fmt">' +
    e(book.format) +
    "</span> · " +
    book.level +
    ' Level</p><div class="hub"><span>' +
    book.stock +
    ' copies available</span><b>Seller collection</b></div><div class="seller"><span class="nm">' +
    e(book.seller) +
    '</span><span class="role">Marketplace seller</span></div><div class="buy"><div><small>BOOK PRICE</small><strong>' +
    money(book.price) +
    '</strong></div><button type="button" class="btn-req" data-add-book="' +
    e(book.id) +
    '" ' +
    (book.stock ? "" : "disabled") +
    ">" +
    (book.stock ? "Add to cart" : "Out of stock") +
    "</button></div></article>"
  );
}
function render(sync = true) {
  const query = search.value.trim().toLowerCase();
  clearSearch.hidden = !search.value;
  const deps = selected("department");
  const formats = selected("format");
  const conditions = pressed(".cond-chips");
  const levels = pressed(".levels").map((label) =>
    Number(label.match(/\d+/)?.[0]),
  );
  const matches = books.filter((book) => {
    const text = [
      book.title,
      book.author,
      book.course,
      book.seller,
      book.edition,
    ]
      .join(" ")
      .toLowerCase();
    const codeMatch = book.course
      .replace(/\s/g, "")
      .toLowerCase()
      .includes(query.replace(/\s/g, ""));
    return (
      (!query || text.includes(query) || codeMatch) &&
      book.price <= Number(price.value) &&
      (!deps.length || deps.includes(book.department)) &&
      (!formats.length || formats.includes(book.format)) &&
      (!conditions.length || conditions.includes(book.condition)) &&
      (!levels.length || levels.includes(book.level))
    );
  });
  if (sort.value === "price_asc") matches.sort((a, b) => a.price - b.price);
  if (sort.value === "price_desc") matches.sort((a, b) => b.price - a.price);
  if (sort.value === "title")
    matches.sort((a, b) => a.title.localeCompare(b.title));
  const pages = Math.ceil(matches.length / pageSize);
  page = Math.max(1, Math.min(page, pages || 1));
  grid.innerHTML = matches
    .slice((page - 1) * pageSize, page * pageSize)
    .map(bookCard)
    .join("");
  const heading = document.querySelector(".showing");
  heading.textContent = matches.length + " learning materials";
  heading.setAttribute("role", "status");
  document.querySelector("#price-out").textContent = money(price.value);
  price.style.setProperty(
    "--p",
    ((Number(price.value) - Number(price.min)) /
      (Number(price.max) - Number(price.min))) *
      100 +
      "%",
  );
  const active = document.querySelector(".active-chips");
  active.replaceChildren();
  const labels = [
    query && "Search: " + search.value,
    ...deps.map((id) => departments.find((d) => d.id === id)?.name),
    ...formats,
    ...conditions,
    ...levels.map((level) => level + " Level"),
  ].filter(Boolean);
  for (const label of labels) {
    const li = document.createElement("li");
    li.textContent = label;
    active.append(li);
  }
  if (labels.length || price.value !== price.max || sort.value !== "newest") {
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "clear-all";
    clear.textContent = "Clear all";
    clear.addEventListener("click", () => {
      reset();
      search.focus();
    });
    const clearItem = document.createElement("li");
    clearItem.append(clear);
    active.append(clearItem);
  }
  pager.querySelector("p").textContent =
    "Showing " +
    (matches.length ? (page - 1) * pageSize + 1 : 0) +
    "–" +
    Math.min(page * pageSize, matches.length) +
    " of " +
    matches.length +
    " materials";
  const controls = pager.querySelector("ul");
  controls.replaceChildren();
  for (const [label, next, disabled] of [
    ["Previous", page - 1, page === 1],
    ...Array.from({ length: pages }, (_, i) => [String(i + 1), i + 1, false]),
    ["Next", page + 1, page >= pages],
  ]) {
    const li = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.disabled = disabled;
    if (String(next) === label && next === page)
      button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      page = next;
      render();
    });
    li.append(button);
    controls.append(li);
  }
  if (sync) {
    const params = new URLSearchParams();
    if (url.has("seller_id")) params.set("seller_id", url.get("seller_id"));
    if (query) params.set("search", search.value.trim());
    for (const value of deps) params.append("department", value);
    for (const value of formats) params.append("format", value);
    for (const value of conditions) params.append("condition", value);
    if (levels.length) params.set("level", levels.join(","));
    params.set("sort", sort.value);
    params.set("maxPrice", price.value);
    params.set("page", String(page));
    history.replaceState(null, "", location.pathname + "?" + params);
  }
  showState(matches.length ? "results" : "empty");
}
function reset() {
  search.value = "";
  price.value = price.max;
  sort.value = "newest";
  page = 1;
  document
    .querySelectorAll('.filters input[type="checkbox"]')
    .forEach((input) => (input.checked = false));
  document
    .querySelectorAll(".levels button,.cond-chips button")
    .forEach((button) => button.setAttribute("aria-pressed", "false"));
  render();
}
search.addEventListener("input", () => {
  page = 1;
  render();
});
clearSearch.addEventListener("click", () => {
  search.value = "";
  page = 1;
  render();
  search.focus();
});
sort.addEventListener("change", () => {
  page = 1;
  render();
});
price.addEventListener("input", () => {
  page = 1;
  render();
});
document.querySelectorAll('.filters input[type="checkbox"]').forEach((input) =>
  input.addEventListener("change", () => {
    page = 1;
    render();
  }),
);
document
  .querySelectorAll(".levels button,.cond-chips button")
  .forEach((button) =>
    button.addEventListener("click", () => {
      button.setAttribute(
        "aria-pressed",
        String(button.getAttribute("aria-pressed") !== "true"),
      );
      page = 1;
      render();
    }),
  );
document.querySelector(".reset").addEventListener("click", reset);
document
  .querySelector('[data-panel="empty"] button')
  .addEventListener("click", reset);
render(false);

document.querySelector("main").inert = false;
document.body.dataset.liveReady = "true";
