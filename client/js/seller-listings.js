import {
  escapeHTML as e,
  money,
  toast,
  setFieldError,
  renderState,
} from "./ui.js";
import { initSellerShell } from "./seller-shell.js";
import { sellerIcon as icon } from "./seller-icons.js";
import {
  books as seedBooks,
  stats,
  HUBS,
  FORMATS,
  CONDITIONS,
  STATUS_META,
  stockLevel,
} from "./seller-data.js";
import { downloadCSV } from "./seller-csv.js";

initSellerShell();

const PAGE_SIZE = 5;
const TABS = [
  ["active", "Active"],
  ["draft", "Drafts"],
  ["pending", "Pending Review"],
  ["archived", "Inactive / Archived"],
];

const $ = (selector, root = document) => root.querySelector(selector);
const els = {
  stats: $("[data-seller-stats]"),
  tabs: $("[data-seller-tabs]"),
  search: $("[data-filter-search]"),
  course: $("[data-filter-course]"),
  level: $("[data-filter-level]"),
  stock: $("[data-filter-stock]"),
  selectAll: $("[data-select-all]"),
  selectAllLabel: $("[data-select-all-label]"),
  selectedLabel: $("[data-selected-label]"),
  bulkOpen: $("[data-bulk-open]"),
  table: $("[data-book-table]"),
  pagination: $("[data-pagination]"),
  addDialog: $('[data-dialog="add"]'),
  bulkDialog: $('[data-dialog="bulk"]'),
  addForm: $("[data-add-form]"),
  bulkForm: $("[data-bulk-form]"),
};

const state = {
  books: seedBooks.map((book) => ({ ...book })),
  tab: "active",
  search: "",
  course: "all",
  level: "all",
  stock: "all",
  page: 1,
  selected: new Set(),
};

/* ---------- Data helpers ---------- */
function visibleBooks() {
  const term = state.search.toLowerCase().trim();
  const digits = term.replace(/[\s-]/g, "");
  return state.books.filter((book) => {
    if (book.status !== state.tab) return false;
    const haystack = [
      book.title,
      book.course,
      book.author,
      book.courseRef,
      book.isbn,
    ]
      .join(" ")
      .toLowerCase();
    const isbnMatch =
      digits.length >= 4 &&
      (book.isbn || "").replace(/-/g, "").includes(digits);
    return (
      (!term || haystack.includes(term) || isbnMatch) &&
      (state.course === "all" || book.course === state.course) &&
      (state.level === "all" || String(book.level) === state.level) &&
      (state.stock === "all" || stockLevel(book.copies) === state.stock)
    );
  });
}

/* ---------- Rendering ---------- */
function renderStats() {
  const active = state.books.filter((b) => b.status === "active").length;
  const cards = [
    {
      title: "Prescribed Materials",
      icon: "book",
      value: String(state.books.length),
      suffix: "Across 4 Semesters",
      note: `${active} Active in Student Exchange`,
    },
    {
      title: "Hub Custody Balance",
      icon: "box",
      value: String(stats.hubBalance),
      suffix: "Verified Copies",
      note: stats.hubDetail,
    },
    {
      title: "Inventory Realization",
      icon: "wallet",
      value: money(stats.realization),
      suffix: "",
      note: stats.realizationNote,
    },
    {
      title: "Student Acquisition Rate",
      icon: "trending",
      value: stats.acquisitionRate,
      suffix: stats.acquisitionTrend,
      note: stats.acquisitionNote,
    },
  ];
  els.stats.innerHTML = cards
    .map(
      (c) => `<article class="seller-stat">
        <header><span>${e(c.title)}</span>${icon(c.icon)}</header>
        <p class="seller-stat__value"><strong>${e(c.value)}</strong>${c.suffix ? `<small>${e(c.suffix)}</small>` : ""}</p>
        <p class="seller-stat__note">${e(c.note)}</p>
      </article>`,
    )
    .join("");
}

