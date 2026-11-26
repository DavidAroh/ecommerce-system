import { initMarketplace } from "./marketplace.js";
import { books, departments, findBook } from "./catalog-data.js";
import {
  bookCard,
  imageURL,
  quantityControl,
  sellerLine,
} from "./book-components.js";
import { escapeHTML as e, href, money } from "./ui.js";
initMarketplace();
const id =
  new URLSearchParams(location.search).get("id") || "applied-fluid-mechanics";
const book = findBook(id);
if (!book) {
  document.querySelector("[data-product-layout]").style.gridTemplateColumns =
    "1fr";
  document.querySelector("[data-book-title]").textContent = "Book Not Found";
  document.querySelector("[data-book-author]").textContent =
    "This sample listing is unavailable. Return to the catalogue to choose another title.";
  document.querySelector(".product-gallery").hidden = true;
  document
    .querySelectorAll(".product-info > :not(h1):not(.byline)")
    .forEach((node) => (node.hidden = true));
  document
    .querySelector(".product-info")
    .insertAdjacentHTML(
      "beforeend",
      `<a class="btn btn--primary mt-24" href="${href("products.html")}">Browse Books</a>`,
    );
  document.querySelector("[data-product-sections]").hidden = true;
  document.querySelector("[data-related-section]").hidden = true;
} else {
  let quantity = 1;
  document.title = `${book.title} | RSU Academic Book Marketplace`;
  document.querySelector("[data-book-title]").textContent =
    `${book.title} (Sample)`;
  document.querySelector("[data-book-breadcrumb]").textContent = book.title;
  document.querySelector("[data-book-course]").textContent =
    `${book.course} · ${departments.find((d) => d.id === book.department)?.name}`;
  document.querySelector("[data-book-level]").textContent =
    `${book.level} Level · Sample`;
  document.querySelector("[data-book-author]").textContent =
    `By ${book.author}`;
  document.querySelector("[data-book-details]").innerHTML = [
    ["Edition", book.edition],
    ["ISBN", book.isbn],
    ["Format", book.format],
    ["Condition", book.condition],
  ]
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${e(value)}</dd></div>`)
    .join("");
  document.querySelector("[data-book-price]").textContent = money(book.price);
  document.querySelector("[data-book-stock]").textContent =
    `${book.stock} sample copies available`;
  document.querySelector("[data-book-seller]").innerHTML =
    `${sellerLine(book)}<p class="mt-24">Fictional identity for layout review. Seller verification is not connected.</p>`;
  const cover = document.querySelector("[data-book-cover]");
  cover.src = imageURL(book);
  cover.alt = `Sample cover for ${book.title}`;
  const gallery = book.gallery || [book.image];
  document.querySelector("[data-book-gallery]").innerHTML = gallery
    .map(
      (file, index) =>
        `<button type="button" data-gallery="${index}" aria-pressed="${index === 0}" aria-label="View ${["front cover", "contents", "edition page", "spine"][index] || "cover"}"><img src="${href(`assets/books/${file}`)}" alt="" width="120" height="100"><span>${["Front Cover", "Contents", "Edition Page", "Spine View"][index] || "Front Cover"}</span></button>`,
    )
    .join("");
  document.querySelectorAll("[data-gallery]").forEach((button) =>
    button.addEventListener("click", () => {
      const index = Number(button.dataset.gallery);
      cover.src = href(`assets/books/${gallery[index]}`);
      cover.alt = `${book.title}: ${["front cover", "contents", "edition page", "spine"][index]}`;
      document
        .querySelectorAll("[data-gallery]")
        .forEach((item) =>
          item.setAttribute("aria-pressed", String(item === button)),
        );
    }),
  );
  const quantityHost = document.querySelector("[data-book-quantity]");
  const add = document.querySelector("[data-book-add]");
  add.dataset.addBook = book.id;
  function updateQuantity() {
    quantityHost.innerHTML = quantityControl(book.id, quantity);
    quantityHost.querySelector('[data-delta="-1"]').disabled = quantity === 1;
    quantityHost.querySelector('[data-delta="1"]').disabled =
      quantity === book.stock;
    add.dataset.quantity = quantity;
  }
  quantityHost.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delta]");
    if (!button) return;
    const delta = button.dataset.delta;
    quantity = Math.max(1, Math.min(book.stock, quantity + Number(delta)));
    updateQuantity();
    quantityHost
      .querySelector(`[data-delta="${delta}"]`)
      .focus({ preventScroll: true });
  });
  updateQuantity();
  document.querySelector("[data-book-description]").textContent =
    book.description;
  const modules = book.modules || [
    [
      "Course References",
      `Illustrative course tags: ${book.course}. Confirm the prescribed reading list with your lecturer.`,
    ],
    [
      "Edition Information",
      `This sample lists ${book.edition}. Confirm publication details and ISBN before buying.`,
    ],
    [
      "Physical Copy",
      `${book.format}; condition shown as ${book.condition}. Inspect cover, binding and all pages.`,
    ],
    [
      "Seller & Availability",
      "Sample availability only. A real seller must confirm the selected copy before an order can proceed.",
    ],
  ];
  document.querySelector("[data-book-modules]").innerHTML = modules
    .map(
      ([title, description], index) =>
        `<article class="module"><div class="number">0${index + 1}</div><h3>${e(title)}</h3><p>${e(description)}</p></article>`,
    )
    .join("");
  document.querySelector("[data-condition-description]").textContent =
    `Edition: ${book.edition}. Format: ${book.format}. Sample condition: ${book.condition}. Cover imagery is illustrative and does not prove the condition of a real copy.`;
  document.querySelector("[data-related-books]").innerHTML = books
    .filter(
      (item) => item.id !== book.id && item.department === book.department,
    )
    .slice(0, 4)
    .map(bookCard)
    .join("");
}
const tabs = [...document.querySelectorAll("[data-tab]")];
function selectTab(tab, focus = false) {
  tabs.forEach((item) => {
    const selected = item === tab;
    item.setAttribute("aria-selected", String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute("aria-controls")).hidden =
      !selected;
  });
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    let next;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft")
      next = (index + tabs.length - 1) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next !== undefined) {
      event.preventDefault();
      selectTab(tabs[next], true);
    }
  });
});
