import { initMarketplace } from "./marketplace.js";
import { departments, filterBooks } from "./catalog-data.js";
import { bookCard } from "./book-components.js";
import { escapeHTML as e, icon } from "./ui.js";
initMarketplace();
const form = document.querySelector("[data-catalog-form]");
const grid = document.querySelector("[data-catalog-grid]");
const heading = document.querySelector("[data-results-heading]");
const pagination = document.querySelector("[data-pagination]");
const pageSize = 6;
let page = 1;
const department = form.elements.department;
department.innerHTML =
  '<option value="">All departments</option>' +
  departments
    .map((item) => `<option value="${item.id}">${e(item.name)}</option>`)
    .join("");
function loadURL() {
  const params = new URLSearchParams(location.search);
  for (const name of ["search", "department", "level", "format", "sort"])
    form.elements[name].value =
      params.get(name) || (name === "sort" ? "relevance" : "");
  form.elements.maxPrice.value = Math.max(
    1000,
    Math.min(25000, Number(params.get("maxPrice")) || 25000),
  );
  form
    .querySelectorAll("[name=condition]")
    .forEach(
      (input) =>
        (input.checked = params.getAll("condition").includes(input.value)),
    );
  page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
}
function values() {
  const data = new FormData(form);
  return {
    search: String(data.get("search") || ""),
    department: String(data.get("department") || ""),
    level: String(data.get("level") || ""),
    format: String(data.get("format") || ""),
    condition: data.getAll("condition"),
    maxPrice: Number(data.get("maxPrice")),
    sort: String(data.get("sort") || "relevance"),
  };
}
function render(sync = false) {
  const filters = values();
  const result = filterBooks(filters);
  const pages = Math.max(1, Math.ceil(result.length / pageSize));
  page = Math.min(page, pages);
  const current = result.slice((page - 1) * pageSize, page * pageSize);
  document.querySelector("[data-price-label]").textContent =
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(filters.maxPrice);
  heading.textContent = `${result.length} sample learning material${result.length === 1 ? "" : "s"}${filters.department ? ` in ${departments.find((d) => d.id === filters.department)?.name || "selected department"}` : ""}`;
  grid.innerHTML = current.length
    ? current.map(bookCard).join("")
    : `<div class="empty-state" style="grid-column:1/-1">${icon("book")}<h2>No academic materials found</h2><p>Try another course code or broaden the department, price, or condition filters. Some departments have no sample listings yet.</p><button class="btn btn--secondary" data-reset>Reset all filters</button></div>`;
  document.querySelector("[data-active-filters]").innerHTML = [
    filters.search && `Search: ${filters.search}`,
    filters.department &&
      departments.find((d) => d.id === filters.department)?.name,
    filters.level && `${filters.level} Level`,
    filters.format,
    ...filters.condition,
  ]
    .filter(Boolean)
    .map((label) => `<span class="filter-chip">${e(label)}</span>`)
    .join("");
  pagination.innerHTML = `<span>Showing ${result.length ? (page - 1) * pageSize + 1 : 0}–${Math.min(page * pageSize, result.length)} of ${result.length} sample materials</span><div class="page-buttons"><button type="button" data-page="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Previous page">←</button>${Array.from({ length: pages }, (_, i) => `<button type="button" data-page="${i + 1}" ${page === i + 1 ? 'aria-current="page"' : ""} aria-label="Page ${i + 1}">${i + 1}</button>`).join("")}<button type="button" data-page="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="Next page">→</button></div>`;
  if (sync) {
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form))
      if (
        value &&
        !(name === "maxPrice" && value === "25000") &&
        !(name === "sort" && value === "relevance")
      )
        params.append(name, value);
    if (page > 1) params.set("page", page);
    history.replaceState(
      null,
      "",
      `${location.pathname}${params.size ? "?" + params : ""}`,
    );
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  page = 1;
  render(true);
});
form.addEventListener("change", () => {
  page = 1;
  render(true);
});
form.elements.maxPrice.addEventListener("input", () => {
  page = 1;
  render(true);
});
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-reset]")) {
    form.reset();
    form.elements.maxPrice.value = 25000;
    page = 1;
    render(true);
  }
  const button = event.target.closest("[data-page]");
  if (button) {
    page = Number(button.dataset.page);
    render(true);
    heading.focus();
  }
});
const toggle = document.querySelector("[data-filter-toggle]");
toggle.addEventListener("click", () => {
  const panel = document.querySelector("[data-filters]");
  const open = panel.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(open));
});
window.addEventListener("popstate", () => {
  loadURL();
  render();
});
loadURL();
render();