function buildTabs() {
  els.tabs.innerHTML = TABS.map(
    ([key, label]) =>
      `<button type="button" role="tab" class="seller-tab" data-tab="${key}">${label}<span class="seller-count" data-count>0</span></button>`,
  ).join("");
}

function updateTabs() {
  els.tabs.querySelectorAll("[data-tab]").forEach((button) => {
    const key = button.dataset.tab;
    const selected = key === state.tab;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    button.querySelector("[data-count]").textContent = state.books.filter(
      (b) => b.status === key,
    ).length;
  });
}

function populateSelects() {
  const courses = [...new Set(state.books.map((b) => b.course))].sort();
  els.course.innerHTML =
    '<option value="all">All Prescribed Courses</option>' +
    courses.map((c) => `<option value="${e(c)}">${e(c)}</option>`).join("");
  els.course.value = courses.includes(state.course) ? state.course : "all";

  const hubOptions = HUBS.map(
    (h) => `<option value="${e(h)}">${e(h)}</option>`,
  ).join("");
  $("#add-hub").innerHTML = hubOptions;
  $("#bulk-hub").innerHTML =
    '<option value="">Choose a hub…</option>' + hubOptions;
  $("#add-format").innerHTML = FORMATS.map(
    (f) => `<option>${e(f)}</option>`,
  ).join("");
  $("#add-condition").innerHTML = CONDITIONS.map(
    (c) => `<option>${e(c)}</option>`,
  ).join("");
}

const stockCell = (book) => {
  const level = stockLevel(book.copies);
  const n = book.copies;
  const text =
    level === "out"
      ? "Out of stock"
      : level === "low"
        ? `Low stock (${n} ${n === 1 ? "copy" : "copies"})`
        : `${n} ${n === 1 ? "copy" : "copies"} ready`;
  const hub = book.hub ? `${icon("pin")}${e(book.hub)}` : "Not allocated";
  return `<div class="seller-stock seller-stock--${level}"><span class="seller-dot" aria-hidden="true"></span><div><strong>${text}</strong><small>${hub}</small></div></div>`;
};

const rowHTML = (book) => {
  const checked = state.selected.has(book.id);
  const status = STATUS_META[book.status];
  const reference = book.isbn
    ? `ISBN: ${book.isbn}`
    : book.courseRef
      ? `Course Ref: ${book.courseRef}`
      : "ISBN: not provided";
  return `<tr data-id="${e(book.id)}" class="${checked ? "is-selected" : ""}">
    <td data-label="Select"><input type="checkbox" class="seller-checkbox" data-row-check value="${e(book.id)}" aria-label="Select ${e(book.title)}" ${checked ? "checked" : ""}></td>
    <td data-label="Book & Course">
      <div class="seller-book">
        <img src="../${e(book.cover)}" alt="" width="56" height="76" loading="lazy">
        <div>
          <span class="seller-code">${e(book.course)}</span>
          <small>${e(book.department)}</small>
          <strong>${e(book.title)}</strong>
          <small>${e(book.author)} · ${e(book.edition)}</small>
          <span class="seller-meta"><code>${e(reference)}</code><span class="seller-tag">${e(book.tag)}</span></span>
        </div>
      </div>
    </td>
    <td data-label="Format & Condition"><span class="seller-format">${icon("book")}${e(book.format)}</span><span class="seller-chip">${e(book.condition)}</span></td>
    <td data-label="Price"><strong class="seller-price">${money(book.price)}</strong><small>${e(book.priceNote)}</small></td>
    <td data-label="Hub Custody & Availability">${stockCell(book)}</td>
    <td data-label="Status"><span class="seller-status ${status.className}">${status.label}</span></td>
    <td data-label="Action"><button type="button" class="text-button" data-preview-action="Editing a listing needs the seller API, which is not connected in this preview.">Edit</button></td>
  </tr>`;
};

