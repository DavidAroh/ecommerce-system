(() => {
    "use strict";

    const STORAGE_KEY = "rsu.academic.cart.v1";
    const MAX_QTY = 10;
    const initialCartMarkup = document.querySelector(".grid")?.innerHTML || "";

    function getStaticCartQuantities() {
        const quantities = {};
        document.querySelectorAll(".item").forEach((item) => {
            const control = item.querySelector("[data-qty-inc], [data-qty-dec]");
            const id = control?.dataset.qtyInc || control?.dataset.qtyDec;
            const quantity = Number(item.querySelector(".q")?.textContent);
            if (id && Number.isInteger(quantity) && quantity > 0) quantities[id] = quantity;
        });
        return quantities;
    }

    function saveStaticCart(quantities, demoEmpty = false) {
        let fulfilment = { briggs: "collection", amadi: "collection", exchange: "collection" };
        try {
            const previous = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
            if (previous.fulfilment && typeof previous.fulfilment === "object") {
                fulfilment = { ...fulfilment, ...previous.fulfilment };
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ quantities, fulfilment, demoEmpty }));
        } catch {
            // Keep cart controls usable when browser storage is unavailable.
        }
    }

    function updateStaticCart() {
        const quantities = getStaticCartQuantities();
        let subtotal = 0;
        let totalBooks = 0;
        const cards = [...document.querySelectorAll(".left > .card")];

        document.querySelectorAll(".item").forEach((item) => {
            const control = item.querySelector("[data-qty-inc], [data-qty-dec]");
            const id = control?.dataset.qtyInc || control?.dataset.qtyDec;
            const book = CATALOG.find((entry) => entry.id === id);
            const quantity = quantities[id] || 0;
            if (!book || !quantity) return;
            const lineTotal = book.price * quantity;
            subtotal += lineTotal;
            totalBooks += quantity;
            const price = item.querySelector(".iprice b");
            if (price) price.textContent = formatNaira(lineTotal);
            item.querySelector('[data-qty-dec]')?.toggleAttribute("disabled", quantity <= 1);
            item.querySelector('[data-qty-inc]')?.toggleAttribute("disabled", quantity >= MAX_QTY);
        });

        cards.forEach((card, index) => {
            const cardTotal = [...card.querySelectorAll(".item")].reduce((sum, item) => {
                const control = item.querySelector("[data-qty-inc], [data-qty-dec]");
                const id = control?.dataset.qtyInc || control?.dataset.qtyDec;
                const book = CATALOG.find((entry) => entry.id === id);
                return sum + (book ? book.price * (quantities[id] || 0) : 0);
            }, 0);
            const subtotalNode = card.querySelector(".subt b");
            if (subtotalNode) subtotalNode.textContent = formatNaira(cardTotal);
            const orderLabel = card.querySelector(".order");
            if (orderLabel) orderLabel.textContent = `ORDER ${index + 1} OF ${cards.length}`;
        });

        const subtotalLabel = [...document.querySelectorAll(".fin .frow span")]
            .find((label) => label.textContent.startsWith("Subtotal"));
        if (subtotalLabel) subtotalLabel.textContent = `Subtotal (${totalBooks} ${totalBooks === 1 ? "book" : "books"}):`;
        const summarySubtotal = subtotalLabel?.parentElement.querySelector("b");
        if (summarySubtotal) summarySubtotal.textContent = formatNaira(subtotal);
        const payable = document.querySelector(".total .trow b");
        if (payable) payable.textContent = formatNaira(subtotal);

        const orders = cards.length;
        const bagCount = document.querySelector("[data-bag-count]");
        if (bagCount) bagCount.textContent = String(orders);
        const subtitle = document.querySelector(".titlerow p");
        if (subtitle) subtitle.textContent = `${totalBooks} learning ${totalBooks === 1 ? "material" : "materials"} awaiting peer & lecturer dispatch`;
        const checkout = document.getElementById("checkout-btn");
        if (checkout) {
            if (totalBooks === 0) checkout.setAttribute("aria-disabled", "true");
            else checkout.removeAttribute("aria-disabled");
            const label = checkout.querySelector(".cta-label");
            if (label) label.textContent = `Proceed to Escrow Checkout (${cards.length} ${cards.length === 1 ? "Order" : "Orders"})`;
        }
        const notice = document.querySelector(".notice");
        if (notice) notice.hidden = cards.length < 2;
        return { quantities, totalBooks };
    }

    function showStaticEmptyState(show, demo = false) {
        const grid = document.querySelector(".grid");
        const notice = document.querySelector(".notice");
        if (!grid) return;
        let empty = document.getElementById("static-cart-empty");
        if (!empty) {
            empty = document.createElement("section");
            empty.id = "static-cart-empty";
            empty.className = "empty-card";
            empty.innerHTML = `<div class="empty-icon" aria-hidden="true">🛍</div><h3>Your academic cart is empty</h3><p>${demo ? "The empty state demo is active." : "There are no books in your cart right now."} Restore the sample cart to continue.</p><div class="empty-actions"><button type="button" class="empty-btn primary" data-cart-restore>Restore Sample Cart</button></div>`;
            grid.parentNode.insertBefore(empty, grid);
        } else {
            const message = empty.querySelector("p");
            if (message) message.textContent = `${demo ? "The empty state demo is active." : "There are no books in your cart right now."} Restore the sample cart to continue.`;
        }
        empty.hidden = !show;
        grid.hidden = show;
        if (notice) notice.hidden = demo || document.querySelectorAll(".left > .card").length < 2;
    }

    function initializeStaticCart() {
        let stored = null;
        try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch {}
        if (stored && stored.quantities && typeof stored.quantities === "object") {
            document.querySelectorAll(".item").forEach((item) => {
                const control = item.querySelector("[data-qty-inc], [data-qty-dec]");
                const id = control?.dataset.qtyInc || control?.dataset.qtyDec;
                const quantity = Number(stored.quantities[id]);
                if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
                    item.remove();
                    return;
                }
                item.querySelector(".q").textContent = String(quantity);
            });
            document.querySelectorAll(".left > .card").forEach((card) => {
                if (!card.querySelector(".item")) card.remove();
            });
        }
        const { totalBooks } = updateStaticCart();
        const demo = Boolean(stored?.demoEmpty);
        showStaticEmptyState(demo || totalBooks === 0, demo);
        const button = document.getElementById("toggle-empty-demo");
        button?.classList.toggle("is-active", demo);
        button?.setAttribute("aria-pressed", String(demo));
        const textNode = [...(button?.childNodes || [])].find((node) => node.nodeType === Node.TEXT_NODE);
        if (textNode) textNode.textContent = demo ? "Exit Empty State Demo" : "Toggle Empty State Demo";
    }

    document.addEventListener("click", (event) => {
        const toggle = event.target.closest("#toggle-empty-demo");
        if (toggle) {
            event.preventDefault();
            let isDemo = false;
            try { isDemo = Boolean(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}").demoEmpty); } catch {}
            const nextDemo = !isDemo;
            const quantities = getStaticCartQuantities();
            saveStaticCart(quantities, nextDemo);
            showStaticEmptyState(nextDemo || Object.keys(quantities).length === 0, nextDemo);
            toggle.classList.toggle("is-active", nextDemo);
            toggle.setAttribute("aria-pressed", String(nextDemo));
            const textNode = [...toggle.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
            if (textNode) textNode.textContent = nextDemo ? "Exit Empty State Demo" : "Toggle Empty State Demo";
            return;
        }

        const checkout = event.target.closest("#checkout-btn");
        if (checkout && checkout.getAttribute("aria-disabled") === "true") {
            event.preventDefault();
            return;
        }

        const restore = event.target.closest("[data-cart-restore]");
        if (restore) {
            const grid = document.querySelector(".grid");
            if (!grid) return;
            grid.innerHTML = initialCartMarkup;
            const quantities = { "mech-304": 1, "law-211": 1, "law-302": 1 };
            saveStaticCart(quantities, false);
            updateStaticCart();
            showStaticEmptyState(false, false);
            const toggleButton = document.getElementById("toggle-empty-demo");
            toggleButton?.classList.remove("is-active");
            toggleButton?.setAttribute("aria-pressed", "false");
            const textNode = [...(toggleButton?.childNodes || [])].find((node) => node.nodeType === Node.TEXT_NODE);
            if (textNode) textNode.textContent = "Toggle Empty State Demo";
            return;
        }

        const removeButton = event.target.closest("[data-remove]");
        if (removeButton) {
            event.preventDefault();
            const row = removeButton.closest(".item");
            const card = row?.closest(".card");
            row?.remove();
            if (card && !card.querySelector(".item")) card.remove();
            const { quantities, totalBooks } = updateStaticCart();
            saveStaticCart(quantities, false);
            if (totalBooks === 0) showStaticEmptyState(true, false);
        }
    });

    // The cart page includes a static HTML fallback, so keep its quantity
    // controls working even when the dynamic cart renderer is unavailable.
    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-qty-inc], [data-qty-dec]");
        if (!button) return;

        const bookId = button.dataset.qtyInc || button.dataset.qtyDec;
        const book = CATALOG.find((item) => item.id === bookId);
        const item = button.closest(".item");
        const quantity = item?.querySelector(".q");
        if (!book || !item || !quantity) return;

        event.preventDefault();
        const current = Number(quantity.textContent) || 1;
        const next = button.hasAttribute("data-qty-inc")
            ? Math.min(MAX_QTY, current + 1)
            : Math.max(1, current - 1);
        if (next === current) return;

        quantity.textContent = String(next);
        item.querySelector('[data-qty-dec]')?.toggleAttribute("disabled", next <= 1);
        item.querySelector('[data-qty-inc]')?.toggleAttribute("disabled", next >= MAX_QTY);
        const itemTotal = book.price * next;
        const price = item.querySelector(".iprice b");
        if (price) price.textContent = formatNaira(itemTotal);

        const card = item.closest(".card");
        if (card) {
            const cardTotal = [...card.querySelectorAll(".item")].reduce((sum, row) => {
                const id = row.querySelector("[data-qty-inc], [data-qty-dec]")?.dataset.qtyInc
                    || row.querySelector("[data-qty-dec]")?.dataset.qtyDec;
                const rowBook = CATALOG.find((entry) => entry.id === id);
                return sum + (rowBook ? rowBook.price * (Number(row.querySelector(".q")?.textContent) || 1) : 0);
            }, 0);
            const orderTotal = card.querySelector(".subt b");
            if (orderTotal) orderTotal.textContent = formatNaira(cardTotal);
        }

        const quantities = {};
        document.querySelectorAll(".item").forEach((row) => {
            const rowButton = row.querySelector("[data-qty-inc], [data-qty-dec]");
            const id = rowButton?.dataset.qtyInc || rowButton?.dataset.qtyDec;
            if (id) quantities[id] = Number(row.querySelector(".q")?.textContent) || 1;
        });
        const subtotal = Object.entries(quantities).reduce((sum, [id, qty]) => {
            const rowBook = CATALOG.find((entry) => entry.id === id);
            return sum + (rowBook ? rowBook.price * qty : 0);
        }, 0);
        const subtotalLabel = [...document.querySelectorAll(".fin .frow span")]
            .find((label) => label.textContent.startsWith("Subtotal"));
        if (subtotalLabel) subtotalLabel.textContent = `Subtotal (${Object.values(quantities).reduce((sum, qty) => sum + qty, 0)} books):`;
        const summarySubtotal = subtotalLabel?.parentElement.querySelector("b");
        if (summarySubtotal) summarySubtotal.textContent = formatNaira(subtotal);
        const total = document.querySelector(".total .trow b");
        if (total) total.textContent = formatNaira(subtotal);

        try {
            saveStaticCart(quantities, false);
        } catch {
            // The visible cart remains usable if browser storage is unavailable.
        }
        updateStaticCart();
    });

    const SELLERS = {
        briggs: {
            id: "briggs",
            initials: "TB",
            name: "Dr. Tamuno Briggs",
            verified: true,
            department: "Dept. of Mechanical Engineering • Office: Eng Block C, RM 204",
            fulfilLabel: "FULFILMENT PROTOCOL (SELECT HANDOVER MODE)",
            c2Style: false,
            options: [
                {
                    id: "collection",
                    title: "Designated Campus Collection",
                    badge: "FREE",
                    isPlus: false,
                    fee: 0,
                    detail: "Central Library Annex Desk B",
                },
                {
                    id: "delivery",
                    title: "On-Campus Delivery",
                    badge: "+₦500",
                    isPlus: true,
                    fee: 500,
                    detail: "Direct to Faculty Quad / Hall of Residence",
                },
            ],
        },
        amadi: {
            id: "amadi",
            initials: "OA",
            name: "Dr. O. Amadi",
            verified: true,
            department: "Faculty of Law • Senior Reader in Public Jurisprudence",
            fulfilLabel: "FULFILMENT PROTOCOL (LECTURER DESIGNATED POLICY)",
            c2Style: true,
            options: [
                {
                    id: "collection",
                    title: "Designated Campus Collection",
                    badge: "FREE",
                    isPlus: false,
                    fee: 0,
                    detail: "Student Union Building (SUB) Ground Floor Peer Custody Counter",
                },
            ],
        },
        exchange: {
            id: "exchange",
            initials: "SX",
            name: "Student Book Exchange",
            verified: true,
            department: "Peer Campus Custody • Science & Engineering",
            fulfilLabel: "FULFILMENT PROTOCOL (PEER CUSTODY COUNTER)",
            c2Style: true,
            options: [
                {
                    id: "collection",
                    title: "Designated Campus Collection",
                    badge: "FREE",
                    isPlus: false,
                    fee: 0,
                    detail: "Student Union Building (SUB) Ground Floor Peer Custody Counter",
                },
            ],
        },
    };

    const CATALOG = [
        {
            id: "mech-304",
            sellerId: "briggs",
            title: "Applied Fluid Mechanics & Hydraulics (Sample)",
            course: "MECH 304",
            chips: [
                { text: "MECH 304" },
                { text: "6th Ed." },
                { text: "Paperback" },
                { text: "Used • Very Good" },
            ],
            isbn: "ISBN: 978-0132558921 • Seller Verified Condition (Minor pencil notes)",
            price: 8500,
            note: "Single copy allotment",
            image: "assets/books/applied-fluid-mechanics.png",
            alt: "Applied Fluid Mechanics & Hydraulics book cover",
        },
        {
            id: "law-211",
            sellerId: "amadi",
            title: "Nigerian Constitutional Law: Principles & Cases (Sample)",
            course: "LAW 211",
            chips: [
                { text: "LAW 211" },
                { text: "2nd Ed." },
                { text: "Hardcover" },
                { text: "New / Sealed", isNew: true },
            ],
            isbn: "ISBN: 978-978-842-109-1 • Direct Author Desk Edition",
            price: 12000,
            note: "Prescribed syllabus core",
            image: "assets/books/nigerian-constitutional-law.png",
            alt: "Nigerian Constitutional Law: Principles & Cases book cover",
        },
        {
            id: "law-302",
            sellerId: "amadi",
            title: "Commercial Law in Nigeria: Cases & Materials (Sample)",
            course: "LAW 302",
            chips: [
                { text: "LAW 302" },
                { text: "3rd Ed." },
                { text: "Paperback" },
                { text: "New", isNew: true },
            ],
            isbn: "ISBN: 978-978-501-778-4 • Official RSU Faculty Compendium",
            price: 5500,
            note: "Includes seminar digest",
            image: "assets/books/commercial-law-nigeria.png",
            alt: "Commercial Law in Nigeria: Cases & Materials book cover",
        },
        {
            id: "thermodynamics",
            sellerId: "briggs",
            title: "Thermodynamics: An Engineering Approach (Sample)",
            course: "ENG 201",
            chips: [
                { text: "ENG 201" },
                { text: "8th SI Ed." },
                { text: "Paperback" },
                { text: "Like New", isNew: true },
            ],
            isbn: "ISBN: 978-0073398174 • Yunus Çengel & Michael Boles",
            price: 7200,
            note: "Prescribed Faculty of Engineering text",
            image: "client/assets/books/catalog-01.jpg",
            alt: "Thermodynamics: An Engineering Approach book cover",
        },
        {
            id: "electric-circuits",
            sellerId: "exchange",
            title: "Fundamentals of Electric Circuits (Sample)",
            course: "EEE 205",
            chips: [
                { text: "EEE 205" },
                { text: "6th Ed." },
                { text: "Hardcover" },
                { text: "Good" },
            ],
            isbn: "ISBN: 978-0078028229 • C. Alexander & M. Sadiku",
            price: 5500,
            note: "Peer-verified clean copy",
            image: "client/assets/books/catalog-02.jpg",
            alt: "Fundamentals of Electric Circuits book cover",
        },
        {
            id: "fluid-fundamentals",
            sellerId: "briggs",
            title: "Fluid Mechanics: Fundamentals & Applications (Sample)",
            course: "MCE 202",
            chips: [
                { text: "MCE 202" },
                { text: "4th Ed." },
                { text: "Paperback" },
                { text: "New", isNew: true },
            ],
            isbn: "ISBN: 978-0073380322 • Yunus Çengel & John Cimbala",
            price: 8900,
            note: "Mechanical & Marine Engineering",
            image: "client/assets/books/catalog-03.jpg",
            alt: "Fluid Mechanics: Fundamentals & Applications book cover",
        },
        {
            id: "advanced-mathematics",
            sellerId: "exchange",
            title: "Advanced Engineering Mathematics (Sample)",
            course: "ENG 203",
            chips: [
                { text: "ENG 203" },
                { text: "10th Ed." },
                { text: "Hardcover" },
                { text: "Like New", isNew: true },
            ],
            isbn: "ISBN: 978-0470458365 • Erwin Kreyszig",
            price: 9500,
            note: "Core engineering maths",
            image: "client/assets/books/catalog-04.jpg",
            alt: "Advanced Engineering Mathematics book cover",
        },
        {
            id: "mechanics-materials",
            sellerId: "briggs",
            title: "Mechanics of Materials & Structural Analysis (Sample)",
            course: "CVE 204",
            chips: [
                { text: "CVE 204" },
                { text: "9th SI Ed." },
                { text: "Spiral Bound" },
                { text: "Good" },
            ],
            isbn: "ISBN: 978-0133254426 • R. C. Hibbeler",
            price: 4200,
            note: "Civil & Mechanical reserve",
            image: "client/assets/books/catalog-05.jpg",
            alt: "Mechanics of Materials & Structural Analysis book cover",
        },
        {
            id: "reservoir-properties",
            sellerId: "briggs",
            title: "Petroleum Reservoir Rock & Fluid Properties (Sample)",
            course: "PET 201",
            chips: [
                { text: "PET 201" },
                { text: "2nd Ed." },
                { text: "Paperback" },
                { text: "New", isNew: true },
            ],
            isbn: "ISBN: 978-1439876367 • Abhijit Y. Dandekar",
            price: 11800,
            note: "Petrochemical 300L syllabus",
            image: "client/assets/books/catalog-06.jpg",
            alt: "Petroleum Reservoir Rock & Fluid Properties book cover",
        },
        {
            id: "engineering-mathematics",
            sellerId: "briggs",
            title: "Introduction to Engineering Mathematics (Sample)",
            course: "ENG 201 / 202",
            chips: [
                { text: "ENG 201" },
                { text: "4th Ed." },
                { text: "Paperback" },
                { text: "Like New", isNew: true },
            ],
            isbn: "ISBN: 978-978-804-112-4 • Dr. E. B. Sample",
            price: 6500,
            note: "Includes worked tutorial sheets",
            image: "client/assets/books/featured-01.jpg",
            alt: "Introduction to Engineering Mathematics book cover",
        },
        {
            id: "organic-chemistry",
            sellerId: "exchange",
            title: "Fundamentals of Organic Chemistry (Sample)",
            course: "CHM 111 / 112",
            chips: [
                { text: "CHM 111" },
                { text: "5th Ed." },
                { text: "Paperback" },
                { text: "Good" },
            ],
            isbn: "ISBN: 978-978-401-220-1 • Faculty of Science",
            price: 4800,
            note: "100L foundational chemistry",
            image: "client/assets/books/featured-03.jpg",
            alt: "Fundamentals of Organic Chemistry book cover",
        },
        {
            id: "crop-production",
            sellerId: "exchange",
            title: "Principles of Crop Production & Agronomy (Sample)",
            course: "AGR 201 / 203",
            chips: [
                { text: "AGR 201" },
                { text: "1st Ed." },
                { text: "Spiral Bound" },
                { text: "New", isNew: true },
            ],
            isbn: "ISBN: 978-978-510-334-8 • Faculty of Science",
            price: 3500,
            note: "Lab & field manual included",
            image: "client/assets/books/featured-04.jpg",
            alt: "Principles of Crop Production & Agronomy book cover",
        },
    ];

    const DEFAULT_STATE = {
        quantities: {
            "mech-304": 1,
            "law-211": 1,
            "law-302": 1,
        },
        fulfilment: {
            briggs: "collection",
            amadi: "collection",
            exchange: "collection",
        },
        demoEmpty: false,
    };

    const dom = {
        bagBtn: document.getElementById("bag-btn"),
        bagCount: document.querySelector("[data-bag-count]"),
        subtitle: document.querySelector("[data-cart-subtitle]"),
        toggleEmptyBtn: document.getElementById("toggle-empty-demo"),
        notice: document.getElementById("multi-seller-notice"),
        sellerCount: document.querySelector("[data-seller-count]"),
        orderCount: document.querySelector("[data-order-count]"),
        grid: document.getElementById("cart-grid"),
        ordersList: document.getElementById("orders-list"),
        emptyState: document.getElementById("empty-state"),
        emptyStateMsg: document.getElementById("empty-state-msg"),
        restoreBtn: document.getElementById("restore-cart-btn"),
        subtotalLabel: document.querySelector("[data-subtotal-label]"),
        subtotalValue: document.querySelector("[data-subtotal-value]"),
        handlingValue: document.querySelector("[data-handling-value]"),
        handlingNote: document.querySelector("[data-handling-note]"),
        levyValue: document.querySelector("[data-levy-value]"),
        totalValue: document.querySelector("[data-total-value]"),
        invoiceNote: document.querySelector("[data-invoice-note]"),
        checkoutBtn: document.getElementById("checkout-btn"),
        checkoutLabel: document.querySelector("[data-checkout-label]"),
        continueBrowsing: document.getElementById("continue-browsing"),
        searchInput: document.getElementById("cart-search"),
        searchResults: document.getElementById("search-results"),
        modalBackdrop: document.getElementById("cart-modal"),
        modalTitle: document.getElementById("modal-title"),
        modalBody: document.getElementById("modal-body"),
        modalClose: document.getElementById("modal-close"),
        toast: document.getElementById("cart-toast"),
    };

    let state = loadState();
    let lastRemoved = null;
    let toastTimer = null;
    let highlightedItemId = null;

    initializeStaticCart();

    // This page uses static cart markup with delegated controls above; skip
    // the generated-cart renderer when its required container is not present.
    if (!dom.ordersList) return;

    function cloneDefaults() {
        return {
            quantities: { ...DEFAULT_STATE.quantities },
            fulfilment: { ...DEFAULT_STATE.fulfilment },
            demoEmpty: false,
        };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return cloneDefaults();
            const parsed = JSON.parse(raw);
            const next = cloneDefaults();

            if (parsed && typeof parsed.quantities === "object" && parsed.quantities !== null) {
                next.quantities = {};
                for (const book of CATALOG) {
                    const q = Number(parsed.quantities[book.id]);
                    if (Number.isInteger(q) && q >= 1 && q <= MAX_QTY) {
                        next.quantities[book.id] = q;
                    }
                }
            }

            if (parsed && typeof parsed.fulfilment === "object" && parsed.fulfilment !== null) {
                for (const sellerId of Object.keys(SELLERS)) {
                    const chosen = parsed.fulfilment[sellerId];
                    const valid = SELLERS[sellerId].options.some((opt) => opt.id === chosen);
                    if (valid) next.fulfilment[sellerId] = chosen;
                }
            }

            next.demoEmpty = Boolean(parsed && parsed.demoEmpty);
            return next;
        } catch {
            return cloneDefaults();
        }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {
            // Storage may be unavailable in restricted contexts; keep running in memory.
        }
    }

    function escapeHTML(value) {
        return String(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#39;");
    }

    function formatNaira(amount) {
        return `₦${Number(amount).toLocaleString("en-NG")}`;
    }

    function getActiveOrders() {
        if (state.demoEmpty) return [];
        const orders = [];
        for (const seller of Object.values(SELLERS)) {
            const items = CATALOG.filter(
                (book) => book.sellerId === seller.id && (state.quantities[book.id] || 0) > 0,
            ).map((book) => ({
                ...book,
                qty: state.quantities[book.id],
                lineTotal: book.price * state.quantities[book.id],
            }));

            if (!items.length) continue;

            const selectedOptId = state.fulfilment[seller.id] || seller.options[0].id;
            const selectedOpt =
                seller.options.find((opt) => opt.id === selectedOptId) || seller.options[0];
            const itemsSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

            orders.push({
                seller,
                items,
                selectedOpt,
                itemsSubtotal,
                orderTotal: itemsSubtotal + selectedOpt.fee,
            });
        }
        return orders;
    }

    function getSummary(orders) {
        const totalBooks = orders.reduce(
            (sum, order) => sum + order.items.reduce((s, item) => s + item.qty, 0),
            0,
        );
        const subtotal = orders.reduce((sum, order) => sum + order.itemsSubtotal, 0);
        const handling = orders.reduce((sum, order) => sum + order.selectedOpt.fee, 0);
        const levy = 0;
        const total = subtotal + handling + levy;
        return { totalBooks, subtotal, handling, levy, total };
    }

    function renderOrderCard(order, index, totalOrders) {
        const { seller, items, selectedOpt, itemsSubtotal } = order;
        const cardClasses = ["card"];
        if (seller.c2Style) cardClasses.push("c2");

        const optionsClasses = ["opts"];
        if (seller.options.length === 1) optionsClasses.push("one");

        const optionsMarkup = seller.options
            .map((opt) => {
                const isSelected = opt.id === selectedOpt.id;
                return `
                    <label class="opt${isSelected ? " selected" : ""}" data-seller-opt="${escapeHTML(seller.id)}" data-opt-id="${escapeHTML(opt.id)}" tabindex="0" role="radio" aria-checked="${isSelected ? "true" : "false"}">
                        <i class="radio${isSelected ? " on" : ""}" aria-hidden="true"></i>
                        <div>
                            <b>${escapeHTML(opt.title)} <em${opt.isPlus ? ' class="plus"' : ""}>${escapeHTML(opt.badge)}</em></b>
                            <span>${escapeHTML(opt.detail)}</span>
                        </div>
                    </label>
                `;
            })
            .join("");

        const itemsMarkup = items
            .map((item, itemIdx) => {
                const itemClasses = ["item"];
                if (seller.c2Style && itemIdx > 0) itemClasses.push("i2");
                if (highlightedItemId === item.id) itemClasses.push("is-highlighted");

                const chipsMarkup = item.chips
                    .map(
                        (chip) =>
                            `<span${chip.isNew ? ' class="new"' : ""}>${escapeHTML(chip.text)}</span>`,
                    )
                    .join("");

                const priceSubtext =
                    item.qty > 1
                        ? `${formatNaira(item.price)} each × ${item.qty}`
                        : item.note;

                return `
                    ${itemIdx > 0 ? "<hr>" : ""}
                    <div class="${itemClasses.join(" ")}" data-item-id="${escapeHTML(item.id)}">
                        <img class="cover" alt="${escapeHTML(item.alt)}" src="${escapeHTML(item.image)}">
                        <div class="imain">
                            <div class="chips">${chipsMarkup}</div>
                            <h4>${escapeHTML(item.title)}</h4>
                            <div class="isbn">${escapeHTML(item.isbn)}</div>
                            <div class="qty">
                                Qty:
                                <button type="button" class="qbtn" data-qty-dec="${escapeHTML(item.id)}" aria-label="Decrease quantity of ${escapeHTML(item.title)}"${item.qty <= 1 ? " disabled" : ""}>−</button>
                                <span class="q">${item.qty}</span>
                                <button type="button" class="qbtn" data-qty-inc="${escapeHTML(item.id)}" aria-label="Increase quantity of ${escapeHTML(item.title)}"${item.qty >= MAX_QTY ? " disabled" : ""}>+</button>
                                <button type="button" class="rm" data-remove="${escapeHTML(item.id)}" aria-label="Remove ${escapeHTML(item.title)}">🗑 Remove</button>
                            </div>
                        </div>
                        <div class="iprice"><b>${formatNaira(item.lineTotal)}</b><span>${escapeHTML(priceSubtext)}</span></div>
                    </div>
                `;
            })
            .join("");

        return `
            <section class="${cardClasses.join(" ")}" data-seller-card="${escapeHTML(seller.id)}">
                <div class="seller">
                    <div class="av">${escapeHTML(seller.initials)}</div>
                    <div class="sinfo">
                        <div class="sname">Seller: ${escapeHTML(seller.name)} ${seller.verified ? '<span class="ver">✓ Verified Lecturer</span>' : ""}</div>
                        <div class="sdept">${escapeHTML(seller.department)}</div>
                    </div>
                    <span class="order">ORDER ${index + 1} OF ${totalOrders}</span>
                </div>

                <div class="fulfil">
                    <div class="flabel">${escapeHTML(seller.fulfilLabel)}</div>
                    <div class="${optionsClasses.join(" ")}" role="radiogroup" aria-label="Fulfilment protocol for ${escapeHTML(seller.name)}">
                        ${optionsMarkup}
                    </div>
                </div>

                ${itemsMarkup}

                <div class="subt"><span>Subtotal for Order ${index + 1} (${escapeHTML(seller.name)}):</span><b>${formatNaira(itemsSubtotal)}</b></div>
            </section>
        `;
    }

    function render() {
        const orders = getActiveOrders();
        const summary = getSummary(orders);
        const isEmpty = orders.length === 0;

        dom.toggleEmptyBtn.classList.toggle("is-active", state.demoEmpty);
        dom.toggleEmptyBtn.setAttribute("aria-pressed", state.demoEmpty ? "true" : "false");
        dom.toggleEmptyBtn.textContent = state.demoEmpty
            ? "Exit Empty State Demo"
            : "Toggle Empty State Demo";

        dom.bagCount.textContent = String(orders.length);

        const materialWord = summary.totalBooks === 1 ? "material" : "materials";
        dom.subtitle.textContent = `${summary.totalBooks} learning ${materialWord} awaiting peer & lecturer dispatch`;

        const showMultiSeller = orders.length > 1;
        dom.notice.hidden = !showMultiSeller;
        if (showMultiSeller) {
            dom.sellerCount.textContent = `${orders.length} different sellers`;
            dom.orderCount.textContent = `${orders.length} separate seller orders`;
        }

        dom.grid.hidden = isEmpty;
        dom.emptyState.hidden = !isEmpty;

        if (isEmpty) {
            dom.emptyStateMsg.textContent = state.demoEmpty
                ? "Empty state demo mode is active. Restore the sample cart or browse course materials to repopulate your academic orders."
                : "All items have been removed from your cart. Restore the sample cart or browse course materials to add books back.";
            dom.ordersList.innerHTML = "";
            return;
        }

        dom.ordersList.innerHTML = orders
            .map((order, idx) => renderOrderCard(order, idx, orders.length))
            .join("");

        const bookWord = summary.totalBooks === 1 ? "book" : "books";
        dom.subtotalLabel.textContent = `Subtotal (${summary.totalBooks} ${bookWord}):`;
        dom.subtotalValue.textContent = formatNaira(summary.subtotal);

        dom.handlingValue.textContent = formatNaira(summary.handling);
        dom.handlingValue.classList.toggle("g", summary.handling === 0);

        const deliveryOrders = orders.filter((o) => o.selectedOpt.fee > 0).length;
        if (deliveryOrders === 0) {
            dom.handlingNote.textContent =
                orders.length > 1
                    ? "Campus Collection chosen for both"
                    : "Campus Collection chosen";
        } else {
            dom.handlingNote.textContent = `On-Campus Delivery selected for ${deliveryOrders} ${deliveryOrders === 1 ? "order" : "orders"}`;
        }

        dom.levyValue.textContent = formatNaira(summary.levy);
        dom.totalValue.textContent = formatNaira(summary.total);

        dom.invoiceNote.textContent =
            orders.length === 1
                ? "Generates 1 escrow payment invoice"
                : `Generates ${orders.length} distinct payment invoices`;

        dom.checkoutLabel.textContent = `Proceed to Escrow Checkout (${orders.length} ${orders.length === 1 ? "Order" : "Orders"})`;
    }

    function showToast(message, options = {}) {
        clearTimeout(toastTimer);
        dom.toast.innerHTML = "";

        const text = document.createElement("span");
        text.textContent = message;
        dom.toast.appendChild(text);

        if (options.undo) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = "Undo";
            btn.addEventListener("click", () => {
                options.undo();
                hideToast();
            });
            dom.toast.appendChild(btn);
        }

        dom.toast.hidden = false;
        toastTimer = setTimeout(hideToast, options.undo ? 6000 : 3200);
    }

    function hideToast() {
        clearTimeout(toastTimer);
        dom.toast.hidden = true;
    }

    function openModal(title, bodyHTML) {
        dom.modalTitle.textContent = title;
        dom.modalBody.innerHTML = bodyHTML;
        dom.modalBackdrop.hidden = false;
        dom.modalClose.focus();
    }

    function closeModal() {
        dom.modalBackdrop.hidden = true;
        dom.modalBody.innerHTML = "";
    }

    function generateToken(seed) {
        let hash = 0;
        for (let i = 0; i < seed.length; i += 1) {
            hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
        }
        return String(1000 + hash);
    }

    function openCheckoutModal() {
        const orders = getActiveOrders();
        if (!orders.length) return;
        const summary = getSummary(orders);
        const sessionStamp = Date.now().toString(36).toUpperCase().slice(-5);

        const orderBlocks = orders
            .map((order, idx) => {
                const ref = `RSU-${order.seller.initials}-${sessionStamp}${idx + 1}`;
                const token = generateToken(ref);
                const itemsHTML = order.items
                    .map(
                        (item) => `
                        <div class="modal-item-row">
                            <span>${escapeHTML(item.course)} · ${escapeHTML(item.title)} (×${item.qty})</span>
                            <b>${formatNaira(item.lineTotal)}</b>
                        </div>
                    `,
                    )
                    .join("");

                return `
                    <div class="modal-order">
                        <div class="modal-order-top">
                            <strong>Order ${idx + 1} of ${orders.length} — ${escapeHTML(order.seller.name)}</strong>
                            <span class="modal-badge">${formatNaira(order.orderTotal)}</span>
                        </div>
                        <div class="modal-meta">
                            <div><b>Handover:</b> ${escapeHTML(order.selectedOpt.title)} (${escapeHTML(order.selectedOpt.badge)})</div>
                            <div><b>Location:</b> ${escapeHTML(order.selectedOpt.detail)}</div>
                        </div>
                        <div class="modal-items">${itemsHTML}</div>
                        <div class="modal-ref">
                            <span>Transfer Ref: <b>${escapeHTML(ref)}</b></span>
                            <span>4-Digit Escrow Code: <b>${escapeHTML(token)}</b></span>
                        </div>
                    </div>
                `;
            })
            .join("");

        openModal(
            `Escrow Checkout Preview (${orders.length} ${orders.length === 1 ? "Order" : "Orders"})`,
            `
                <p class="modal-meta" style="margin-bottom:14px;">
                    Frontend preview only — review your split seller allocations, campus handover locations, and generated collection references.
                </p>
                ${orderBlocks}
                <div class="modal-total">
                    <span>Total Payable Across ${orders.length} ${orders.length === 1 ? "Order" : "Orders"}</span>
                    <strong>${formatNaira(summary.total)}</strong>
                </div>
                <div class="modal-actions">
                    <button type="button" class="empty-btn secondary" data-modal-dismiss>Back to Cart</button>
                    <a class="empty-btn secondary" style="text-decoration:none" href="checkout.html">Open Checkout Page</a>
                    <button type="button" class="empty-btn primary" data-confirm-demo>Confirm Demo Escrow Order</button>
                </div>
            `,
        );
    }

    function openBrowseModal() {
        const cards = CATALOG.map((book) => {
            const seller = SELLERS[book.sellerId];
            const inCartQty = state.demoEmpty ? 0 : state.quantities[book.id] || 0;
            return `
                <div class="browse-card">
                    <img src="${escapeHTML(book.image)}" alt="${escapeHTML(book.alt)}">
                    <div class="browse-info">
                        <strong>${escapeHTML(book.title)}</strong>
                        <span>${escapeHTML(book.course)} • ${escapeHTML(seller.name)} • <b>${formatNaira(book.price)}</b>${inCartQty > 0 ? ` • In cart: ${inCartQty}` : ""}</span>
                    </div>
                    <button type="button" class="browse-add" data-add-book="${escapeHTML(book.id)}">
                        ${inCartQty > 0 ? "+1 Copy" : "Add to Cart"}
                    </button>
                </div>
            `;
        }).join("");

        openModal(
            "Course Materials Catalogue (Sample)",
            `
                <p class="modal-meta" style="margin-bottom:16px;">
                    Add or top up prescribed RSU textbooks in your academic cart.
                </p>
                ${cards}
            `,
        );
    }

    function renderSearchResults(query) {
        const raw = query.trim();
        const normalizeSearchText = (value) =>
            value
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, " ")
                .trim();
        const norm = normalizeSearchText(raw);
        const queryTerms = norm.split(/\s+/).filter(Boolean);

        const matchesTerm = (haystack, term) => {
            const words = haystack.split(/\s+/);
            return haystack.includes(term) || words.some((word) => word.startsWith(term));
        };

        const matches = !norm
            ? CATALOG.slice(0, 6)
            : CATALOG.filter((book) => {
                  const seller = SELLERS[book.sellerId];
                  const haystack = normalizeSearchText([
                      book.title,
                      book.course,
                      book.isbn,
                      seller.name,
                      seller.department,
                  ].join(" "));
                  return queryTerms.every((term) => matchesTerm(haystack, term));
              });

        if (!matches.length) {
            dom.searchResults.innerHTML = `<div class="search-empty">No sample books matched "${escapeHTML(raw)}". Try MECH 304, ENG 201, EEE 205, LAW 211, or CHM 111.</div>`;
            dom.searchResults.hidden = false;
            return;
        }

        const headerTitle = norm
            ? `Matching Textbooks (${matches.length})`
            : "Recommended RSU Textbooks";

        dom.searchResults.innerHTML =
            `<div class="search-title">${escapeHTML(headerTitle)}</div>` +
            matches
                .slice(0, 8)
                .map((book) => {
                    const seller = SELLERS[book.sellerId];
                    const qty = state.demoEmpty ? 0 : state.quantities[book.id] || 0;
                    const badgeClass = qty > 0 ? "" : ' class="add"';
                    const actionLabel = qty > 0 ? `In cart (${qty}) • Locate` : "+ Add to cart";
                    return `
                        <button type="button" class="search-row" data-search-pick="${escapeHTML(book.id)}">
                            <div class="search-row-left">
                                <img class="search-thumb" src="${escapeHTML(book.image)}" alt="">
                                <div>
                                    <strong>${escapeHTML(book.course)} — ${escapeHTML(book.title)}</strong>
                                    <span>${escapeHTML(seller.name)} • ${formatNaira(book.price)}</span>
                                </div>
                            </div>
                            <em${badgeClass}>${escapeHTML(actionLabel)}</em>
                        </button>
                    `;
                })
                .join("");
        dom.searchResults.hidden = false;
    }

    function addBookToCart(bookId) {
        const book = CATALOG.find((b) => b.id === bookId);
        if (!book) return;
        state.demoEmpty = false;
        const current = state.quantities[bookId] || 0;
        if (current >= MAX_QTY) {
            showToast(`Maximum quantity (${MAX_QTY}) reached for ${book.course}.`);
            return;
        }
        state.quantities[bookId] = current + 1;
        saveState();
        render();
        showToast(`Added "${book.title}" to cart.`);
    }

    function restoreDefaultCart() {
        state = cloneDefaults();
        saveState();
        render();
        showToast("Sample academic cart restored.");
    }

    // Event delegation for dynamic order cards (fulfilment, qty, remove)
    dom.ordersList.addEventListener("click", (event) => {
        const optEl = event.target.closest("[data-seller-opt]");
        if (optEl) {
            const sellerId = optEl.dataset.sellerOpt;
            const optId = optEl.dataset.optId;
            if (state.fulfilment[sellerId] !== optId) {
                state.fulfilment[sellerId] = optId;
                saveState();
                render();
            }
            return;
        }

        const decBtn = event.target.closest("[data-qty-dec]");
        if (decBtn) {
            const bookId = decBtn.dataset.qtyDec;
            const current = state.quantities[bookId] || 1;
            if (current > 1) {
                state.quantities[bookId] = current - 1;
                saveState();
                render();
                dom.ordersList
                    .querySelector(`[data-qty-dec="${bookId}"]`)
                    ?.focus({ preventScroll: true });
            }
            return;
        }

        const incBtn = event.target.closest("[data-qty-inc]");
        if (incBtn) {
            const bookId = incBtn.dataset.qtyInc;
            const current = state.quantities[bookId] || 1;
            if (current < MAX_QTY) {
                state.quantities[bookId] = current + 1;
                saveState();
                render();
                dom.ordersList
                    .querySelector(`[data-qty-inc="${bookId}"]`)
                    ?.focus({ preventScroll: true });
            }
            return;
        }

        const removeBtn = event.target.closest("[data-remove]");
        if (removeBtn) {
            const bookId = removeBtn.dataset.remove;
            const book = CATALOG.find((b) => b.id === bookId);
            const prevQty = state.quantities[bookId] || 1;
            lastRemoved = { bookId, qty: prevQty };
            delete state.quantities[bookId];
            saveState();
            render();
            showToast(`Removed ${book ? book.course : "book"} from cart.`, {
                undo: () => {
                    if (!lastRemoved) return;
                    state.demoEmpty = false;
                    state.quantities[lastRemoved.bookId] = lastRemoved.qty;
                    lastRemoved = null;
                    saveState();
                    render();
                },
            });
        }
    });

    // Keyboard support for fulfilment radio cards
    dom.ordersList.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const optEl = event.target.closest("[data-seller-opt]");
        if (!optEl) return;
        event.preventDefault();
        optEl.click();
    });

    dom.toggleEmptyBtn.addEventListener("click", () => {
        state.demoEmpty = !state.demoEmpty;
        saveState();
        render();
    });

    dom.restoreBtn.addEventListener("click", restoreDefaultCart);
    dom.checkoutBtn.addEventListener("click", openCheckoutModal);
    dom.continueBrowsing.addEventListener("click", openBrowseModal);

    dom.bagBtn.addEventListener("click", () => {
        const target = state.demoEmpty || getActiveOrders().length === 0 ? dom.emptyState : dom.grid;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.addEventListener("click", (event) => {
        const browseTrigger = event.target.closest('[data-action="open-browse"]');
        if (browseTrigger) {
            event.preventDefault();
            openBrowseModal();
            return;
        }

        const sellTrigger = event.target.closest('[data-action="sell-info"]');
        if (sellTrigger) {
            event.preventDefault();
            openModal(
                "Sell Academic Materials",
                `<p class="modal-meta">Lecturer and peer listings are verified through your RSU Faculty Portal before appearing in the campus marketplace.</p>
                 <div class="modal-actions"><button type="button" class="empty-btn primary" data-modal-dismiss>Got it</button></div>`,
            );
            return;
        }

        if (!event.target.closest(".search-wrap")) {
            dom.searchResults.hidden = true;
        }
    });

    dom.searchInput.addEventListener("input", (event) => {
        renderSearchResults(event.target.value);
    });

    dom.searchInput.addEventListener("focus", (event) => {
        renderSearchResults(event.target.value);
    });

    dom.searchResults.addEventListener("click", (event) => {
        const row = event.target.closest("[data-search-pick]");
        if (!row) return;
        const bookId = row.dataset.searchPick;
        const inCart = !state.demoEmpty && (state.quantities[bookId] || 0) > 0;
        dom.searchResults.hidden = true;
        dom.searchInput.value = "";

        if (!inCart) {
            addBookToCart(bookId);
        }

        highlightedItemId = bookId;
        render();
        const itemEl = dom.ordersList.querySelector(`[data-item-id="${bookId}"]`);
        itemEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
            if (highlightedItemId === bookId) {
                highlightedItemId = null;
                dom.ordersList
                    .querySelector(`[data-item-id="${bookId}"]`)
                    ?.classList.remove("is-highlighted");
            }
        }, 1800);
    });

    dom.modalClose.addEventListener("click", closeModal);
    dom.modalBackdrop.addEventListener("click", (event) => {
        if (event.target === dom.modalBackdrop || event.target.closest("[data-modal-dismiss]")) {
            closeModal();
            return;
        }

        const addBtn = event.target.closest("[data-add-book]");
        if (addBtn) {
            addBookToCart(addBtn.dataset.addBook);
            openBrowseModal();
            return;
        }

        if (event.target.closest("[data-confirm-demo]")) {
            const orders = getActiveOrders();
            const summary = getSummary(orders);
            dom.modalTitle.textContent = "Escrow Allocation Created (Demo)";
            dom.modalBody.innerHTML = `
                <div class="modal-order">
                    <div class="modal-order-top">
                        <strong>${orders.length} Seller ${orders.length === 1 ? "Order" : "Orders"} Reserved in Demo Mode</strong>
                        <span class="modal-badge">${formatNaira(summary.total)}</span>
                    </div>
                    <p class="modal-meta">
                        No real payment was initiated. Your collection tokens and transfer references are ready for this frontend preview.
                    </p>
                </div>
                <div class="modal-actions">
                    <button type="button" class="empty-btn secondary" data-modal-dismiss>Close</button>
                    <button type="button" class="empty-btn primary" data-reset-after-demo>Restore Sample Cart</button>
                </div>
            `;
            return;
        }

        if (event.target.closest("[data-reset-after-demo]")) {
            closeModal();
            restoreDefaultCart();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (!dom.modalBackdrop.hidden) closeModal();
            if (!dom.searchResults.hidden) dom.searchResults.hidden = true;
        }
    });

    render();
})();
