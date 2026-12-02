import { api } from "./api.js";
import { getUser, redirectToLogin } from "./auth.js";
import { readAll } from "./live-data.js";
import { errorState, handle, pager, selectField } from "./live-ui.js";
import { initMarketplace } from "./marketplace.js";
import { escapeHTML as e, money } from "./ui.js";

initMarketplace();
const me = getUser();
const host = document.querySelector("[data-groups]");
const privateHost = document.querySelector("[data-group-private]");
const id = new URLSearchParams(location.search).get("id");
const statuses = {
  open: "Open",
  full: "Full",
  closed: "Closed",
  unavailable: "Unavailable",
};
const batchLink = (batch) =>
  `group-orders.html?id=${encodeURIComponent(batch.id)}`;
const bookLink = (batch) =>
  `product.html?id=${encodeURIComponent(batch.book_id)}`;
const membershipPath = (id) =>
  `/group-batches/${encodeURIComponent(id)}/membership`;
const count = (batch) =>
  `${batch.member_count} of ${batch.capacity} places filled`;

function formatBatch(batch) {
  return `<p class="muted">${e(batch.seller_name)} · ${e(batch.pickup_title)}</p>
    <p>${e(count(batch))} · ${e(statuses[batch.status])}</p>`;
}

function pagedSection(container, path, empty, render, bind) {
  async function load(page = 1) {
    container.setAttribute("aria-busy", "true");
    try {
      const response = await api(`${path}?page=${page}&limit=12`, {
        envelope: true,
      });
      container.innerHTML = response.data.length
        ? `<div class="group-order-list">${response.data.map(render).join("")}</div>`
        : empty;
      if (response.pagination.pages > 1) {
        const controls = document.createElement("nav");
        controls.className = "group-order-pages";
        controls.setAttribute("aria-label", "Group order pages");
        container.append(controls);
        pager(controls, response.pagination, load);
      }
      if (!response.data.length && page > 1)
        return await load(Math.max(1, response.pagination.pages));
      bind?.(container, () => load(page));
    } catch (error) {
      if (error.status !== 401) errorState(container, error);
    } finally {
      container.removeAttribute("aria-busy");
    }
  }
  return load;
}

async function detail(focusResult = false) {
  try {
    const batch = await api(`/group-batches/${encodeURIComponent(id)}`);
    const membership = me ? await api(membershipPath(batch.id)) : null;
    const owner = me?.id === batch.seller_id;
    const joined = membership?.joined === true;
    const action = joined ? "Leave batch" : "Join batch";
    const canAct = joined || (!owner && batch.status === "open");
    host.innerHTML = `<div class="group-order-grid">
      <section class="panel group-order-book" aria-labelledby="group-book">
        <img src="${e(batch.image_url || "assets/images/placeholder.svg")}" alt="Cover of ${e(batch.title)}" width="160" height="200" fetchpriority="high" />
        <div><p class="muted">${e(batch.seller_name)}</p><h2 id="group-book">${e(batch.title)}</h2>
          <p>${e([batch.author, batch.edition].filter(Boolean).join(" · "))}</p>
          <p class="group-order-price">${money(batch.price)}</p>
          <a class="text-link" href="${bookLink(batch)}">View book listing</a></div>
      </section>
      <section class="panel group-order-join" aria-labelledby="group-status">
        <h2 id="group-status" tabindex="-1">${joined ? "You joined this batch" : e(statuses[batch.status]) + " batch"}</h2>
        <p>${e(count(batch))}</p>
        <progress aria-label="Places filled" value="${batch.member_count}" max="${batch.capacity}"></progress>
        <p>Pickup option <strong>${e(batch.pickup_title)}</strong></p>
        <p class="muted">Joining saves a place in the batch. Buy your copy separately at the current listing price and choose the same pickup option at checkout.</p>
        ${canAct ? `<form class="group-order-flow"><button type="submit" class="btn ${joined ? "btn--secondary" : "btn--primary"}">${me ? action : "Sign in to join"}</button><p class="field-error" data-form-error role="alert"></p></form>` : ""}
      </section>
    </div>`;
    const form = host.querySelector("form");
    if (form)
      handle(form, async () => {
        if (!me) return redirectToLogin();
        await api(membershipPath(batch.id), {
          method: joined ? "DELETE" : "PUT",
        });
        await detail(true);
      });
    if (focusResult) host.querySelector("#group-status")?.focus();
  } catch (error) {
    if (error.status !== 401) errorState(host, error);
  }
}