function renderTable(items) {
  if (!items.length) {
    renderState(els.table, {
      title: "No books match these filters",
      message: "Try a different tab, clear the search, or reset the filters.",
    });
    return;
  }
  els.table.innerHTML = `<div class="table-wrap"><table class="data-table seller-table">
    <thead><tr>
      <th scope="col"><span class="sr-only">Select</span></th>
      <th scope="col">Book &amp; Course</th>
      <th scope="col">Format &amp; Condition</th>
      <th scope="col">Price</th>
      <th scope="col">Hub Custody &amp; Availability</th>
      <th scope="col">Status</th>
      <th scope="col"><span class="sr-only">Action</span></th>
    </tr></thead>
    <tbody>${items.map(rowHTML).join("")}</tbody></table></div>`;
}

function renderBulkBar(list) {
  const n = state.selected.size;
  const allSelected =
    list.length > 0 && list.every((b) => state.selected.has(b.id));
  els.selectAll.checked = allSelected;
  els.selectAll.indeterminate = n > 0 && !allSelected;
  els.selectAll.disabled = list.length === 0;
  els.selectAllLabel.textContent = `Select All (${list.length} ${list.length === 1 ? "Book" : "Books"})`;
  els.selectedLabel.textContent = n
    ? `${n} ${n === 1 ? "item" : "items"} selected`
    : "No items selected";
  els.bulkOpen.disabled = n === 0;
}

function renderPagination(total, pages, start, count) {
  const label = STATUS_META[state.tab].short;
  const summary = total
    ? `Showing <b>${start + 1}–${start + count}</b> of <b>${total}</b> ${label} course books &amp; prescribed reading titles`
    : `No ${label} titles to show`;
  const numbers = Array.from({ length: pages }, (_, i) => i + 1)
    .map(
      (p) =>
        `<button type="button" class="seller-page" data-page="${p}" ${p === state.page ? 'aria-current="page"' : ""} aria-label="Page ${p}">${p}</button>`,
    )
    .join("");
  els.pagination.innerHTML = `<p>${summary}</p>
    <nav class="seller-pager" aria-label="Pagination">
      <button type="button" class="seller-page seller-page--text" data-page="prev" ${state.page === 1 ? "disabled" : ""}>Previous</button>
      ${numbers}
      <button type="button" class="seller-page seller-page--text" data-page="next" ${state.page === pages ? "disabled" : ""}>Next</button>
    </nav>`;
}

function render() {
  const list = visibleBooks();
  const visibleIds = new Set(list.map((b) => b.id));
  state.selected = new Set(
    [...state.selected].filter((id) => visibleIds.has(id)),
  );
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * PAGE_SIZE;
  const items = list.slice(start, start + PAGE_SIZE);

  renderStats();
  updateTabs();
  renderTable(items);
  renderBulkBar(list);
  renderPagination(list.length, pages, start, items.length);
}

/* ---------- CSV export (client-side only) ---------- */

function exportInventory() {
  const list = visibleBooks();
  const rows = state.selected.size
    ? list.filter((b) => state.selected.has(b.id))
    : list;
  if (!rows.length) return toast("There are no books to export.", "error");
  downloadCSV(
    "rsu-inventory.csv",
    [
      ["Course Code", (b) => b.course],
      ["Title", (b) => b.title],
      ["Author", (b) => b.author],
      ["Edition", (b) => b.edition],
      ["ISBN / Course Ref", (b) => b.isbn || b.courseRef || ""],
      ["Department", (b) => b.department],
      ["Format", (b) => b.format],
      ["Condition", (b) => b.condition],
      ["Price (NGN)", (b) => b.price],
      ["Copies", (b) => b.copies],
      ["Hub", (b) => b.hub || "Not allocated"],
      ["Status", (b) => STATUS_META[b.status].label],
    ],
    rows,
  );
  toast(
    `Exported ${rows.length} ${rows.length === 1 ? "book" : "books"} to CSV (${state.selected.size ? "selected items" : "current view"}).`,
  );
}

