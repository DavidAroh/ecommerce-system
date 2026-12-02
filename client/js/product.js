import { catalogue, bookModel } from "./live-data.js";
import { api } from "./api.js";
import { getUser } from "./auth.js";
document.querySelector("main").inert = true;
const { books, departments } = await catalogue().catch((error) => {
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent = error.message;
  document.querySelector("main").prepend(message);
  return { books: [], departments: [] };
});
import { escapeHTML as e, money } from "./ui.js";
import {
  addPreviewBook,
  initContributorUI,
  previewMessage,
} from "./contributor-ui.js";

initContributorUI();
const id = new URLSearchParams(location.search).get("id") || "";
const book = id
  ? await api("/books/" + encodeURIComponent(id))
      .then(bookModel)
      .catch(() => null)
  : null;
const main = document.querySelector("main");
if (!book) {
  main.innerHTML =
    '<section class="pd-info card"><h1>Book Not Found</h1><p>This sample listing is unavailable.</p><a href="products.html">Browse books</a></section>';
  document.querySelector(".breadcrumb").hidden = true;
} else {
  document.title = book.title + " | RSU Academic Book Marketplace";
  const department = departments.find(
    (item) => item.id === book.department,
  ) || { name: book.departmentName || "Academic books" };
  document.querySelector(".pd-info h1").textContent = book.title + "";
  document.querySelector(".pd-author span").textContent = "By " + book.author;
  const chips = document.querySelectorAll(".pd-meta .chip");
  chips[0].textContent = book.course + " · " + department.name;
  chips[1].textContent = book.level + " Level";
  document.querySelector(".viewing").hidden = true;
  document
    .querySelectorAll(".spec strong")
    .forEach(
      (node, index) =>
        (node.textContent = [
          book.edition,
          book.isbn,
          book.format,
          book.condition,
        ][index]),
    );
  document.querySelector(".price").textContent = money(book.price);
  document.querySelector(".price-old").hidden = true;
  document.querySelector(".save").hidden = true;
  document.querySelector(".price-note").textContent =
    "Price per copy. Your final total is confirmed at checkout.";
  document.querySelector(".stock div").textContent =
    book.stock + " copies available";
  document.querySelector(".lecturer-name strong").textContent = book.seller;
  document.querySelector(".lecturer-dept").textContent = book.sellerType + "";
  document.querySelector(".lecturer-stats").textContent =
    "Approved marketplace seller.";
  document.querySelector(".lecturer .verified").textContent = "Approved seller";
  document.querySelector(".lecturer .avatar").textContent = book.seller
    .replace(/^(Dr|Prof)\. /, "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
  document.querySelector(".tag-recommended").textContent = "COURSE REFERENCE";
  document.querySelector(".tag-stamp").textContent = "Book cover";
  const shield = document.querySelector(".shield");
  shield.querySelector("h2").textContent =
    "Check the edition and physical copy";
  shield.querySelector("p").textContent =
    "Confirm the reading list with your lecturer and inspect the actual book. Photos do not prove authenticity or condition.";
  shield.querySelector("ul").textContent =
    "Inspect the actual book at collection.";
  document.querySelector(".collect").innerHTML =
    "<legend>Seller collection options</legend>" +
    book.fulfilment_options
      .map((option) => "<p>" + e(option.title) + "</p>")
      .join("");
  const crumb = document.querySelector(".breadcrumb ol");
  crumb.innerHTML =
    '<li><a href="index.html">Home</a></li><li><a href="products.html?department=' +
    encodeURIComponent(book.department) +
    '">' +
    e(department.name) +
    '</a></li><li aria-current="page">' +
    e(book.title) +
    "</li>";

  const cover = document.querySelector(".gallery-main img");
  const gallery = book.gallery || [book.image];
  cover.src = "" + book.image;
  cover.alt = "Book cover for " + book.title;
  const thumbHost = document.querySelector(".thumbs");
  thumbHost.innerHTML = gallery
    .map(
      (file, index) =>
        '<li><button type="button" class="thumb ' +
        (index === 0 ? "active" : "") +
        '" aria-pressed="' +
        (index === 0) +
        '" aria-label="View book image ' +
        (index + 1) +
        '"><img src="' +
        e(file) +
        '" alt="" width="120" height="100"><span>View ' +
        (index + 1) +
        "</span></button></li>",
    )
    .join("");
  thumbHost.querySelectorAll("button").forEach((button, index) =>
    button.addEventListener("click", () => {
      cover.src = "" + gallery[index];
      cover.alt = book.title + " image " + (index + 1);
      thumbHost.querySelectorAll("button").forEach((item) => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
    }),
  );

  let quantity = 1;
  const minus = document.querySelector("#minus"),
    plus = document.querySelector("#plus");
  function renderQuantity() {
    document.querySelector("#qty").textContent = quantity;
    document.querySelector("#cart-label").textContent =
      "Add to cart (" + money(book.price * quantity) + ")";
    minus.disabled = quantity <= 1;
    plus.disabled = quantity >= book.stock;
  }
  minus.addEventListener("click", () => {
    quantity = Math.max(1, quantity - 1);
    renderQuantity();
  });
  plus.addEventListener("click", () => {
    quantity = Math.min(book.stock, quantity + 1);
    renderQuantity();
  });
  document
    .querySelector(".add-cart")
    .addEventListener("click", () => addPreviewBook(book.id, quantity));
  document.querySelector(".btn-soft").hidden = true;
  document.querySelector(".btn-light").href =
    "products.html?seller_id=" + book.sellerId;
  document.querySelector(".report").href = "account.html#orders";
  document.querySelector(".report").textContent = "Report an order issue";
  renderQuantity();

  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const panels = document.querySelector(".tabpanel");
  const modules = book.modules || [
    [
      "Course references",
      "Course references: " +
        book.course +
        ". Confirm prescribed reading with your lecturer.",
    ],
    ["Edition", book.edition + ". Confirm ISBN and publication details."],
    [
      "Physical condition",
      book.format + "; " + book.condition + ". Inspect the actual copy.",
    ],
  ];
  const moduleHtml = modules
    .map(
      ([title, description], index) =>
        '<article class="module"><span class="module-no">0' +
        (index + 1) +
        "</span><div><h3>" +
        e(title) +
        "</h3><p>" +
        e(description) +
        "</p></div></article>",
    )
    .join("");
  panels.outerHTML =
    '<div id="book-panel-0" class="tabpanel" role="tabpanel" aria-labelledby="book-tab-0"><div class="matrix"><h2>Course References</h2><p>' +
    e(book.description) +
    '</p><div class="modules">' +
    moduleHtml +
    '</div></div><aside class="score"><h3>Course information</h3><p>Confirm the prescribed edition with your lecturer. Course references come from the seller and do not establish university endorsement.</p></aside></div><div id="book-panel-1" class="tabpanel" role="tabpanel" aria-labelledby="book-tab-1" hidden><div class="matrix"><h2>Edition &amp; Condition</h2><p>' +
    e(book.edition) +
    " · " +
    e(book.format) +
    " · " +
    e(book.condition) +
    '</p><p>Cover images are illustrative. Inspect binding, edition and pages before accepting a real copy.</p></div></div><div id="book-panel-2" class="tabpanel" role="tabpanel" aria-labelledby="book-tab-2" hidden><div class="matrix"><h2>Collection Information</h2><p>Choose an available seller collection option at checkout. The confirmed order contains its saved location and instructions. No escrow or automatic seller payout is offered.</p></div></div>';
  const labels = [
    book.course + " Course References",
    "Edition & Condition",
    "Collection Information",
  ];
  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      document.querySelector("#book-panel-" + i).hidden = i !== index;
    });
    if (focus) tabs[index].focus();
  }
  tabs.forEach((tab, index) => {
    tab.id = "book-tab-" + index;
    tab.setAttribute("aria-controls", "book-panel-" + index);
    tab.textContent = labels[index];
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", (event) => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        selectTab(next, true);
      }
    });
  });
  selectTab(0);
  const related = books
    .filter((item) => item.id !== book.id)
    .sort(
      (a, b) =>
        Number(b.department === book.department) -
        Number(a.department === book.department),
    )
    .slice(0, 3);
  document.querySelector(".companion-head h2").textContent = "More Books";
  document.querySelector(".companion-head p").textContent =
    "More available learning materials.";
  document.querySelector(".companion-head a").href =
    "products.html?department=" + encodeURIComponent(book.department);
  document.querySelector(".companion-grid").innerHTML = related
    .map(
      (item) =>
        '<article class="comp-card"><div class="comp-img"><img src="' +
        e(item.image) +
        '" alt="Book cover for ' +
        e(item.title) +
        '" loading="lazy" width="480" height="560"><span class="comp-badge">' +
        e(item.condition) +
        '</span></div><div class="comp-body"><p class="comp-ref">' +
        e(item.course) +
        '</p><h3><a href="product.html?id=' +
        encodeURIComponent(item.id) +
        '">' +
        e(item.title) +
        "</a></h3><p>" +
        e(item.edition) +
        '</p></div><div class="comp-foot"><div><span>Book price</span><strong>' +
        money(item.price) +
        '</strong></div><button type="button" class="btn-add" data-related-id="' +
        e(item.id) +
        '">Add</button></div></article>',
    )
    .join("");
  document
    .querySelectorAll("[data-related-id]")
    .forEach((button) =>
      button.addEventListener("click", () =>
        addPreviewBook(button.dataset.relatedId),
      ),
    );
}

