import { href, escapeHTML as e, icon, initUI, money } from "./ui.js";
import { books, departments } from "./catalog-data.js";
import { imageURL } from "./book-components.js";
export function initAdminShell() {
  initUI();
  const page = document.querySelector("[data-admin-page]")?.dataset.adminPage;
  const sections = [
    ["dashboard", "Dashboard", "grid"],
    ["products", "Book Listings", "book"],
    ["categories", "Departments & Courses", "building"],
    ["orders", "Student Orders", "receipt"],
    ["users", "Users & Seller Requests", "user"],
    ["coupons", "Promotions", "bag"],
    ["reports", "Reports", "chart"],
  ];
  document.querySelector("[data-admin-sidebar]").innerHTML =
    `<a class="admin-brand" href="${href("index.html")}"><span class="department-icon">${icon("book")}</span><span>RSU Portal<small>Academic Marketplace</small></span></a><span class="badge badge--teal">Administrator · Preview</span><nav aria-label="Administration">${sections.map(([key, label, name]) => `<a href="${href(`admin/${key}.html`)}" ${key === page ? 'aria-current="page"' : ""}>${icon(name)}${label}</a>`).join("")}</nav><div class="admin-sidebar-bottom">${icon("shield")}<strong>Public Design Preview</strong><p>No authenticated session, private data or administrative permissions are loaded.</p></div>`;
  const stats = document.querySelector("[data-admin-stats]");
  if (stats)
    stats.innerHTML = [
      ["Sample Book Listings", books.length, "Illustrative catalogue only"],
      [
        "Department Collections",
        departments.length,
        "Course taxonomy examples",
      ],
      ["Seller Review", "—", "Verification not connected"],
      ["Payment Activity", "—", "No live transactions"],
    ]
      .map(
        ([title, value, note]) =>
          `<article class="stat-card"><p>${title}</p><strong>${value}</strong><small>${note}</small></article>`,
      )
      .join("");
  const table = document.querySelector("[data-admin-table]");
  const wrapTable = (heads, rows, note) =>
    `<div class="table-wrap"><table class="data-table"><thead><tr>${heads.map((head) => `<th scope="col">${head}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table><div class="table-foot">${note}</div></div>`;
  if (page === "products") {
    let filter = "all";
    const search = document.querySelector("[data-admin-search]");
    function render() {
      const term = search.value.toLowerCase().trim();
      const result = books.filter(
        (book) =>
          [book.title, book.course, book.author, book.seller]
            .join(" ")
            .toLowerCase()
            .includes(term) &&
          (filter === "all" ||
            (filter === "New" && book.condition === "New") ||
            (filter === "used" && book.condition !== "New") ||
            (filter === "low" && book.stock <= 2)),
      );
      const rows = result
        .map(
          (book) =>
            `<tr><td><div class="table-book"><img src="${imageURL(book)}" alt="" width="42" height="58"><div><strong>${e(book.title)} (Sample)</strong><small>${e(book.author)} · ${e(book.edition)}</small><small>${e(book.course)} · ${book.level} Level</small></div></div></td><td>${e(book.format)}<small>${e(book.condition)}</small></td><td><strong>${money(book.price)}</strong></td><td><strong>${book.stock} sample copies</strong><small>${e(book.seller)}</small></td><td><span class="badge badge--neutral">Sample listing</span></td><td><a class="text-link" href="${href(`product.html?id=${book.id}`)}">Preview</a></td></tr>`,
        )
        .join("");
      table.innerHTML = wrapTable(
        [
          "Book & Course",
          "Format & Condition",
          "Price",
          "Availability",
          "Status",
          "Action",
        ],
        rows ||
          '<tr><td colspan="6">No sample listings match these filters.</td></tr>',
        `${result.length} sample book listings · No changes are made to the database`,
      );
    }
    search.addEventListener("input", render);
    document.querySelectorAll("[data-admin-filter]").forEach((button) =>
      button.addEventListener("click", () => {
        filter = button.dataset.adminFilter;
        document
          .querySelectorAll("[data-admin-filter]")
          .forEach((item) =>
            item.setAttribute("aria-pressed", String(item === button)),
          );
        render();
      }),
    );
    render();
  }
  if (page === "dashboard" || page === "orders") {
    const examples = books.slice(0, 4);
    table.innerHTML = wrapTable(
      [
        "Order Reference",
        "Book & Course",
        "Buyer",
        "Payment",
        "Fulfilment",
        "Action",
      ],
      examples
        .map(
          (book, index) =>
            `<tr><td><strong>RSU-DEMO-${String(index + 1).padStart(4, "0")}</strong><small>Fictional sample order</small></td><td><strong>${e(book.title)}</strong><small>${e(book.course)} · ${money(book.price)}</small></td><td>Sample Student ${index + 1}<small>No personal details loaded</small></td><td><span class="badge badge--warning">Not started</span></td><td><span class="badge badge--neutral">Not scheduled</span></td><td><a class="text-link" href="${href("order-detail.html")}">View layout</a></td></tr>`,
        )
        .join(""),
      "4 fictional records for layout review · No real orders",
    );
  }
  if (page === "users") {
    const rows = [
      ["Sample Student", "Student", "Not applicable"],
      ["Dr. T. Sample", "Lecturer / Seller request", "Pending review"],
      ["Dr. O. Sample", "Lecturer / Seller request", "Pending review"],
    ];
    table.innerHTML = wrapTable(
      ["Profile", "Requested Role", "Verification", "Access", "Action"],
      rows
        .map(
          ([name, role, status]) =>
            `<tr><td><strong>${name}</strong><small>Fictional profile · No email or staff ID</small></td><td>${role}</td><td><span class="badge ${status === "Pending review" ? "badge--warning" : "badge--neutral"}">${status}</span></td><td>Not granted</td><td><button class="text-button" data-preview-action="Identity review and role changes require authenticated backend endpoints and approved verification criteria.">Review · Preview</button></td></tr>`,
        )
        .join(""),
      "No verification decision or role assignment can be made in this public preview",
    );
  }
  const deptHost = document.querySelector("[data-admin-departments]");
  if (deptHost)
    deptHost.innerHTML = departments
      .map(
        (dept) =>
          `<article class="department-card"><div class="row"><span class="department-icon">${icon(dept.icon)}</span><span class="badge">Sample taxonomy</span></div><h3>${e(dept.name)}</h3><p>${e(dept.description)}</p><div class="course-chips">${dept.codes.map((code) => `<span>${e(code)}</span>`).join("")}</div><a class="text-link" href="${href(`products.html?department=${dept.id}`)}">Preview student collection →</a></article>`,
      )
      .join("");
  const report = document.querySelector("[data-admin-report]");
  if (report)
    report.innerHTML = departments
      .map((dept) => {
        const count = books.filter(
          (book) => book.department === dept.id,
        ).length;
        return `<div><div class="row between"><span class="field-hint">${e(dept.name)}</span><strong>${count}</strong></div><div class="report-bar"><span style="width:${(count / books.length) * 100}%"></span></div></div>`;
      })
      .join("");
}
