import { api } from "./api.js";
import { readAll } from "./live-data.js";
import { initUI, money, signOutButton } from "./ui.js";
import {
  signedIn,
  e,
  href,
  handle,
  field,
  selectField,
  pager,
  errorState,
  toast,
} from "./live-ui.js";
import { renderOrder } from "./order-view.js";
export async function initAdminShell() {
  initUI();
  const main = document.querySelector("[data-admin-page]");
  try {
    if (!(await signedIn(["admin"]))) return;
    const page = main.dataset.adminPage;
    document.querySelector("[data-admin-sidebar]").innerHTML =
      '<a class="admin-brand" href="' +
      href("index.html") +
      '">RSU Administration</a><nav>' +
      [
        ["dashboard", "Dashboard"],
        ["products", "Books & moderation"],
        ["categories", "Departments & courses"],
        ["orders", "Orders, issues & refunds"],
        ["users", "Users & seller requests"],
        ["reports", "Reports & audit"],
      ]
        .map(([path, label]) => '<a href="' + path + '.html">' + label + "</a>")
        .join("") +
      '<a href="../account.html">My account</a></nav>';
    const topbar = document.querySelector(".admin-topbar");
    topbar.querySelector("span").textContent = "Administrator";
    const actions = document.createElement("div");
    actions.className = "portal-actions";
    actions.append(topbar.querySelector("a"));
    actions.insertAdjacentHTML("beforeend", signOutButton);
    topbar.append(actions);
    main.innerHTML =
      "<h1>" +
      e(
        {
          dashboard: "Marketplace overview",
          products: "Book listings",
          categories: "Departments and courses",
          orders: "Orders and issues",
          users: "Users and seller applications",
          reports: "Reports and audit",
          coupons: "Promotions",
        }[page] || page,
      ) +
      "</h1><div data-content></div>";
    const host = main.querySelector("[data-content]");
    const table = (heads, rows) =>
      '<div class="table-wrap"><table class="data-table"><thead><tr>' +
      heads.map((h) => "<th>" + e(h) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows.join("") +
      "</tbody></table></div>";
    async function mutate(path, method, body) {
      await api(path, { method, body });
      toast("Saved.");
      await render();
    }
    async function render() {
      host.innerHTML = '<p role="status">Loading…</p>';
      if (page === "dashboard") {
        const [stats, jobs] = await Promise.all([
          api("/admin/dashboard"),
          api("/admin/jobs"),
        ]);
        host.innerHTML =
          '<div class="stats-grid">' +
          Object.entries(stats)
            .map(
              ([key, value]) =>
                '<article class="stat-card"><p>' +
                e(key.replaceAll("_", " ")) +
                "</p><strong>" +
                e(key === "gross_paid_total" ? money(value) : value) +
                "</strong></article>",
            )
            .join("") +
          '</div><section class="panel"><h2>Background jobs</h2>' +
          table(
            ["Queue", "State", "Count"],
            jobs.map(
              (j) =>
                "<tr><td>" +
                e(j.kind) +
                "</td><td>" +
                e(j.status) +
                "</td><td>" +
                j.count +
                "</td></tr>",
            ),
          ) +
          '<button class="btn btn--secondary" data-run>Run pending jobs</button></section>';
        host.querySelector("[data-run]").onclick = () =>
          mutate("/admin/jobs/run", "POST").catch((error) =>
            toast(error.message, "error"),
          );
      }
      if (page === "users") {
        const [users, applications] = await Promise.all([
          readAll("/admin/users"),
          readAll("/admin/seller-applications"),
        ]);
        host.innerHTML =
          "<h2>Accounts</h2>" +
          table(
            ["Name", "Role", "Status", "Action"],
            users.map(
              (u) =>
                "<tr><td>" +
                e(u.full_name) +
                "</td><td>" +
                e(u.role) +
                "</td><td>" +
                e(u.status) +
                '</td><td><button class="text-button" data-user="' +
                u.id +
                '" data-status="' +
                (u.status === "active" ? "suspended" : "active") +
                '">' +
                (u.status === "active" ? "Suspend" : "Reactivate") +
                "</button></td></tr>",
            ),
          ) +
          "<h2>Seller applications</h2>" +
          table(
            ["Seller", "Affiliation and evidence", "State", "Review"],
            applications.map(
              (a) =>
                "<tr><td>" +
                e(a.display_name) +
                "</td><td>" +
                e(a.affiliation) +
                "<small>" +
                e(a.evidence_note) +
                "</small></td><td>" +
                e(a.verification_status) +
                "</td><td>" +
                (a.verification_status === "pending"
                  ? '<button data-application="' +
                    a.id +
                    '" data-decision="approved">Approve</button><button data-application="' +
                    a.id +
                    '" data-decision="rejected">Reject</button>'
                  : "") +
                "</td></tr>",
            ),
          );
        host.querySelectorAll("[data-user]").forEach(
          (b) =>
            (b.onclick = () => {
              if (confirm("Change this account to " + b.dataset.status + "?"))
                mutate("/admin/users/" + b.dataset.user + "/status", "PATCH", {
                  status: b.dataset.status,
                }).catch((error) => toast(error.message, "error"));
            }),
        );
        host.querySelectorAll("[data-application]").forEach(
          (b) =>
            (b.onclick = () => {
              const note = prompt("Review note (required)");
              if (note?.trim())
                mutate(
                  "/admin/seller-applications/" +
                    b.dataset.application +
                    "/review",
                  "POST",
                  { decision: b.dataset.decision, note: note.trim() },
                ).catch((error) => toast(error.message, "error"));
            }),
        );
      }
      if (page === "products") {
        const [books, sellers, deps] = await Promise.all([
          readAll("/admin/books"),
          readAll("/sellers"),
          readAll("/departments"),
        ]);
        host.innerHTML =
          table(
            ["Book", "Price / stock", "Moderation", "Actions"],
            books.map(
              (b) =>
                "<tr><td>" +
                e(b.title) +
                "<small>" +
                e(b.author) +
                " · " +
                e(b.edition) +
                "</small></td><td>" +
                money(b.price) +
                " · " +
                b.stock_qty +
                "</td><td>" +
                e(b.moderation_status) +
                "</td><td>" +
                (b.moderation_status === "pending_review"
                  ? '<button data-review="' +
                    b.id +
                    '" data-decision="published">Publish</button><button data-review="' +
                    b.id +
                    '" data-decision="rejected">Reject</button>'
                  : "") +
                (b.moderation_status !== "archived"
                  ? '<button data-stock="' +
                    b.id +
                    '">Edit stock</button><button data-archive="' +
                    b.id +
                    '">Archive</button>'
                  : "") +
                "</td></tr>",
            ),
          ) +
          '<section class="panel"><h2>Create a seller draft</h2><form data-create>' +
          selectField(
            "Approved seller",
            "seller_id",
            sellers.map((s) => [s.id, s.display_name]),
          ) +
          field("Title", "title") +
          field("Author", "author") +
          field("Edition", "edition") +
          selectField(
            "Department",
            "department_id",
            deps.map((d) => [d.id, d.name]),
          ) +
          selectField(
            "Level",
            "academic_level",
            [100, 200, 300, 400, 500, 600, 700].map((n) => [n, n + " Level"]),
          ) +
          field("Price (NGN)", "price", "number", 0) +
          field("Stock quantity", "stock_qty", "number", 1) +
          '<button class="btn btn--primary">Create draft</button></form><p>The seller can upload its cover and submit it for review.</p></section>';
        host.querySelectorAll("[data-review]").forEach(
          (b) =>
            (b.onclick = () => {
              const note = prompt("Publication/rejection note");
              if (note?.trim())
                mutate("/admin/books/" + b.dataset.review + "/review", "POST", {
                  decision: b.dataset.decision,
                  note: note.trim(),
                }).catch((error) => toast(error.message, "error"));
            }),
        );
        host.querySelectorAll("[data-stock]").forEach(
          (b) =>
            (b.onclick = async () => {
              try {
                const current = await api("/admin/books/" + b.dataset.stock);
                const value = prompt(
                  "New stock quantity",
                  String(current.stock_qty),
                );
                if (value !== null)
                  await mutate("/admin/books/" + current.id, "PATCH", {
                    stock_qty: Number(value),
                    expected_revision: current.revision,
                  });
              } catch (error) {
                toast(error.message, "error");
              }
            }),
        );
        host.querySelectorAll("[data-archive]").forEach(
          (b) =>
            (b.onclick = () => {
              if (confirm("Archive this listing?"))
                mutate("/admin/books/" + b.dataset.archive, "DELETE").catch(
                  (error) => toast(error.message, "error"),
                );
            }),
        );
        const form = host.querySelector("[data-create]");
        form.elements.price.step = "0.01";
        handle(form, async (data) => {
          const body = Object.fromEntries(data);
          for (const key of ["price", "stock_qty", "academic_level"])
            body[key] = Number(body[key]);
          await mutate("/admin/books", "POST", {
            ...body,
            format: "paperback",
            condition: "good",
          });
        });
      }
      if (page === "categories") {
        const [deps, courses] = await Promise.all([
          readAll("/admin/departments"),
          readAll("/admin/courses"),
        ]);
        host.innerHTML =
          "<h2>Departments</h2>" +
          table(
            ["Name", "Slug", "Status", "Actions"],
            deps.map(
              (d) =>
                "<tr><td>" +
                e(d.name) +
                "</td><td>" +
                e(d.slug) +
                "</td><td>" +
                d.is_active +
                '</td><td><button data-taxonomy="departments" data-id="' +
                d.id +
                '" data-active="' +
                d.is_active +
                '">' +
                (d.is_active ? "Deactivate" : "Activate") +
                '</button><button data-rename="' +
                d.id +
                '">Rename</button></td></tr>',
            ),
          ) +
          "<form data-department>" +
          field("Department name", "name") +
          field("URL slug (lowercase words separated by hyphens)", "slug") +
          '<button class="btn btn--primary">Create department</button></form><h2>Courses</h2>' +
          table(
            ["Code", "Title", "Level", "Actions"],
            courses.map(
              (c) =>
                "<tr><td>" +
                e(c.code) +
                "</td><td>" +
                e(c.title) +
                "</td><td>" +
                c.academic_level +
                '</td><td><button data-taxonomy="courses" data-id="' +
                c.id +
                '" data-active="' +
                c.is_active +
                '">' +
                (c.is_active ? "Deactivate" : "Activate") +
                "</button></td></tr>",
            ),
          ) +
          "<form data-course>" +
          selectField(
            "Department",
            "department_id",
            deps.filter((d) => d.is_active).map((d) => [d.id, d.name]),
          ) +
          field("Code, e.g. ENG 204", "code") +
          field("Course title", "title") +
          selectField(
            "Academic level",
            "academic_level",
            [100, 200, 300, 400, 500, 600, 700].map((n) => [n, n + " Level"]),
          ) +
          '<button class="btn btn--primary">Create course</button></form>';
        host
          .querySelectorAll("[data-taxonomy]")
          .forEach(
            (b) =>
              (b.onclick = () =>
                mutate(
                  "/admin/" + b.dataset.taxonomy + "/" + b.dataset.id,
                  "PATCH",
                  { is_active: b.dataset.active !== "true" },
                ).catch((error) => toast(error.message, "error"))),
          );
        host.querySelectorAll("[data-rename]").forEach(
          (b) =>
            (b.onclick = () => {
              const name = prompt("New department name");
              if (name?.trim())
                mutate("/admin/departments/" + b.dataset.rename, "PATCH", {
                  name: name.trim(),
                }).catch((error) => toast(error.message, "error"));
            }),
        );
        handle(host.querySelector("[data-department]"), (data) =>
          mutate("/admin/departments", "POST", Object.fromEntries(data)),
        );
        handle(host.querySelector("[data-course]"), (data) =>
          mutate("/admin/courses", "POST", {
            ...Object.fromEntries(data),
            academic_level: Number(data.get("academic_level")),
          }),
        );
      }
      if (page === "orders") {
        const [orders, issues, refunds] = await Promise.all([
          readAll("/admin/orders"),
          readAll("/admin/issues"),
          api("/admin/refunds"),
        ]);
        host.innerHTML =
          "<h2>Orders</h2>" +
          table(
            ["Order", "Total", "Payment", "Collection", "Action"],
            orders.map(
              (o) =>
                "<tr><td>" +
                o.id.slice(0, 8) +
                "</td><td>" +
                money(o.total) +
                "</td><td>" +
                e(o.payment_status) +
                "</td><td>" +
                e(o.fulfilment_status) +
                '</td><td><button data-order="' +
                o.id +
                '">Open</button></td></tr>',
            ),
          ) +
          "<div data-order-detail></div><h2>Issues</h2>" +
          table(
            ["Reason", "Description", "Status", "Action"],
            issues.map(
              (issue) =>
                "<tr><td>" +
                e(issue.reason) +
                "</td><td>" +
                e(issue.description) +
                "</td><td>" +
                e(issue.status) +
                "</td><td>" +
                (issue.status === "open"
                  ? '<button data-issue="' + issue.id + '">Resolve</button>'
                  : "") +
                "</td></tr>",
            ),
          ) +
          "<h2>Test refunds</h2>" +
          table(
            ["Reference", "Amount", "State", "Action"],
            refunds.map(
              (r) =>
                "<tr><td>" +
                e(r.reference) +
                "</td><td>" +
                money(r.amount) +
                "</td><td>" +
                e(r.status) +
                '</td><td><button data-sync="' +
                r.id +
                '">Sync provider status</button></td></tr>',
            ),
          );
        host
          .querySelectorAll("[data-order]")
          .forEach(
            (b) =>
              (b.onclick = () =>
                renderOrder(
                  host.querySelector("[data-order-detail]"),
                  b.dataset.order,
                  "admin",
                ).catch((error) => toast(error.message, "error"))),
          );
        host.querySelectorAll("[data-issue]").forEach(
          (b) =>
            (b.onclick = () => {
              const resolution = prompt("Resolution details");
              if (resolution?.trim())
                mutate(
                  "/admin/issues/" + b.dataset.issue + "/resolve",
                  "POST",
                  { status: "resolved", resolution: resolution.trim() },
                ).catch((error) => toast(error.message, "error"));
            }),
        );
        host
          .querySelectorAll("[data-sync]")
          .forEach(
            (b) =>
              (b.onclick = () =>
                mutate(
                  "/admin/refunds/" + b.dataset.sync + "/sync",
                  "POST",
                ).catch((error) => toast(error.message, "error"))),
          );
      }
      if (page === "reports") {
        host.innerHTML =
          "<form data-report>" +
          field(
            "From (UTC)",
            "from",
            "date",
            new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
          ) +
          field(
            "To (UTC)",
            "to",
            "date",
            new Date().toISOString().slice(0, 10),
          ) +
          selectField("Period", "period", [
            ["day", "Day"],
            ["week", "Week"],
            ["month", "Month"],
          ]) +
          '<button class="btn btn--primary">Load report</button></form><div data-report-rows></div><h2>Reviews</h2><div data-reviews></div><h2>Recent audit history</h2><div data-audit></div>';
        async function report(data) {
          const rows = await api("/admin/reports?" + new URLSearchParams(data));
          host.querySelector("[data-report-rows]").innerHTML = table(
            ["UTC period", "Orders", "Confirmed gross", "Collected"],
            rows.map(
              (r) =>
                "<tr><td>" +
                e(r.period) +
                "</td><td>" +
                r.orders +
                "</td><td>" +
                money(r.confirmed_total) +
                "</td><td>" +
                r.collected +
                "</td></tr>",
            ),
          );
        }
        handle(host.querySelector("[data-report]"), report);
        await report(new FormData(host.querySelector("form")));
        const reviews = await api("/admin/reviews?limit=50");
        host.querySelector("[data-reviews]").innerHTML =
          reviews
            .map(
              (r) =>
                "<article><strong>" +
                r.rating +
                "/5</strong><p>" +
                e(r.comment) +
                '</p><button data-review-id="' +
                r.id +
                '" data-state="' +
                (r.moderation_status === "published" ? "hidden" : "published") +
                '">' +
                (r.moderation_status === "published" ? "Hide" : "Publish") +
                "</button></article>",
            )
            .join("") || "<p>No reviews.</p>";
        host.querySelectorAll("[data-review-id]").forEach(
          (b) =>
            (b.onclick = () => {
              const note = prompt("Moderation note");
              if (note?.trim())
                mutate("/admin/reviews/" + b.dataset.reviewId, "PATCH", {
                  status: b.dataset.state,
                  note: note.trim(),
                }).catch((error) => toast(error.message, "error"));
            }),
        );
        const audit = await api("/admin/audit-log?limit=50");
        host.querySelector("[data-audit]").innerHTML = table(
          ["Action", "Entity", "Time"],
          audit.map(
            (a) =>
              "<tr><td>" +
              e(a.action) +
              "</td><td>" +
              e(a.entity) +
              "</td><td>" +
              e(new Date(a.created_at).toLocaleString()) +
              "</td></tr>",
          ),
        );
      }
      if (page === "coupons")
        host.innerHTML =
          '<section class="panel"><h2>Promotions are not enabled</h2><p>The current marketplace uses fixed book prices. Coupon funding, commissions and escrow are outside this release.</p><a href="products.html">Manage book prices</a></section>';
    }
    await render();
  } catch (error) {
    errorState(main, error);
  }
}