function exportSyllabus() {
  const rows = state.books.filter((b) => b.status === "active");
  downloadCSV(
    "syllabus-manifest-2024-2025.csv",
    [
      ["Course Code", (b) => b.course],
      ["Title", (b) => b.title],
      ["Author", (b) => b.author],
      ["Edition", (b) => b.edition],
      ["ISBN / Course Ref", (b) => b.isbn || b.courseRef || ""],
      ["Category", (b) => b.tag],
    ],
    rows,
  );
  toast(
    `Syllabus manifest downloaded (${rows.length} active titles, sample data).`,
  );
}

/* ---------- Dialogs ---------- */
const openDialog = (dialog) =>
  typeof dialog.showModal === "function"
    ? dialog.showModal()
    : dialog.setAttribute("open", "");

document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-dialog-close]");
  if (close) close.closest("dialog").close();
});
[els.addDialog, els.bulkDialog].forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close(); // backdrop click
  });
});
els.addDialog.addEventListener("close", () => {
  if (location.hash === "#add-book")
    history.replaceState(null, "", location.pathname + location.search);
});

function openAddFromHash() {
  if (location.hash === "#add-book" && !els.addDialog.open)
    openDialog(els.addDialog);
}
window.addEventListener("hashchange", openAddFromHash);

/* ---------- Add New Book (frontend simulation) ---------- */
function validateAddForm(form) {
  let ok = true;
  const fail = (name, message) => {
    setFieldError(form.elements[name], message);
    if (message) ok = false;
  };
  const value = (name) => form.elements[name].value.trim();

  fail(
    "title",
    value("title").length < 3
      ? "Enter the book title (at least 3 characters)."
      : "",
  );
  const courseMatch = value("course").match(/^([A-Za-z]{3})\s?(\d{3})$/);
  fail("course", courseMatch ? "" : "Use a course code such as ENG 201.");
  fail("author", value("author") ? "" : "Enter the author or committee name.");
  fail("edition", value("edition") ? "" : "Enter the edition.");
  const isbnDigits = value("isbn").replace(/[\s-]/g, "");
  fail(
    "isbn",
    !value("isbn") || /^97[89]\d{10}$/.test(isbnDigits)
      ? ""
      : "ISBN-13 must be 13 digits starting 978 or 979.",
  );
  const price = Number(value("price"));
  fail(
    "price",
    Number.isInteger(price) && price >= 100 && price <= 1000000
      ? ""
      : "Enter a whole-number price from 100 to 1,000,000.",
  );
  const copies = Number(value("copies"));
  fail(
    "copies",
    value("copies") !== "" &&
      Number.isInteger(copies) &&
      copies >= 0 &&
      copies <= 500
      ? ""
      : "Enter whole copies from 0 to 500.",
  );

  if (!ok) form.querySelector('[aria-invalid="true"]')?.focus();
  return { ok, courseMatch, price, copies };
}

els.addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = els.addForm;
  const { ok, courseMatch, price, copies } = validateAddForm(form);
  if (!ok) return;

  const status = event.submitter?.value === "pending" ? "pending" : "draft";
  const prefix = courseMatch[1].toUpperCase();
  const courseCode = `${prefix} ${courseMatch[2]}`;
  const v = (name) => form.elements[name].value.trim();

  state.books.unshift({
    id: `bk-${Date.now()}`,
    course: courseCode,
    department:
      prefix === "MCE" ? "Mechanical Engineering" : "Faculty of Engineering",
    title: v("title"),
    author: v("author"),
    edition: v("edition"),
    isbn: v("isbn"),
    tag: "Prescribed Reading",
    level: Number(courseMatch[2][0]) * 100,
    format: v("format"),
    condition: v("condition"),
    price,
    priceNote: "Seller-set price",
    copies,
    hub: copies > 0 ? v("hub") : "",
    status,
    cover: "assets/books/catalog-01.jpg",
  });

  form.reset();
  els.addDialog.close();
  Object.assign(state, {
    tab: status,
    search: "",
    course: "all",
    level: "all",
    stock: "all",
    page: 1,
  });
  els.search.value = "";
  els.level.value = "all";
  els.stock.value = "all";
  populateSelects();
  render();
  toast(
    `"${v("title") || "Book"}" saved as ${STATUS_META[status].short} (frontend simulation, kept in memory only).`,
  );
});

