import { initMarketplace } from "./marketplace.js";
import { catalogue } from "./live-data.js";
import { bookCard } from "./book-components.js";
import { href, escapeHTML as e, icon } from "./ui.js";
import { errorState } from "./live-ui.js";
initMarketplace();
try {
  const { books, departments } = await catalogue();
  document.querySelector("[data-departments]").innerHTML = departments
    .map(
      (d) =>
        '<a class="department-card" href="' +
        href("products.html?department=" + d.id) +
        '"><span class="department-icon">' +
        icon("book") +
        "</span><h3>" +
        e(d.name) +
        "</h3><p>Explore course books and learning materials</p></a>",
    )
    .join("");
  document.querySelector("[data-featured]").innerHTML =
    books.slice(0, 4).map(bookCard).join("") ||
    "<p>No published books yet. Check back soon.</p>";
} catch (error) {
  errorState(document.querySelector("[data-featured]"), error);
}
