import { books } from "./catalog-data.js";
import { money } from "./ui.js";
import { addPreviewBook, initContributorUI } from "./contributor-ui.js";
initContributorUI();

const featured = books.filter((book) => book.image.startsWith("featured-"));
document.querySelectorAll(".feature-cards").forEach((card, index) => {
  const book = featured[index];
  if (!book) return;
  const image = card.querySelector("img");
  image.src = `assets/books/${book.image}`;
  image.alt = `Sample cover for ${book.title}`;
  image.loading = "lazy";
  card.querySelector("h3").textContent = `${book.title} (Sample)`;
  card.querySelector(".condition").textContent = book.condition;
  card.querySelector(".covertype").textContent = book.format;
  card.querySelector(".badge p").textContent = "Sample profile";
  card.querySelector(".fixed p:last-child").textContent = money(book.price);
  card
    .querySelector("button")
    .addEventListener("click", () => addPreviewBook(book.id));
});