/* ---------- Bulk hub allocation (frontend simulation) ---------- */
els.bulkOpen.addEventListener("click", () => {
  $("[data-bulk-summary]").textContent =
    `${state.selected.size} ${state.selected.size === 1 ? "listing" : "listings"} will be updated.`;
  openDialog(els.bulkDialog);
});

els.bulkForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const hubInput = els.bulkForm.elements.hub;
  const copiesInput = els.bulkForm.elements.copies;
  const raw = copiesInput.value.trim();
  let valid = true;

  setFieldError(hubInput, hubInput.value ? "" : "Choose a hub location.");
  if (!hubInput.value) valid = false;

  let copies = null;
  setFieldError(copiesInput, "");
  if (raw !== "") {
    copies = Number(raw);
    if (!Number.isInteger(copies) || copies < 0 || copies > 500) {
      setFieldError(
        copiesInput,
        "Enter a whole number from 0 to 500, or leave blank.",
      );
      valid = false;
    }
  }
  if (!valid) return;

  let updated = 0;
  state.books.forEach((book) => {
    if (!state.selected.has(book.id)) return;
    book.hub = hubInput.value;
    if (copies !== null) book.copies = copies;
    updated += 1;
  });
  els.bulkForm.reset();
  els.bulkDialog.close();
  state.selected.clear();
  render();
  toast(
    `Hub allocation updated for ${updated} ${updated === 1 ? "listing" : "listings"} (frontend simulation, nothing saved).`,
  );
});

/* ---------- Event wiring ---------- */
els.tabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tab]");
  if (!button) return;
  state.tab = button.dataset.tab;
  state.page = 1;
  state.selected.clear();
  render();
});

els.tabs.addEventListener("keydown", (event) => {
  if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
  const keys = TABS.map(([key]) => key);
  const step = event.key === "ArrowRight" ? 1 : -1;
  state.tab =
    keys[(keys.indexOf(state.tab) + step + keys.length) % keys.length];
  state.page = 1;
  state.selected.clear();
  render();
  els.tabs.querySelector(`[data-tab="${state.tab}"]`).focus();
});

const onFilter = (key) => (event) => {
  state[key] = event.target.value;
  state.page = 1;
  render();
};
els.search.addEventListener("input", onFilter("search"));
els.course.addEventListener("change", onFilter("course"));
els.level.addEventListener("change", onFilter("level"));
els.stock.addEventListener("change", onFilter("stock"));

els.selectAll.addEventListener("change", () => {
  const list = visibleBooks();
  list.forEach((book) =>
    els.selectAll.checked
      ? state.selected.add(book.id)
      : state.selected.delete(book.id),
  );
  render();
});

els.table.addEventListener("change", (event) => {
  const box = event.target.closest("[data-row-check]");
  if (!box) return;
  box.checked
    ? state.selected.add(box.value)
    : state.selected.delete(box.value);
  box.closest("tr").classList.toggle("is-selected", box.checked);
  renderBulkBar(visibleBooks());
});

els.pagination.addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;
  const value = button.dataset.page;
  state.page =
    value === "prev"
      ? state.page - 1
      : value === "next"
        ? state.page + 1
        : Number(value);
  render();
});

document
  .querySelectorAll("[data-add-book]")
  .forEach((b) => b.addEventListener("click", () => openDialog(els.addDialog)));
$("[data-export-csv]").addEventListener("click", exportInventory);
$("[data-export-syllabus]").addEventListener("click", exportSyllabus);

/* ---------- Init ---------- */
buildTabs();
populateSelects();
render();
openAddFromHash();
