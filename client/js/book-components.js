import { href, escapeHTML as e, icon, money } from "./ui.js";
export const imageURL = (book) => href(`assets/books/${book.image}`);
export const initials = (name) =>
  name
    .replace(/^Dr\. |^Prof\. /, "")
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
export function sellerLine(book) {
  return `<div class="seller-line"><span class="avatar">${e(initials(book.seller))}</span><div>${e(book.seller)}<small>${e(book.sellerType)}</small></div></div>`;
}
export function bookCard(book) {
  const url = href(`product.html?id=${encodeURIComponent(book.id)}`);
  return `<article class="book-card"><a class="book-cover" href="${url}" aria-label="View ${e(book.title)}"><img src="${imageURL(book)}" alt="Sample cover for ${e(book.title)}" width="480" height="560" loading="lazy"><span class="badge">${e(book.condition)}</span><span class="cover-format">${e(book.format)}</span></a><div class="book-meta"><strong>${e(book.course)}</strong><span>${e(book.edition)}</span></div><h3><a href="${url}">${e(book.title)} <span class="muted">(Sample)</span></a></h3><p class="book-author">By ${e(book.author)}</p>${sellerLine(book)}<div class="book-bottom"><div class="price"><small>Fixed price</small>${money(book.price)}</div><button type="button" class="btn btn--primary" data-add-book="${e(book.id)}" aria-label="Add sample ${e(book.title)} to cart">${icon("bag")} Request</button></div><p class="stock-line">${book.stock === 1 ? "Low stock · 1 sample copy" : `${book.stock} sample copies available`}</p></article>`;
}
export function quantityControl(id, quantity) {
  return `<div class="quantity" aria-label="Quantity"><button type="button" data-quantity="${e(id)}" data-delta="-1" aria-label="Decrease quantity">−</button><output aria-live="polite">${quantity}</output><button type="button" data-quantity="${e(id)}" data-delta="1" aria-label="Increase quantity">+</button></div>`;
}
export function summaryRows(total) {
  return `<div class="summary-rows"><div><span>Book subtotal</span><b>${money(total)}</b></div><div><span>Collection fee</span><b>Not configured</b></div><div><span>Platform fee</span><b>Not configured</b></div><div class="summary-total"><span>Sample book total</span><strong>${money(total)}</strong></div></div>`;
}
export function manifest(lines) {
  return `<div class="summary-manifest">${lines.map((item) => `<div><img src="${imageURL(item.book)}" alt="" width="36" height="48"><div class="grow"><p>${e(item.book.title)}</p><span>${e(item.book.course)} · Qty ${item.quantity}</span></div><strong>${money(item.total)}</strong></div>`).join("")}</div>`;
}