if (book) {
  const block = document.createElement("section");
  block.className = "panel";
  block.innerHTML =
    '<h2>Reader reviews</h2><div data-reviews></div><form data-review-form><label class="field">Rating<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label class="field">Your review<textarea name="comment" maxlength="3000"></textarea></label><button class="btn btn--primary">Submit verified-purchase review</button></form><button class="btn btn--secondary" data-save-book>Save to wishlist</button>';
  main.append(block);
  const load = async () => {
    const reviews = await api("/books/" + book.id + "/reviews");
    block.querySelector("[data-reviews]").innerHTML =
      reviews
        .map(
          (r) =>
            "<article><strong>" +
            r.rating +
            "/5</strong><p>" +
            e(r.comment) +
            "</p></article>",
        )
        .join("") ||
      "<p>No reviews yet. Reviews require a paid and collected purchase.</p>";
  };
  load().catch((error) => previewMessage(error.message));
  block.querySelector("[data-review-form]").onsubmit = async (event) => {
    event.preventDefault();
    try {
      await api("/books/" + book.id + "/reviews", {
        method: "POST",
        body: {
          rating: Number(event.target.elements.rating.value),
          comment: event.target.elements.comment.value,
        },
      });
      await load();
    } catch (error) {
      previewMessage(error.message);
    }
  };
  block.querySelector("[data-save-book]").onclick = () =>
    api("/wishlist/" + book.id, { method: "PUT" })
      .then(() => previewMessage("Book saved."))
      .catch((error) => previewMessage(error.message));
}

document.querySelector("main").inert = false;
document.body.dataset.liveReady = "true";
