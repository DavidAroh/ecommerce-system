// Product detail page interactions. Cart and checkout are browser-only previews.

const CART_KEY = "rsuAcademicBookCart";
const UNIT_PRICE = 8500;
const money = value => `₦${Number(value).toLocaleString("en-NG")}`;

function readCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  const count = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  document.querySelectorAll("[data-cart-count], .notif").forEach(node => {
    node.textContent = count;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  let quantity = 1;
  const quantityOutput = document.querySelector("#qty");
  const cartLabel = document.querySelector("#cart-label");
  const addButton = document.querySelector(".add-cart");
  const collectionInputs = [...document.querySelectorAll('input[name="collection"]')];
  const dispatchFee = 500;

  function selectedFee() {
    return document.querySelector('input[name="collection"]:checked')?.value === "dispatch"
      ? dispatchFee
      : 0;
  }

  function renderQuantity() {
    if (quantityOutput) quantityOutput.textContent = quantity;
    if (cartLabel) cartLabel.textContent = `Add to Cart (${money((UNIT_PRICE * quantity) + selectedFee())})`;
    const minus = document.querySelector("#minus");
    const plus = document.querySelector("#plus");
    if (minus) minus.disabled = quantity <= 1;
    if (plus) plus.disabled = quantity >= 4;
  }

  document.querySelector("#plus")?.addEventListener("click", () => {
    if (quantity < 4) quantity += 1;
    renderQuantity();
  });

  document.querySelector("#minus")?.addEventListener("click", () => {
    if (quantity > 1) quantity -= 1;
    renderQuantity();
  });

  collectionInputs.forEach(input => input.addEventListener("change", renderQuantity));

  addButton?.addEventListener("click", () => {
    const cart = readCart();
    const collection = document.querySelector('input[name="collection"]:checked')?.value || "campus";
    const item = {
      id: "applied-fluid-mechanics-sample",
      title: "Applied Fluid Mechanics & Hydraulics (Sample)",
      course: "ENG 204",
      price: UNIT_PRICE,
      quantity,
      collection,
      collectionFee: selectedFee(),
      image: "/client/images/applied-fluid-front.jpg"
    };
    const existing = cart.find(entry => entry.id === item.id && entry.collection === item.collection);
    if (existing) existing.quantity += quantity;
    else cart.push(item);
    saveCart(cart);

    const original = cartLabel?.textContent || "Add to Cart";
    if (cartLabel) cartLabel.textContent = "Added to sample cart";
    addButton.disabled = true;
    window.setTimeout(() => {
      addButton.disabled = false;
      renderQuantity();
    }, 1100);
  });

  // Product image gallery.
  const mainImage = document.querySelector(".gallery-main img");
  document.querySelectorAll(".thumb").forEach(button => {
    button.addEventListener("click", () => {
      const thumbnail = button.querySelector("img");
      if (!mainImage || !thumbnail) return;
      mainImage.src = thumbnail.src;
      mainImage.alt = thumbnail.alt || button.querySelector("span")?.textContent || "Product image";
      document.querySelectorAll(".thumb").forEach(item => item.classList.toggle("active", item === button));
    });
  });

  // Detail tabs: the provided markup contains one content panel, so switch its
  // heading/body to a clear preview message for the two alternate tabs.
  const tabs = [...document.querySelectorAll(".tablist .tab")];
  const panel = document.querySelector(".tabpanel");
  const originalPanel = panel?.innerHTML || "";
  const tabMessages = [
    null,
    `<div class="matrix"><h2>5th vs 6th SI Edition Guide</h2><p>This preview tab is reserved for a comparison of the fifth and sixth SI editions. Add the confirmed edition differences here when the source material is available.</p></div>`,
    `<div class="matrix"><h2>Pickup Protocol & Escrow Terms</h2><p>This is a frontend concept only. Collection arrangements, inspection steps, payment release and refund terms must be confirmed before any real service is offered.</p></div>`
  ];

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      tabs.forEach((item, itemIndex) => {
        const selected = itemIndex === index;
        item.setAttribute("aria-selected", String(selected));
        item.tabIndex = selected ? 0 : -1;
      });
      if (panel) panel.innerHTML = index === 0 ? originalPanel : tabMessages[index];
    });
  });

  // Companion-book buttons add sample items to the same browser cart.
  document.querySelectorAll(".comp-card .btn-add").forEach(button => {
    button.addEventListener("click", () => {
      const card = button.closest(".comp-card");
      if (!card) return;
      const title = card.querySelector("h3")?.textContent.trim() || "Companion book";
      const priceText = card.querySelector(".comp-foot strong")?.textContent || "0";
      const image = card.querySelector("img")?.getAttribute("src") || "";
      const id = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const cart = readCart();
      const existing = cart.find(item => item.id === id);
      if (existing) existing.quantity += 1;
      else cart.push({
        id,
        title,
        price: Number(priceText.replace(/[^\d]/g, "")) || 0,
        quantity: 1,
        image
      });
      saveCart(cart);
      const oldText = button.textContent.trim();
      button.textContent = "Added";
      button.disabled = true;
      window.setTimeout(() => {
        button.textContent = oldText;
        button.disabled = false;
      }, 900);
    });
  });

  document.querySelector(".btn-soft")?.addEventListener("click", () => {
    window.alert("Office-hours enquiry is a preview interaction. No message has been sent.");
  });

  renderQuantity();
  const count = readCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  document.querySelectorAll("[data-cart-count], .notif").forEach(node => {
    node.textContent = count;
  });
});
