import {
  escapeHTML as e,
  money,
  toast,
  setFieldError,
  renderState,
  href,
} from "./ui.js";
import { initSellerShell } from "./seller-shell.js";
import { sellerIcon as icon } from "./seller-icons.js";
import {
  BOOKS,
  HUBS,
  loadOrders,
  stageOf,
  custodyFor,
  formatToken,
  nowTime,
} from "./seller-orders-data.js";
import {
  DEMO_TOKEN,
  MAX_TOKEN_ATTEMPTS,
  saveProgress,
  clearAllProgress,
} from "./seller-order-store.js";
import { downloadCSV } from "./seller-csv.js";

initSellerShell();

const PAGE_SIZE = 6;
const TABS = [
  ["all", "All Orders"],
  ["new", "New"],
  ["processing", "Processing"],
  ["ready", "Ready for Collection"],
  ["completed", "Completed"],
];
const SESSIONS = [
  ["harmattan", "Harmattan Semester (2024/2025)"],
  ["all", "All Semesters"],
  ["rain", "Rain Semester (2023/2024)"],
];
const STAGE_NAMES = {
  new: "New order",
  processing: "Processing",
  ready: "Ready for collection",
  completed: "Completed",
};

const $ = (selector, root = document) => root.querySelector(selector);
const els = {
  stats: $("[data-orders-stats]"),
  tabs: $("[data-orders-tabs]"),
  search: $("[data-filter-search]"),
  course: $("[data-filter-course]"),
  hub: $("[data-filter-hub]"),
  session: $("[data-filter-session]"),
  reset: $("[data-filter-reset]"),
  selectAll: $("[data-select-all]"),
  selectAllLabel: $("[data-select-all-label]"),
  selectedLabel: $("[data-selected-label]"),
  printPick: $("[data-print-picklist]"),
  table: $("[data-orders-table]"),
  pagination: $("[data-pagination]"),
  picklist: $("[data-picklist]"),
  verifyDialog: $('[data-dialog="verify"]'),
  verifyForm: $("[data-verify-form]"),
  declineDialog: $('[data-dialog="decline"]'),
  declineForm: $("[data-decline-form]"),
};

const state = {
  orders: loadOrders(),
  tab: "all",
  search: "",
  course: "all",
  hub: "all",
  session: "harmattan",
  page: 1,
  selected: new Set(),
};

const bookOf = (order) => BOOKS[order.book];
const detailURL = (order, hash = "") =>
  href(`seller/order-detail.html?id=${encodeURIComponent(order.id)}`) + hash;

function filtered() {
  const term = state.search.toLowerCase().trim();
  return state.orders.filter((order) => {
    const book = bookOf(order);
    const text = [
      order.id,
      book.course,
      book.title,
      order.buyer.name,
      order.buyer.matric,
    ]
      .join(" ")
      .toLowerCase();
    return (
      (state.tab === "all" || stageOf(order) === state.tab) &&
      (!term || text.includes(term)) &&
      (state.course === "all" || book.course === state.course) &&
      (state.hub === "all" || order.hub === state.hub) &&
      (state.session === "all" || order.session === state.session)
    );
  });
}

const persist = (order) =>
  saveProgress(order.id, {
    step: order.step,
    times: order.times,
    locker: order.locker ?? undefined,
    attendant: order.attendant ?? undefined,
    token: order.token,
  });

