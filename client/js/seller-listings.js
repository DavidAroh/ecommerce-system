import { api } from "./api.js";
import { readAll } from "./live-data.js";
import { initSellerShell } from "./seller-shell.js";
import { money } from "./ui.js";
import { e, handle, field, selectField, errorState, toast } from "./live-ui.js";
import { downloadCSV } from "./seller-csv.js";
const main = document.querySelector("main");
try {
  const me = await initSellerShell();
  if (me) {
    const [departments, courses] = await Promise.all([
      readAll("/departments"),
      readAll("/courses"),
    ]);
    let books = [],
      tab = "all",
      selected = new Set();
    const table = document.querySelector("[data-book-table]");
    const notice = main.querySelector(".notice p");
    if (notice)
      notice.textContent =
        "Inventory is stored in the database. Published content changes require review. Stock edits use revision checks.";
    const search = document.querySelector("[data-filter-search]"),
      department = document.querySelector("[data-filter-course]"),
      level = document.querySelector("[data-filter-level]"),
      stock = document.querySelector("[data-filter-stock]");
    department.replaceChildren(
      new Option("All departments", "all"),
      ...departments.map((d) => new Option(d.name, d.id)),
    );
    level.replaceChildren(
      new Option("All levels", "all"),
      ...[100, 200, 300, 400, 500, 600, 700].map(
        (n) => new Option(n + " Level", String(n)),
      ),
    );
    stock.replaceChildren(
      new Option("All stock", "all"),
      new Option("Low stock (0–2)", "low"),
      new Option("In stock", "in"),
    );
    const tabs = document.querySelector("[data-seller-tabs]");
    tabs.innerHTML = [
      ["all", "All"],
      ["published", "Published"],
      ["draft", "Draft"],
      ["pending_review", "Pending review"],
      ["rejected", "Rejected"],
      ["paused", "Paused"],
      ["archived", "Archived"],
    ]
      .map(
        ([value, label]) =>
          '<button class="btn btn--secondary" data-tab="' +
          value +
          '" aria-pressed="' +
          (value === tab) +
          '">' +
          label +
          "</button>",
      )
      .join("");
    tabs.querySelectorAll("button").forEach(
      (button) =>
        (button.onclick = () => {
          tab = button.dataset.tab;
          tabs
            .querySelectorAll("button")
            .forEach((b) =>
              b.setAttribute("aria-pressed", String(b === button)),
            );
          render();
        }),
    );
    async function load() {
      books = await readAll("/seller/books");
      selected.clear();
      render();
    }
    function render() {
      const term = search.value.trim().toLowerCase();
      const rows = books.filter(
        (b) =>
          (tab === "all" || b.moderation_status === tab) &&
          (!term ||
            [b.title, b.author, b.isbn]
              .join(" ")
              .toLowerCase()
              .includes(term)) &&
          (department.value === "all" ||
            b.department_id === department.value) &&
          (level.value === "all" || String(b.academic_level) === level.value) &&
          (stock.value === "all" ||
            (stock.value === "low" ? b.stock_qty <= 2 : b.stock_qty > 0)),
      );
      table.innerHTML =
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Select</th><th>Book</th><th>Price / stock</th><th>State</th><th>Actions</th></tr></thead><tbody>' +
        rows
          .map(
            (b) =>
              '<tr><td><input type="checkbox" data-select="' +
              b.id +
              '" aria-label="Select ' +
              e(b.title) +
              '" ' +
              (selected.has(b.id) ? "checked" : "") +
              "></td><td><strong>" +
              e(b.title) +
              "</strong><small>" +
              e(b.author) +
              " · " +
              e(b.edition) +
              "</small></td><td>" +
              money(b.price) +
              "<small>" +
              b.stock_qty +
              " copies</small></td><td>" +
              e(b.moderation_status) +
              "<small>" +
              e(b.moderation_note || "") +
              "</small></td><td>" +
              (b.moderation_status !== "archived"
                ? '<button class="text-button" data-edit="' +
                  b.id +
                  '">Edit</button>'
                : "") +
              (["draft", "rejected", "paused"].includes(b.moderation_status)
                ? '<button class="text-button" data-state="pending_review" data-id="' +
                  b.id +
                  '">Submit for review</button>'
                : "") +
              (b.moderation_status === "published"
                ? '<a href="../product.html?id=' +
                  b.id +
                  '">Public page</a><button class="text-button" data-state="paused" data-id="' +
                  b.id +
                  '">Pause</button>'
                : "") +
              (b.moderation_status !== "archived"
                ? '<button class="text-button" data-state="archived" data-id="' +
                  b.id +
                  '">Archive</button>'
                : "") +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></div>" +
        (rows.length ? "" : "<p>No matching books.</p>");
      document.querySelector("[data-seller-stats]").innerHTML = [
        ["Total listings", books.length],
        [
          "Published",
          books.filter((b) => b.moderation_status === "published").length,
        ],
        ["Low stock", books.filter((b) => b.stock_qty <= 2).length],
      ]
        .map(
          ([label, value]) =>
            '<article class="stat-card"><p>' +
            label +
            "</p><strong>" +
            value +
            "</strong></article>",
        )
        .join("");
      document.querySelector("[data-pagination]").textContent =
        rows.length + " matching listings";
      table
        .querySelectorAll("[data-edit]")
        .forEach(
          (b) =>
            (b.onclick = () =>
              edit(b.dataset.edit).catch((error) =>
                toast(error.message, "error"),
              )),
        );
      table.querySelectorAll("[data-state]").forEach(
        (b) =>
          (b.onclick = async () => {
            b.disabled = true;
            try {
              await api("/seller/books/" + b.dataset.id + "/status", {
                method: "POST",
                body: { status: b.dataset.state },
              });
              await load();
            } catch (error) {
              toast(error.message, "error");
              b.disabled = false;
            }
          }),
      );
      table.querySelectorAll("[data-select]").forEach(
        (input) =>
          (input.onchange = () => {
            if (input.checked) selected.add(input.dataset.select);
            else selected.delete(input.dataset.select);
          }),
      );
    }
    const dialog = document.querySelector("[data-dialog=add]");
    async function edit(id) {
      let current = id ? await api("/seller/books/" + id) : null;
      dialog.innerHTML =
        '<form class="seller-dialog__body" data-live-book><h2>' +
        (id ? "Edit book" : "Create book draft") +
        "</h2>" +
        field("Title", "title", "text", current?.title || "") +
        field("Author", "author", "text", current?.author || "") +
        field("Edition", "edition", "text", current?.edition || "") +
        field("ISBN", "isbn", "text", current?.isbn || "", false) +
        field(
          "Description",
          "description",
          "text",
          current?.description || "",
          false,
        ) +
        selectField(
          "Department",
          "department_id",
          departments.map((d) => [d.id, d.name]),
          current?.department_id,
        ) +
        selectField(
          "Academic level",
          "academic_level",
          [100, 200, 300, 400, 500, 600, 700].map((n) => [n, n + " Level"]),
          current?.academic_level || 200,
        ) +
        selectField(
          "Format",
          "format",
          [
            ["paperback", "Paperback"],
            ["hardcover", "Hardcover"],
            ["spiral_bound", "Spiral Bound"],
          ],
          current?.format,
        ) +
        selectField(
          "Condition",
          "condition",
          [
            ["new", "New"],
            ["like_new", "Like new"],
            ["very_good", "Very good"],
            ["good", "Good"],
            ["fair", "Fair"],
          ],
          current?.condition,
        ) +
        field(
          "Condition notes",
          "condition_notes",
          "text",
          current?.condition_notes || "",
          false,
        ) +
        field("Price (NGN)", "price", "number", current?.price || 0) +
        field(
          "Available copies",
          "stock_qty",
          "number",
          current?.stock_qty || 0,
        ) +
        '<label class="field">Course references<select name="course_ids" multiple>' +
        courses
          .map(
            (c) =>
              '<option value="' +
              c.id +
              '" ' +
              (current?.course_ids?.includes(c.id) ? "selected" : "") +
              ">" +
              e(c.code) +
              " — " +
              e(c.title) +
              "</option>",
          )
          .join("") +
        '</select></label><label class="field">Cover image (JPEG/PNG/WebP, max 5 MB)<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label><button class="btn btn--primary">Save draft / changes</button><button type="button" class="btn btn--secondary" data-close>Cancel</button></form>';
      const form = dialog.querySelector("form");
      dialog.querySelector("h2").id = "live-book-dialog-title";
      dialog.setAttribute("aria-labelledby", "live-book-dialog-title");
      form.elements.price.step = "0.01";
      form.elements.price.min = 0;
      form.elements.stock_qty.min = 0;
      form.elements.stock_qty.max = 100000;
      dialog.querySelector("[data-close]").onclick = () => dialog.close();
      handle(form, async (data) => {
        const payload = Object.fromEntries(
          [...data].filter(([key]) => !["image", "course_ids"].includes(key)),
        );
        for (const key of ["price", "stock_qty", "academic_level"])
          payload[key] = Number(payload[key]);
        payload.isbn = payload.isbn || null;
        payload.course_ids = data.getAll("course_ids");
        let saved;
        if (current) {
          const changes = {};
          for (const [key, value] of Object.entries(payload)) {
            if (
              JSON.stringify(
                Array.isArray(value) ? [...value].sort() : value,
              ) !==
              JSON.stringify(
                Array.isArray(current[key])
                  ? [...current[key]].sort()
                  : typeof value === "number"
                    ? Number(current[key])
                    : current[key],
              )
            )
              changes[key] = value;
          }
          if (Object.keys(changes).length) {
            changes.expected_revision = current.revision;
            saved = await api("/seller/books/" + id, {
              method: "PATCH",
              body: changes,
            });
          } else saved = { id };
        } else
          saved = await api("/seller/books", { method: "POST", body: payload });
        id = id || saved.id;
        current = await api("/seller/books/" + id);
        const image = data.get("image");
        if (image?.size) {
          if (image.size > 5 * 1024 * 1024)
            throw new Error(
              "Image must be at most 5 MB. Book fields were saved.",
            );
          await api("/seller/books/" + (id || saved.id) + "/image", {
            method: "POST",
            headers: { "Content-Type": image.type },
            body: image,
          });
        }
        dialog.close();
        await load();
        toast(
          "Book saved. Submit a draft for administrator review when ready.",
        );
      });
      dialog.showModal();
    }
    document.querySelector("[data-add-book]").onclick = () =>
      edit().catch((error) => toast(error.message, "error"));
    for (const input of [search, department, level, stock])
      input.addEventListener(input === search ? "input" : "change", render);
    document.querySelector("[data-export-syllabus]").onclick = () =>
      downloadCSV(
        "inventory.csv",
        [
          ["Title", (b) => b.title],
          ["Edition", (b) => b.edition],
          ["Price", (b) => b.price],
          ["Stock", (b) => b.stock_qty],
          ["Status", (b) => b.moderation_status],
        ],
        books,
      );
    document.querySelector("[data-select-all]").onchange = (event) => {
      table.querySelectorAll("[data-select]").forEach((input) => {
        input.checked = event.target.checked;
        if (input.checked) selected.add(input.dataset.select);
        else selected.delete(input.dataset.select);
      });
    };
    const bulk = document.querySelector("[data-bulk-open]");
    bulk.textContent = "Archive selected";
    bulk.onclick = async () => {
      if (!selected.size) return toast("Select at least one listing.");
      if (!confirm("Archive the selected books?")) return;
      let count = 0;
      try {
        for (const id of selected) {
          await api("/seller/books/" + id, { method: "DELETE" });
          count++;
        }
        toast(count + " books archived.");
      } catch (error) {
        toast(
          count + " books archived before an error: " + error.message,
          "error",
        );
      }
      await load();
    };
    const settings = document.createElement("section");
    settings.className = "panel mt-24";
    settings.innerHTML =
      "<h2>Seller profile and collection settings</h2><form data-profile>" +
      field("Public display name", "display_name", "text", me.full_name) +
      field("Biography", "bio", "text", "", false) +
      '<button class="btn btn--secondary">Save profile</button></form><div data-options></div><form data-option>' +
      field("Collection title", "title") +
      field("Collection location", "location") +
      field("Collection instructions", "instructions") +
      '<button class="btn btn--primary">Add active seller collection option</button></form>';
    main.append(settings);
    const profile = await api("/seller/profile");
    settings.querySelector("[name=display_name]").value = profile.display_name;
    settings.querySelector("[name=bio]").value = profile.bio || "";
    handle(settings.querySelector("[data-profile]"), async (data) => {
      await api("/seller/profile", {
        method: "PATCH",
        body: Object.fromEntries(data),
      });
      toast("Seller profile saved.");
    });
    async function options() {
      const rows = await api("/seller/fulfilment-options");
      settings.querySelector("[data-options]").innerHTML = rows
        .map(
          (o) =>
            "<p>" +
            e(o.title) +
            " · " +
            e(o.location) +
            ' <button class="text-button" data-option-id="' +
            o.id +
            '" data-active="' +
            o.is_active +
            '">' +
            (o.is_active ? "Deactivate" : "Activate") +
            "</button></p>",
        )
        .join("");
      settings.querySelectorAll("[data-option-id]").forEach(
        (b) =>
          (b.onclick = async () => {
            try {
              await api("/seller/fulfilment-options/" + b.dataset.optionId, {
                method: "PATCH",
                body: { is_active: b.dataset.active !== "true" },
              });
              await options();
            } catch (error) {
              toast(error.message, "error");
            }
          }),
      );
    }
    await options();
    handle(settings.querySelector("[data-option]"), async (data) => {
      await api("/seller/fulfilment-options", {
        method: "POST",
        body: {
          ...Object.fromEntries(data),
          kind: "seller_pickup",
          is_active: true,
        },
      });
      await options();
      toast("Collection option saved.");
    });
    await load();
    if (location.hash === "#add-book") await edit();
  }
} catch (error) {
  errorState(main, error);
}
