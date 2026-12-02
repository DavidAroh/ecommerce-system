import { describe, it, expect } from "vitest";
import { books, filterBooks } from "../../client/js/catalog-data.js";
import { normalizeCart, cartTotal } from "../../client/js/preview-state.js";

describe("academic catalogue preview", () => {
  it("finds course codes with or without spaces and combines filters", () => {
    expect(filterBooks({ search: "eng201" }).map((book) => book.id)).toEqual([
      "thermodynamics",
      "engineering-mathematics",
    ]);
    expect(filterBooks({ search: "ENG 201", department: "law" })).toHaveLength(
      0,
    );
    expect(
      filterBooks({
        department: "law",
        format: "Hardcover",
        condition: ["New"],
      }),
    ).toHaveLength(1);
    expect(filterBooks({ department: "medicine" })).toHaveLength(0);
  });
  it("sorts by numeric price without changing the source catalogue", () => {
    const original = books.map((book) => book.id);
    const result = filterBooks({ maxPrice: 6500, sort: "price-asc" });
    expect(result.every((book) => book.price <= 6500)).toBe(true);
    expect(result.map((book) => book.price)).toEqual([
      3500, 4200, 4800, 5500, 6500,
    ]);
    expect(books.map((book) => book.id)).toEqual(original);
  });
});

describe("sample cart integrity", () => {
  it("rejects unknown, fractional and negative entries and merges duplicates within available stock", () => {
    expect(
      normalizeCart([
        { id: "missing", quantity: 2 },
        { id: "thermodynamics", quantity: -1 },
        { id: "thermodynamics", quantity: 1.5 },
        { id: "organic-chemistry", quantity: 100 },
        { id: "organic-chemistry", quantity: 1 },
      ]),
    ).toEqual([{ id: "organic-chemistry", quantity: 1 }]);
    expect(normalizeCart(null)).toEqual([]);
  });
  it("derives money from catalogue prices rather than stored client totals", () => {
    const cart = [
      { id: "applied-fluid-mechanics", quantity: 2, price: 1 },
      { id: "constitutional-law", quantity: 1, total: 1 },
    ];
    expect(cartTotal(cart)).toBe(29000);
    expect(cartTotal([])).toBe(0);
  });
});