/* ---------- Rendering ---------- */
function renderStats() {
  const count = (stage) =>
    state.orders.filter((o) => stageOf(o) === stage).length;
  const disbursed = state.orders
    .filter((o) => stageOf(o) === "completed")
    .reduce((sum, o) => sum + o.amount, 0);
  const cards = [
    {
      title: "New Orders to Accept",
      pill: ["Action Required", "orders-pill--alert"],
      value: count("new"),
      note: "Awaiting lecturer approval",
    },
    {
      title: "In Processing / Packaging",
      icon: "box",
      value: count("processing"),
      note: "Needs delivery to campus hub",
    },
    {
      title: "Ready for Collection",
      icon: "store",
      value: count("ready"),
      note: "At Central Library & Faculty Quads",
    },
    {
      title: "Completed This Term",
      pill: ["Harmattan", "orders-pill--teal"],
      value: count("completed"),
      note: `${money(disbursed)} total escrow disbursed`,
      teal: true,
    },
  ];
  els.stats.innerHTML = cards
    .map(
      (c) => `<article class="seller-stat">
      <header><span>${e(c.title)}</span>${c.pill ? `<span class="orders-pill ${c.pill[1]}">${e(c.pill[0])}</span>` : icon(c.icon)}</header>
      <p class="seller-stat__value"><strong>${c.value}</strong></p>
      <p class="seller-stat__note ${c.teal ? "orders-teal" : ""}">${e(c.note)}</p>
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
    const total =
      key === "all"
        ? state.orders.length
        : state.orders.filter((o) => stageOf(o) === key).length;
    button.setAttribute("aria-selected", String(selected));
    button.tabIndex = selected ? 0 : -1;
    const badge = button.querySelector("[data-count]");
    badge.textContent = total;
    badge.classList.toggle("orders-count--alert", key === "new" && total > 0);
  });
}

function populateFilters() {
  const courses = [
    ...new Set(Object.values(BOOKS).map((b) => b.course)),
  ].sort();
  els.course.innerHTML =
    '<option value="all">All Courses</option>' +
    courses.map((c) => `<option value="${e(c)}">${e(c)}</option>`).join("");
  els.hub.innerHTML =
    '<option value="all">All Hubs</option>' +
    HUBS.map((h) => `<option value="${e(h)}">${e(h)}</option>`).join("");
  els.session.innerHTML = SESSIONS.map(
    ([value, label]) => `<option value="${value}">${e(label)}</option>`,
  ).join("");
}

const deptShort = (dept) => dept.replace("Engineering", "Eng.");
const chipClass = (text) =>
  /new|clean/i.test(text) ? "seller-chip" : "seller-chip orders-chip--neutral";
const dropLabel = (hub) =>
  hub.includes("Quad")
    ? "Drop at Quad Desk"
    : hub.includes("SUB")
      ? "Drop at SUB Desk"
      : "Drop at Library Desk";

function hubCell(order) {
  const done = order.step === 4;
  let lines;
  if (done)
    lines = ["Handover Authenticated", `Token Verified: ${order.token}`];
  else if (order.step === 0)
    lines =
      order.payment === "pending"
        ? ["Awaiting Drop-off", "Route Designated"]
        : ["Unassigned locker", "Hub Intake Pending"];
  else if (order.step === 1)
    lines = [`Assigned to ${order.locker}`, `Attendant: ${order.attendant}`];
  else lines = [order.locker, `Attendant: ${order.attendant}`];
  return `<div class="orders-hub"><strong>${icon(done ? "check" : "pin")}${e(order.hub)}</strong>${lines.map((l) => `<small>${e(l)}</small>`).join("")}</div>`;
}

function escrowCell(order) {
  const amount = `<strong class="seller-price">${money(order.amount)}</strong>`;
  if (order.payment === "pending")
    return `${amount}<small>Pending Settlement</small>`;
  if (order.step === 4)
    return `${amount}<small class="orders-teal orders-iconline">${icon("check")}Disbursed to Wallet</small>`;
  return `${amount}<small class="orders-iconline">${icon("lock")}Campus Escrow Vault</small>`;
}

function stateCell(order) {
  const pending = order.payment === "pending";
  const pay = pending
    ? `<span class="orders-badge orders-badge--neutral">${icon("swap")}Transfer Verification</span>`
    : `<span class="orders-badge orders-badge--teal">${icon("check")}Payment Confirmed</span>`;
  const stages = [
    ["New Order", "alert", "bell"],
    ["Processing (Packaging)", "neutral", "clock"],
    ["Deposited at Hub", "blue", "box"],
    ["Ready for Collection", "blue", "pin"],
    ["Completed & Disbursed", "teal", "check"],
  ];
  const [label, tone, glyph] =
    pending && order.step === 0
      ? ["Order Placed", "neutral", "receipt"]
      : stages[order.step];
  return `<div class="orders-states">${pay}<span class="orders-badge orders-badge--${tone}">${icon(glyph)}${label}</span></div>`;
}

function actionsCell(order) {
  const details = `<a class="orders-link" href="${detailURL(order)}">Order Details ›</a>`;
  let main;
  if (order.step === 0 && order.payment === "pending")
    main = '<em class="orders-wait">Awaiting Bank Confirmation</em>';
  else if (order.step === 0)
    main = `<div class="orders-actionrow"><button type="button" class="btn btn--primary btn--small orders-btn--teal" data-act="accept" data-id="${e(order.id)}">Accept Order</button><button type="button" class="orders-x" data-act="decline" data-id="${e(order.id)}" aria-label="Decline order ${e(order.id)}">${icon("close")}</button></div>`;
  else if (order.step === 1)
    main = `<button type="button" class="btn btn--secondary btn--small" data-act="deposit" data-id="${e(order.id)}">${dropLabel(order.hub)}</button>`;
  else if (order.step === 2)
    main = `<button type="button" class="btn btn--secondary btn--small" data-act="ready" data-id="${e(order.id)}">Mark Ready</button>`;
  else if (order.step === 3)
    main = `<a class="btn btn--primary btn--small" href="${detailURL(order, "#token")}">Enter Token</a>`;
  else main = '<span class="orders-settled">Settled to Wallet</span>';
  const second =
    order.step === 4
      ? `<a class="orders-link" href="${detailURL(order)}">View Receipt ${icon("receipt")}</a>`
      : details;
  return `<div class="orders-actions">${main}${second}</div>`;
}

function rowHTML(order) {
  const book = bookOf(order);
  const checked = state.selected.has(order.id);
  return `<tr class="${checked ? "is-selected" : ""}">
    <td data-label="Select"><input type="checkbox" class="seller-checkbox" data-row-check value="${e(order.id)}" aria-label="Select order ${e(order.id)}" ${checked ? "checked" : ""}></td>
    <td data-label="Order Ref & Date"><strong class="orders-ref">${e(order.id)}</strong><small>${e(order.dateLabel)}, ${e(order.time)} WAT</small><small>Harmattan Semester</small></td>
    <td data-label="Book & Course"><div class="orders-book"><img src="../${e(book.cover)}" alt="" width="52" height="70" loading="lazy"><div><strong>${e(book.title)}</strong><small>${e(book.course)} • ${e(book.edition)}</small><span class="orders-chips"><span class="seller-chip orders-chip--neutral">Qty: ${order.qty}</span><span class="${chipClass(book.chip ?? book.condition)}">${e(book.chip ?? book.condition)}</span></span></div></div></td>
    <td data-label="Student Buyer"><strong>${e(order.buyer.name)}</strong><code class="orders-matric">${e(order.buyer.matric)}</code><small>${order.buyer.level}L ${e(deptShort(order.buyer.dept))}</small><small class="orders-teal orders-iconline">${icon("mail")}Campus SMS Relay</small></td>
    <td data-label="Campus Fulfilment Hub">${hubCell(order)}</td>
    <td data-label="Escrow Value">${escrowCell(order)}</td>
    <td data-label="Payment & Hub State">${stateCell(order)}</td>
    <td data-label="Actions" class="orders-noprint">${actionsCell(order)}</td>
  </tr>`;
}

function renderTable(items) {
  if (!items.length) {
    renderState(els.table, {
      title: "No orders match these filters",
      message: "Try another tab, clear the search, or press Reset.",
    });
    return;
  }
  els.table.innerHTML = `<div class="table-wrap"><table class="data-table seller-table orders-table">
    <thead><tr>
      <th scope="col"><span class="sr-only">Select</span></th>
      <th scope="col">Order Ref &amp; Date</th>
      <th scope="col">Book &amp; Course</th>
      <th scope="col">Student Buyer</th>
      <th scope="col">Campus Fulfilment Hub</th>
      <th scope="col">Escrow Value</th>
      <th scope="col">Payment &amp; Hub State</th>
      <th scope="col">Actions</th>
    </tr></thead>
    <tbody>${items.map(rowHTML).join("")}</tbody></table></div>`;
}

function renderBulkBar(items) {
  const selectedOnPage = items.filter((o) => state.selected.has(o.id)).length;
  els.selectAll.checked = items.length > 0 && selectedOnPage === items.length;
  els.selectAll.indeterminate =
    selectedOnPage > 0 && selectedOnPage < items.length;
  els.selectAll.disabled = items.length === 0;
  els.selectAllLabel.textContent = `Select All Visible (${items.length})`;
  els.selectedLabel.textContent = `${state.selected.size} selected`;
  els.printPick.disabled = state.selected.size === 0;
}

function pageWindow(current, total) {
  const pages = [...new Set([1, total, current - 1, current, current + 1])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out = [];
  pages.forEach((p, i) => {
    if (i && p - pages[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

function renderPagination(total, pages, start, count) {
  const summary = total
    ? `Showing <b>${start + 1}–${start + count}</b> of <b>${total}</b> course orders`
    : "No course orders to show";
  const numbers = pageWindow(state.page, pages)
    .map((p) =>
      p === "…"
        ? '<span class="seller-page-gap" aria-hidden="true">…</span>'
        : `<button type="button" class="seller-page" data-page="${p}" ${p === state.page ? 'aria-current="page"' : ""} aria-label="Page ${p}">${p}</button>`,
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
  const list = filtered();
  const visible = new Set(list.map((o) => o.id));
  state.selected = new Set([...state.selected].filter((id) => visible.has(id)));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * PAGE_SIZE;
  const items = list.slice(start, start + PAGE_SIZE);
  renderStats();
  updateTabs();
  renderTable(items);
  renderBulkBar(items);
  renderPagination(list.length, pages, start, items.length);
}

/* ---------- Order actions (frontend simulation) ---------- */
function advance(id, action) {
  const order = state.orders.find((o) => o.id === id);
  if (!order) return;
  const now = nowTime();
  let message;
  if (action === "accept") {
    Object.assign(order, custodyFor(order.id, order.hub));
    order.step = 1;
    order.times.accept = now;
    message = `${order.id} accepted. Locker and attendant assigned.`;
  } else if (action === "deposit") {
    order.step = 2;
    order.times.deposit = now;
    message = `${order.id} marked as deposited at ${order.hub}.`;
  } else if (action === "ready") {
    order.step = 3;
    order.times.ready = now;
    message = `${order.id} is now Ready for Collection.`;
  } else return;
  persist(order);
  render();
  toast(`${message} (frontend simulation, nothing was saved or sent).`);
}

let declineId = null;
els.table.addEventListener("click", (event) => {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  const { act, id } = button.dataset;
  if (act === "decline") {
    const order = state.orders.find((o) => o.id === id);
    declineId = id;
    $("[data-decline-summary]").textContent =
      `${order.id} · ${bookOf(order).title}`;
    openDialog(els.declineDialog);
    return;
  }
  advance(id, act);
});

els.declineForm.addEventListener("submit", () => {
  if (!declineId) return;
  saveProgress(declineId, { declined: true });
  state.orders = state.orders.filter((o) => o.id !== declineId);
  state.selected.delete(declineId);
  toast(
    `${declineId} declined (frontend simulation). Use Reset demo to restore it.`,
  );
  declineId = null;
  render();
});

/* ---------- Quick token verification (frontend simulation) ---------- */
let verifyAttempts = MAX_TOKEN_ATTEMPTS;
const tokenInput = els.verifyForm.elements.token;

function openVerify() {
  const ready = state.orders.filter((o) => o.step === 3);
  els.verifyForm.elements.order.innerHTML = ready.length
    ? ready
        .map(
          (o) =>
            `<option value="${e(o.id)}">${e(o.id)} · ${e(bookOf(o).title)} · ${e(o.buyer.name)}</option>`,
        )
        .join("")
    : '<option value="">No orders are ready for collection</option>';
  $('[type="submit"]', els.verifyForm).disabled = ready.length === 0;
  tokenInput.value = "";
  setFieldError(tokenInput, "");
  openDialog(els.verifyDialog);
  tokenInput.focus();
}

tokenInput.addEventListener("input", () => {
  tokenInput.value = tokenInput.value.replace(/\D/g, "").slice(0, 6);
  setFieldError(tokenInput, "");
});

els.verifyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const order = state.orders.find(
    (o) => o.id === els.verifyForm.elements.order.value && o.step === 3,
  );
  if (!order)
    return setFieldError(
      tokenInput,
      "Choose an order that is ready for collection.",
    );
  if (verifyAttempts <= 0)
    return setFieldError(
      tokenInput,
      "Too many wrong attempts. Use Reset demo to try again (simulation).",
    );
  if (!/^\d{6}$/.test(tokenInput.value))
    return setFieldError(
      tokenInput,
      "Enter all 6 digits of the student's token.",
    );
  if (tokenInput.value !== DEMO_TOKEN) {
    verifyAttempts -= 1;
    setFieldError(
      tokenInput,
      verifyAttempts > 0
        ? `Token does not match. ${verifyAttempts} ${verifyAttempts === 1 ? "attempt" : "attempts"} left.`
        : "Too many wrong attempts. Entry locked (simulation).",
    );
    toast("Token verification failed.", "error");
    return;
  }
  order.step = 4;
  order.token = formatToken(DEMO_TOKEN);
  order.times.handover = nowTime();
  persist(order);
  els.verifyDialog.close();
  render();
  toast(
    `${order.id} handover verified. ${money(order.amount)} release simulated; no real funds moved.`,
  );
});

/* ---------- Exports and printing ---------- */
function ledgerRows() {
  const list = filtered();
  return state.selected.size
    ? list.filter((o) => state.selected.has(o.id))
    : list;
}

function exportLedger() {
  const rows = ledgerRows();
  if (!rows.length) return toast("There are no orders to export.", "error");
  downloadCSV(
    "rsu-order-ledger.csv",
    [
      ["Order Ref", (o) => o.id],
      ["Placed", (o) => `${o.dateLabel}, ${o.time} WAT`],
      ["Course Code", (o) => bookOf(o).course],
      ["Book Title", (o) => bookOf(o).title],
      ["Edition", (o) => bookOf(o).edition],
      ["Qty", (o) => o.qty],
      ["Student", (o) => o.buyer.name],
      ["Matric Number", (o) => o.buyer.matric],
      ["Hub", (o) => o.hub],
      ["Locker", (o) => o.locker || "Unassigned"],
      ["Escrow Value (NGN)", (o) => o.amount],
      ["Payment", (o) => (o.payment === "pending" ? "Pending" : "Confirmed")],
      ["Fulfilment Stage", (o) => STAGE_NAMES[stageOf(o)]],
      ["Token Verified", (o) => o.token || ""],
    ],
    rows,
  );
  toast(
    `Exported ${rows.length} ${rows.length === 1 ? "order" : "orders"} to CSV (${state.selected.size ? "selected orders" : "current view"}).`,
  );
}

function printOrders(rows, title) {
  if (!rows.length) return toast("There are no orders to print.", "error");
  els.picklist.innerHTML = `<h2>${e(title)}</h2><p>Generated ${new Date().toLocaleDateString("en-GB")} · ${rows.length} ${rows.length === 1 ? "order" : "orders"} · Fictional preview data</p>
    <table><thead><tr><th>Order Ref</th><th>Book</th><th>Course</th><th>Qty</th><th>Student</th><th>Hub</th><th>Locker</th><th>Stage</th></tr></thead>
    <tbody>${rows.map((o) => `<tr><td>${e(o.id)}</td><td>${e(bookOf(o).title)}</td><td>${e(bookOf(o).course)}</td><td>${o.qty}</td><td>${e(o.buyer.name)} (${e(o.buyer.matric)})</td><td>${e(o.hub)}</td><td>${e(o.locker || "Unassigned")}</td><td>${STAGE_NAMES[stageOf(o)]}</td></tr>`).join("")}</tbody></table>`;
  document.body.classList.add("is-printing-picklist");
  window.print();
}
window.addEventListener("afterprint", () =>
  document.body.classList.remove("is-printing-picklist"),
);

$("[data-export-ledger]").addEventListener("click", exportLedger);
$("[data-print-manifest]").addEventListener("click", () => {
  toast('In the print dialog, choose "Save as PDF" to download the manifest.');
  printOrders(filtered(), "Fulfilment Manifest");
});
els.printPick.addEventListener("click", () =>
  printOrders(
    state.orders.filter((o) => state.selected.has(o.id)),
    "Pick-List",
  ),
);

/* ---------- Dialogs ---------- */
const openDialog = (dialog) =>
  typeof dialog.showModal === "function"
    ? dialog.showModal()
    : dialog.setAttribute("open", "");
document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-dialog-close]");
  if (close) close.closest("dialog").close();
});
[els.verifyDialog, els.declineDialog].forEach((dialog) =>
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  }),
);
document
  .querySelectorAll("[data-open-verify]")
  .forEach((button) => button.addEventListener("click", openVerify));

/* ---------- Filters, tabs, selection, pagination ---------- */
const resetPage = () => {
  state.page = 1;
  render();
};
els.tabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tab]");
  if (!button) return;
  state.tab = button.dataset.tab;
  state.selected.clear();
  resetPage();
});
els.tabs.addEventListener("keydown", (event) => {
  if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
  const keys = TABS.map(([key]) => key);
  const step = event.key === "ArrowRight" ? 1 : -1;
  state.tab =
    keys[(keys.indexOf(state.tab) + step + keys.length) % keys.length];
  state.selected.clear();
  resetPage();
  els.tabs.querySelector(`[data-tab="${state.tab}"]`).focus();
});

const onFilter = (key) => (event) => {
  state[key] = event.target.value;
  resetPage();
};
els.search.addEventListener("input", onFilter("search"));
els.course.addEventListener("change", onFilter("course"));
els.hub.addEventListener("change", onFilter("hub"));
els.session.addEventListener("change", onFilter("session"));
els.reset.addEventListener("click", () => {
  Object.assign(state, {
    search: "",
    course: "all",
    hub: "all",
    session: "harmattan",
  });
  els.search.value = "";
  populateFilters();
  resetPage();
});

els.selectAll.addEventListener("change", () => {
  const start = (state.page - 1) * PAGE_SIZE;
  filtered()
    .slice(start, start + PAGE_SIZE)
    .forEach((o) =>
      els.selectAll.checked
        ? state.selected.add(o.id)
        : state.selected.delete(o.id),
    );
  render();
});
els.table.addEventListener("change", (event) => {
  const box = event.target.closest("[data-row-check]");
  if (!box) return;
  box.checked
    ? state.selected.add(box.value)
    : state.selected.delete(box.value);
  render();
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

$("[data-reset-demo]").addEventListener("click", () => {
  clearAllProgress();
  location.reload();
});

/* ---------- Init ---------- */
buildTabs();
populateFilters();
render();
