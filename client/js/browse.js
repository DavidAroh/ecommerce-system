// Browse page interactions. This filters the sample cards already in the HTML;
// it does not fetch listings or connect to a server.

const CART_KEY = "rsuAcademicBookCart";
const money = value => `₦${Number(value).toLocaleString("en-NG")}`;

function getCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartCount();
}

function updateCartCount() {
  const count = getCart().reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  document.querySelectorAll("[data-cart-count], .notif").forEach(node => {
    node.textContent = count;
  });
}

function addCardToCart(card) {
  const title = card.querySelector("h3")?.textContent.trim() || "Sample book";
  const priceText = card.querySelector(".buy strong")?.textContent || "0";
  const price = Number(priceText.replace(/[^\d]/g, "")) || 0;
  const course = card.querySelector(".code")?.textContent.trim() || "";
  const image = card.querySelector(".cover img")?.getAttribute("src") || "";
  const id = `${course}-${title}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const cart = getCart();
  const existing = cart.find(item => item.id === id);

  if (existing) existing.quantity += 1;
  else cart.push({ id, title, price, course, image, quantity: 1 });

  saveCart(cart);
}

document.addEventListener("DOMContentLoaded", () => {
  const results = document.querySelector("#results");
  if (!results) return;

  const cards = [...results.querySelectorAll(".grid[data-panel='results'] .book")];
  const searchInput = document.querySelector(".q-box input");
  const clearSearch = document.querySelector(".q-clear");
  const sortSelect = document.querySelector(".sort select");
  const priceRange = document.querySelector("#max-price");
  const priceOutput = document.querySelector("#price-out");
  const activeChips = document.querySelector(".active-chips");
  const emptyPanel = results.querySelector("[data-panel='empty']");
  const resultsPanel = results.querySelector("[data-panel='results']");
  const loadingPanel = results.querySelector("[data-panel='loading']");
  const resultCount = document.querySelector(".showing b");
  const paginationCount = document.querySelector(".pager p");
  const initialSearch = new URLSearchParams(window.location.search).get("search");

  if (initialSearch && searchInput) searchInput.value = initialSearch;

  function selectedCheckboxLabels(group) {
    return [...group.querySelectorAll("input[type='checkbox']:checked")]
      .map(input => input.closest("label")?.innerText.trim() || "");
  }

  function matchesDepartment(card, selected) {
    if (!selected.length) return true;
    const text = card.innerText.toLowerCase();
    return selected.some(label => {
      const value = label.toLowerCase();
      if (value.includes("mechanical")) return /mechanical|marine|thermodynamics|fluid/.test(text);
      if (value.includes("electrical")) return /elect|circuit/.test(text);
      if (value.includes("civil")) return /civil|structural|materials/.test(text);
      if (value.includes("chemical")) return /chemical|petroleum|reservoir/.test(text);
      if (value.includes("marine")) return /marine|fluid/.test(text);
      return text.includes(value);
    });
  }

  function updatePriceLabel() {
    if (!priceRange || !priceOutput) return;
    priceOutput.textContent = money(priceRange.value);
    const percent = ((priceRange.value - priceRange.min) / (priceRange.max - priceRange.min)) * 100;
    priceRange.style.setProperty("--p", `${percent}%`);
  }

  function applyFilters() {
    const query = (searchInput?.value || "").trim().toLowerCase();
    const maxPrice = Number(priceRange?.value || Infinity);
    const departmentGroup = document.querySelector(".filters fieldset.f-group");
    const formatGroup = document.querySelectorAll(".filters fieldset.f-group")[2];
    const selectedDepartments = departmentGroup ? selectedCheckboxLabels(departmentGroup) : [];
    const selectedFormats = formatGroup ? selectedCheckboxLabels(formatGroup) : [];
    const verifiedOnly = document.querySelector(".verified-toggle input")?.checked || false;
    const selectedConditions = [...document.querySelectorAll(".cond-chips button[aria-pressed='true']")]
      .map(button => button.textContent.trim().toLowerCase());
    const selectedHub = document.querySelector('input[name="hub"]:checked')
      ?.closest("label")?.innerText.toLowerCase() || "";
    let visibleCards = [];

    cards.forEach(card => {
      const text = card.innerText.toLowerCase();
      const price = Number((card.querySelector(".buy strong")?.textContent || "").replace(/[^\d]/g, "")) || 0;
      const isVerified = Boolean(card.querySelector(".seller .vf"));
      const condition = card.querySelector(".cover .cond")?.textContent.trim().toLowerCase() || "";
      const hub = card.querySelector(".hub span")?.textContent.trim().toLowerCase() || "";

      const matches = (!query || text.includes(query)) &&
        price <= maxPrice &&
        (!verifiedOnly || isVerified) &&
        matchesDepartment(card, selectedDepartments) &&
        (!selectedFormats.length || selectedFormats.some(label => text.includes(label.toLowerCase().trim().split(" ")[0]))) &&
        (!selectedConditions.length || selectedConditions.includes(condition)) &&
        (!selectedHub || (
          (selectedHub.includes("central") && hub.includes("central")) ||
          (selectedHub.includes("quadrangle") && (hub.includes("quad") || hub.includes("engineering"))) ||
          (selectedHub.includes("sub") && hub.includes("sub"))
        ));

      card.hidden = !matches;
      if (matches) visibleCards.push(card);
    });

    const sortMode = sortSelect?.selectedIndex ?? 0;
    visibleCards.sort((a, b) => {
      const priceA = Number((a.querySelector(".buy strong")?.textContent || "").replace(/[^\d]/g, "")) || 0;
      const priceB = Number((b.querySelector(".buy strong")?.textContent || "").replace(/[^\d]/g, "")) || 0;
      if (sortMode === 1) return priceA - priceB;
      if (sortMode === 2) return priceB - priceA;
      if (sortMode === 3) return b.innerText.localeCompare(a.innerText);
      return 0;
    });

    visibleCards.forEach(card => resultsPanel.appendChild(card));
    if (resultCount) resultCount.textContent = visibleCards.length;
    if (paginationCount) paginationCount.innerHTML = `Showing <b>${visibleCards.length ? 1 : 0} – ${visibleCards.length}</b> of <b>${visibleCards.length}</b> sample materials`;

    if (emptyPanel) emptyPanel.hidden = visibleCards.length !== 0;
    if (resultsPanel) resultsPanel.hidden = visibleCards.length === 0;
    renderActiveChips();
  }

  function renderActiveChips() {
    if (!activeChips) return;
    activeChips.querySelectorAll("li[data-generated='true']").forEach(node => node.remove());

    const query = searchInput?.value.trim();
    if (query) addChip(`Search: ${query}`, () => {
      searchInput.value = "";
      applyFilters();
    });

    document.querySelectorAll(".levels button[aria-pressed='true'], .cond-chips button[aria-pressed='true']").forEach(button => {
      addChip(button.textContent.trim(), () => {
        button.setAttribute("aria-pressed", "false");
        applyFilters();
      });
    });
  }

  function addChip(label, onRemove) {
    const item = document.createElement("li");
    item.dataset.generated = "true";
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${label} ×`;
    button.addEventListener("click", onRemove);
    item.appendChild(button);
    const clearAll = activeChips.querySelector(".clear-all")?.closest("li");
    activeChips.insertBefore(item, clearAll || null);
  }

  function showPreviewState(state) {
    results.dataset.state = state;
    results.querySelectorAll("[data-panel]").forEach(panel => {
      panel.hidden = panel.dataset.panel !== state;
    });
    document.querySelectorAll(".segmented button").forEach(button => {
      const active = button.dataset.state === state;
      button.classList.toggle("on", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  document.querySelectorAll(".segmented button").forEach(button => {
    button.addEventListener("click", () => showPreviewState(button.dataset.state));
  });

  searchInput?.addEventListener("input", applyFilters);
  clearSearch?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    applyFilters();
    searchInput?.focus();
  });
  sortSelect?.addEventListener("change", applyFilters);
  priceRange?.addEventListener("input", () => {
    updatePriceLabel();
    applyFilters();
  });

  document.querySelectorAll(".levels button, .cond-chips button").forEach(button => {
    button.addEventListener("click", () => {
      const next = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(next));
      applyFilters();
    });
  });

  document.querySelectorAll(".filters input").forEach(input => {
    input.addEventListener("change", applyFilters);
  });

  document.querySelectorAll(".active-chips button:not(.clear-all)").forEach(button => {
    button.addEventListener("click", () => {
      button.closest("li")?.remove();
      applyFilters();
    });
  });

  function resetFilters() {
    document.querySelectorAll(".filters input[type='checkbox']").forEach(input => {
      input.checked = false;
    });
    document.querySelectorAll(".filters input[type='radio']").forEach((input, index) => {
      input.checked = index === 0;
    });
    document.querySelectorAll(".levels button, .cond-chips button").forEach(button => {
      button.setAttribute("aria-pressed", "false");
    });
    if (priceRange) priceRange.value = priceRange.max;
    if (searchInput) searchInput.value = "";
    updatePriceLabel();
    applyFilters();
  }

  document.querySelector(".reset")?.addEventListener("click", resetFilters);
  activeChips?.querySelector(".clear-all")?.addEventListener("click", resetFilters);
  emptyPanel?.querySelector("button")?.addEventListener("click", resetFilters);

  results.addEventListener("click", event => {
    const button = event.target.closest(".btn-req");
    if (!button) return;
    const card = button.closest(".book");
    if (!card) return;
    addCardToCart(card);
    const oldText = button.textContent.trim();
    button.textContent = "Added";
    button.disabled = true;
    window.setTimeout(() => {
      button.textContent = oldText;
      button.disabled = false;
    }, 900);
  });

  updatePriceLabel();
  updateCartCount();
  applyFilters();
  showPreviewState("results");
});