async function sellerPanel(container) {
  try {
    const [books, options, capabilities] = await Promise.all([
      readAll("/seller/books?status=published"),
      api("/seller/fulfilment-options"),
      api("/capabilities"),
    ]);
    const availableBooks = books.filter((book) => book.stock_qty > 0);
    const availableOptions = options.filter(
      (option) =>
        option.is_active &&
        (option.kind === "seller_pickup" || capabilities.campus_pickup_enabled),
    );
    const create = container.querySelector("[data-create-group]");
    if (availableBooks.length && availableOptions.length) {
      create.innerHTML = `<form class="group-order-create">
        ${selectField(
          "Published book",
          "book_id",
          availableBooks.map((book) => [book.id, book.title]),
        )}
        ${selectField(
          "Pickup option",
          "fulfilment_option_id",
          availableOptions.map((option) => [option.id, option.title]),
        )}
        <label class="field">Batch capacity<input name="capacity" type="number" min="2" max="500" required></label>
        <button type="submit" class="btn btn--primary">Open batch</button>
        <p class="field-error" data-form-error role="alert"></p>
      </form>`;
      handle(create.querySelector("form"), async (data) => {
        const batch = await api("/seller/group-batches", {
          method: "POST",
          body: {
            book_id: data.get("book_id"),
            fulfilment_option_id: data.get("fulfilment_option_id"),
            capacity: Number(data.get("capacity")),
          },
        });
        location.assign(batchLink(batch));
      });
    } else {
      create.innerHTML = `<p>To open a batch, publish a book in stock and set up an active pickup option. <a class="text-link" href="seller/listings.html">Go to inventory and settings</a></p>`;
    }
    await pagedSection(
      container.querySelector("[data-seller-batches]"),
      "/seller/group-batches",
      "<p>You have no group batches yet.</p>",
      (batch) =>
        `<article><h3>${e(batch.title)}</h3>${formatBatch(batch)}${batch.status === "closed" ? "" : `<form data-close="${e(batch.id)}"><button type="submit" class="btn btn--secondary">Close batch</button><p class="field-error" data-form-error role="alert"></p></form>`}</article>`,
      (node, refresh) =>
        node.querySelectorAll("[data-close]").forEach((form) =>
          handle(form, async () => {
            if (!confirm("Close this batch to new members?")) return;
            await api(
              `/seller/group-batches/${encodeURIComponent(form.dataset.close)}/close`,
              { method: "POST" },
            );
            await refresh();
          }),
        ),
    )();
  } catch (error) {
    if (error.status !== 401) errorState(container, error);
  }
}

if (id) {
  await detail();
} else {
  document
    .querySelector("[data-groups-crumb]")
    .setAttribute("aria-current", "page");
  const loads = [
    pagedSection(
      host,
      "/group-batches",
      '<div class="panel"><h2>No open group orders</h2><p>When a seller opens a batch, it will appear here.</p><a class="text-link" href="products.html">Browse books</a></div>',
      (batch) =>
        `<article class="panel"><h2><a class="text-link" href="${batchLink(batch)}">${e(batch.title)}</a></h2>${formatBatch(batch)}<p class="group-order-price">${money(batch.price)}</p></article>`,
    )(),
  ];
  if (me) {
    privateHost.innerHTML = `<section class="panel" id="my-groups"><h2>My groups</h2><div data-my-batches><p role="status">Loading your groups…</p></div></section>`;
    loads.push(
      pagedSection(
        privateHost.querySelector("[data-my-batches]"),
        "/me/group-batches",
        "<p>You haven’t joined a group yet.</p>",
        (batch) =>
          `<article><h3>${batch.status === "unavailable" ? e(batch.title) : `<a class="text-link" href="${batchLink(batch)}">${e(batch.title)}</a>`}</h3>${formatBatch(batch)}<form data-leave="${e(batch.id)}"><button type="submit" class="btn btn--secondary">Leave batch</button><p class="field-error" data-form-error role="alert"></p></form></article>`,
        (node) =>
          node.querySelectorAll("[data-leave]").forEach((form) =>
            handle(form, async () => {
              await api(membershipPath(form.dataset.leave), {
                method: "DELETE",
              });
              location.reload();
            }),
          ),
      )(),
    );
  }
  if (me?.role === "seller") {
    const seller = document.createElement("section");
    seller.className = "panel";
    seller.id = "manage-groups";
    seller.innerHTML = `<h2>Manage your batches</h2><div data-create-group><p role="status">Loading your published books…</p></div><div data-seller-batches></div>`;
    privateHost.append(seller);
    loads.push(sellerPanel(seller));
  }
  await Promise.all(loads);
  if (["#my-groups", "#manage-groups"].includes(location.hash))
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
