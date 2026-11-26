import { initMarketplace } from "./marketplace.js";
import { departments, books } from "./catalog-data.js";
import { bookCard } from "./book-components.js";
import { href, escapeHTML as e, icon } from "./ui.js";
initMarketplace();
document.querySelector("[data-departments]").innerHTML = departments
  .map(
    (dept) =>
      `<a class="department-card" href="${href(`products.html?department=${dept.id}`)}"><div class="row"><span class="department-icon">${icon(dept.icon)}</span><span class="badge badge--neutral">Sample collection</span></div><h3>${e(dept.name)}</h3><p>${e(dept.description)}</p><div class="course-chips">${dept.codes.map((code) => `<span>${e(code)}</span>`).join("")}</div></a>`,
  )
  .join("");
document.querySelector("[data-featured]").innerHTML = books
  .filter((book) => book.featured)
  .map(bookCard)
  .join("");
