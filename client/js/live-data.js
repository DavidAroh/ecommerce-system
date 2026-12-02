import { api } from "./api.js";
export const formatLabels = {
  paperback: "Paperback",
  hardcover: "Hardcover",
  spiral_bound: "Spiral Bound",
};
export const conditionLabels = {
  new: "New",
  like_new: "Like New",
  very_good: "Very Good",
  good: "Good",
  fair: "Fair",
};
export function bookModel(book) {
  return {
    ...book,
    title: book.title || book.name,
    price: Number(book.price),
    stock: book.stock_qty,
    image: book.image_url || "assets/images/placeholder.svg",
    department: book.department?.slug || book.department_id,
    departmentId: book.department?.id || book.department_id,
    departmentName: book.department?.name,
    level: book.academic_level,
    format: formatLabels[book.format] || book.format,
    condition: conditionLabels[book.condition] || book.condition,
    sellerId: book.seller?.id || book.seller_id,
    seller: book.seller?.display_name || "Seller",
    sellerType: "Approved marketplace seller",
    course: (book.courses || []).map((c) => c.code).join(" / "),
    gallery: [book.image_url || "assets/images/placeholder.svg"],
  };
}
export async function readAll(path) {
  let page = 1,
    items = [];
  for (;;) {
    const sep = path.includes("?") ? "&" : "?";
    const result = await api(path + sep + "limit=50&page=" + page, {
      envelope: true,
    });
    items.push(...result.data);
    if (page >= result.pagination.pages || !result.data.length) break;
    page++;
  }
  return items;
}
export async function catalogue() {
  const sellerId = globalThis.location
    ? new URLSearchParams(location.search).get("seller_id")
    : null;
  const [raw, departments] = await Promise.all([
    readAll(
      "/books" + (sellerId ? "?seller_id=" + encodeURIComponent(sellerId) : ""),
    ),
    readAll("/departments"),
  ]);
  return {
    books: raw.map(bookModel),
    departments: departments.map((d) => ({
      ...d,
      id: d.slug,
      uuid: d.id,
      icon: "book",
      description: "Browse available books and course materials.",
      codes: [],
    })),
  };
}
export async function currentUser() {
  const user = await api("/me");
  const { updateUser } = await import("./auth.js");
  updateUser(user);
  return user;
}
