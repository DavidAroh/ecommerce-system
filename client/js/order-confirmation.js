import { initMarketplace } from "./marketplace.js";
import {
  readCart,
  cartLines,
  cartTotal,
  readPreviewOrder,
} from "./preview-state.js";
import { manifest, summaryRows } from "./book-components.js";
import { toast } from "./ui.js";
initMarketplace();
const order = readPreviewOrder();
const items = order?.items || readCart();
const reference = order?.reference || "RSU-DEMO-EXAMPLE";
document.querySelector("[data-order-reference]").textContent = reference;
document.querySelector("[data-order-manifest]").innerHTML = manifest(
  cartLines(items),
);
document.querySelector("[data-order-summary]").innerHTML = summaryRows(
  cartTotal(items),
);
const copy = document.querySelector("[data-copy-reference]");
if (copy)
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(reference);
      toast("Sample reference copied. This is not a payment reference.");
    } catch {
      toast("Select and copy the sample reference manually.");
    }
  });
const collection = document.querySelector("[data-order-collection]");
if (collection)
  collection.textContent =
    order?.collection === "seller"
      ? "Arrange with seller · concept"
      : "Campus collection · concept";
