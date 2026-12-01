(() => {
    "use strict";

    const CART_STORAGE_KEY = "rsu.academic.cart.v1";
    const CHECKOUT_STORAGE_KEY = "rsu.academic.checkout.v1";
    const MAX_QTY = 10;

    const SELLERS = {
        briggs: {
            id: "briggs",
            name: "Dr. Tamuno Briggs",
            department: "Dept. of Mechanical Engineering",
            defaultHub: "Central Library Annex",
        },
        amadi: {
            id: "amadi",
            name: "Dr. O. Amadi",
            department: "Faculty of Law",
            defaultHub: "SUB Ground Floor Desk",
        },
        exchange: {
            id: "exchange",
            name: "Student Book Exchange",
            department: "Peer Campus Custody • Science & Engineering",
            defaultHub: "SUB Ground Floor Desk",
        },
    };

    const CATALOG = [
        {
            id: "mech-304",
            sellerId: "briggs",
            title: "Applied Fluid Mechanics & Hydraulics",
            course: "MECH 304",
            chips: [{ text: "6th Edition" }, { text: "Excellent / Annotated" }],
            price: 8500,
            fallbackImage: "assets/books/applied-fluid-mechanics.png",
        },
        {
            id: "law-211",
            sellerId: "amadi",
            title: "Nigerian Constitutional Law: Principles & Cases",
            course: "LAW 211",
            chips: [{ text: "Revised Edition" }, { text: "Pristine Condition" }],
            price: 12000,
            fallbackImage: "assets/books/nigerian-constitutional-law.png",
        },
        {
            id: "law-302",
            sellerId: "amadi",
            title: "Commercial Law in Nigeria (Monograph)",
            course: "LAW 302",
            chips: [{ text: "Current Term" }, { text: "Unmarked", muted: true }],
            price: 5500,
            fallbackImage: "assets/books/commercial-law-nigeria.png",
        },
        {
            id: "thermodynamics",
            sellerId: "briggs",
            title: "Thermodynamics: An Engineering Approach",
            course: "ENG 201",
            chips: [{ text: "8th SI Edition" }, { text: "Like New" }],
            price: 7200,
            fallbackImage: "client/assets/books/catalog-01.jpg",
        },
        {
            id: "electric-circuits",
            sellerId: "exchange",
            title: "Fundamentals of Electric Circuits",
            course: "EEE 205",
            chips: [{ text: "6th Edition" }, { text: "Good", muted: true }],
            price: 5500,
            fallbackImage: "client/assets/books/catalog-02.jpg",
        },
        {
            id: "fluid-fundamentals",
            sellerId: "briggs",
            title: "Fluid Mechanics: Fundamentals & Applications",
            course: "MCE 202",
            chips: [{ text: "4th Edition" }, { text: "New" }],
            price: 8900,
            fallbackImage: "client/assets/books/catalog-03.jpg",
        },
        {
            id: "advanced-mathematics",
            sellerId: "exchange",
            title: "Advanced Engineering Mathematics",
            course: "ENG 203",
            chips: [{ text: "10th Global Ed." }, { text: "Like New" }],
            price: 9500,
            fallbackImage: "client/assets/books/catalog-04.jpg",
        },
        {
            id: "mechanics-materials",
            sellerId: "briggs",
            title: "Mechanics of Materials & Structural Analysis",
            course: "CVE 204",
            chips: [{ text: "9th SI Edition" }, { text: "Good", muted: true }],
            price: 4200,
            fallbackImage: "client/assets/books/catalog-05.jpg",
        },
        {
            id: "reservoir-properties",
            sellerId: "briggs",
            title: "Petroleum Reservoir Rock & Fluid Properties",
            course: "PET 201",
            chips: [{ text: "2nd Edition" }, { text: "New" }],
            price: 11800,
            fallbackImage: "client/assets/books/catalog-06.jpg",
        },
        {
            id: "engineering-mathematics",
            sellerId: "briggs",
            title: "Introduction to Engineering Mathematics",
            course: "ENG 201 / 202",
            chips: [{ text: "4th Edition" }, { text: "Like New" }],
            price: 6500,
            fallbackImage: "client/assets/books/featured-01.jpg",
        },
        {
            id: "organic-chemistry",
            sellerId: "exchange",
            title: "Fundamentals of Organic Chemistry",
            course: "CHM 111 / 112",
            chips: [{ text: "5th Edition" }, { text: "Good", muted: true }],
            price: 4800,
            fallbackImage: "client/assets/books/featured-03.jpg",
        },
        {
            id: "crop-production",
            sellerId: "exchange",
            title: "Principles of Crop Production & Agronomy",
            course: "AGR 201 / 203",
            chips: [{ text: "1st Edition" }, { text: "New" }],
            price: 3500,
            fallbackImage: "client/assets/books/featured-04.jpg",
        },
    ];

    const HUBS = {
        library: {
            id: "library",
            shortName: "Central Library Annex",
            fullName: "Central Library Annex Desk B (Main Campus)",
            hours: "Monday – Friday, 9:00 AM – 4:00 PM • Desk In-Charge: Comrade Ezekiel",
        },
        sub: {
            id: "sub",
            shortName: "SUB Ground Floor Desk",
            fullName: "Student Union Building (SUB) Ground Floor Peer Custody Desk",
            hours: "Monday – Saturday, 8:30 AM – 5:00 PM • Lockers & Escrow Counter",
        },
    };

    const DEFAULT_CHECKOUT = {
        contact: {
            name: "Tariere Amapakabo",
            matric: "DE.2021/4982",
            phone: "0803 456 7890",
            faculty: "Engineering (300 L)",
        },
        fulfilMode: "hub",
        hubId: "library",
        deliveryLocation: "Faculty of Engineering Quad (Common Lounge)",
        deliveryNote: "",
        payMode: "transfer",
        gatewayChannel: "Paystack Campus Escrow",
        activeStep: 2,
        placed: false,
    };

    // Preserve the embedded icons and thumbnails already present in checkout.html
    const domAssets = captureDomAssets();

    const dom = {
        bagCount: document.querySelector("[data-bag-count]"),
        crumbCart: document.querySelector("[data-crumb-cart]"),
        stepsWrap: document.getElementById("checkout-steps"),
        sectionContact: document.getElementById("section-contact"),
        sectionFulfilment: document.getElementById("section-fulfilment"),
        sectionPayment: document.getElementById("section-payment"),
        editContactBtn: document.getElementById("edit-contact-btn"),
        cancelContactBtn: document.getElementById("cancel-contact-btn"),
        contactDisplay: document.getElementById("contact-display"),
        contactForm: document.getElementById("contact-form"),
        contactError: document.getElementById("contact-error"),
        contactName: document.querySelector("[data-contact-name]"),
        contactMatricPhone: document.querySelector("[data-contact-matric-phone]"),
        contactFaculty: document.querySelector("[data-contact-faculty]"),
        fulfilOptions: document.querySelectorAll("[data-fulfil-mode]"),
        hubOptions: document.querySelectorAll("[data-hub-id]"),
        deliveryExtra: document.getElementById("delivery-extra"),
        deliveryLocation: document.getElementById("delivery-location"),
        deliveryNote: document.getElementById("delivery-note"),
        payOptions: document.querySelectorAll("[data-pay-mode]"),
        gatewayExtra: document.getElementById("gateway-extra"),
        gatewayChannel: document.getElementById("gateway-channel"),
        sellerBadge: document.querySelector("[data-seller-badge]"),
        summaryNotice: document.querySelector("[data-summary-notice]"),
        summarySellers: document.getElementById("summary-sellers"),
        subtotalLabel: document.querySelector("[data-subtotal-label]"),
        subtotalValue: document.querySelector("[data-subtotal-value]"),
        feeLabel: document.querySelector("[data-fee-label]"),
        feeValue: document.querySelector("[data-fee-value]"),
        feeInfoBtn: document.getElementById("fee-info-btn"),
        totalValue: document.querySelector("[data-total-value]"),
        placeOrderBtn: document.getElementById("place-order-btn"),
        placeOrderLabel: document.querySelector("[data-place-order-label]"),
        protCopy: document.querySelector("[data-prot-copy]"),
        searchInput: document.getElementById("checkout-search"),
        searchResults: document.getElementById("checkout-search-results"),
        profileBtn: document.getElementById("profile-btn"),
        modalBackdrop: document.getElementById("checkout-modal"),
        modalTitle: document.getElementById("checkout-modal-title"),
        modalBody: document.getElementById("checkout-modal-body"),
        modalClose: document.getElementById("checkout-modal-close"),
        toast: document.getElementById("checkout-toast"),
    };

    let checkoutState = loadCheckoutState();
    let cartItems = loadCartQuantities();
    let toastTimer = null;
    let highlightedSellerId = null;

    function captureDomAssets() {
        const sellerImg = document.querySelector(".sell .sh img")?.getAttribute("src") || "";
        const hubImg = document.querySelector(".sell .fh img")?.getAttribute("src") || "";
        const bookThumbs = {};
        const thumbImgs = document.querySelectorAll(".sell .bk .th img");
        ["mech-304", "law-211", "law-302"].forEach((id, idx) => {
            if (thumbImgs[idx]?.getAttribute("src")) {
                bookThumbs[id] = thumbImgs[idx].getAttribute("src");
            }
        });
        return { sellerImg, hubImg, bookThumbs };
    }

    function cloneDefaults() {
        return {
            contact: { ...DEFAULT_CHECKOUT.contact },
            fulfilMode: DEFAULT_CHECKOUT.fulfilMode,
            hubId: DEFAULT_CHECKOUT.hubId,
            deliveryLocation: DEFAULT_CHECKOUT.deliveryLocation,
            deliveryNote: DEFAULT_CHECKOUT.deliveryNote,
            payMode: DEFAULT_CHECKOUT.payMode,
            gatewayChannel: DEFAULT_CHECKOUT.gatewayChannel,
            activeStep: DEFAULT_CHECKOUT.activeStep,
            placed: false,
        };
    }

    function loadCartQuantities() {
        const fallback = { "mech-304": 1, "law-211": 1, "law-302": 1 };
        try {
            const raw = localStorage.getItem(CART_STORAGE_KEY);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            if (!parsed) return fallback;
            if (parsed.demoEmpty) return {};
            if (typeof parsed.quantities !== "object" || parsed.quantities === null) {
                return fallback;
            }
            const next = {};
            for (const book of CATALOG) {
                const q = Number(parsed.quantities[book.id]);
                if (Number.isInteger(q) && q >= 1 && q <= MAX_QTY) next[book.id] = q;
            }
            return next;
        } catch {
            return fallback;
        }
    }

    function syncCartStorage() {
        try {
            const raw = localStorage.getItem(CART_STORAGE_KEY);
            const existing = raw ? JSON.parse(raw) : {};
            const nextCart = {
                quantities: { ...cartItems },
                fulfilment:
                    existing && typeof existing.fulfilment === "object" && existing.fulfilment
                        ? existing.fulfilment
                        : { briggs: "collection", amadi: "collection", exchange: "collection" },
                demoEmpty: false,
            };
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextCart));
        } catch {
            // Ignore storage errors
        }
    }

    function loadCheckoutState() {
        const next = cloneDefaults();
        try {
            const raw = localStorage.getItem(CHECKOUT_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.contact === "object" && parsed.contact !== null) {
                    if (typeof parsed.contact.name === "string" && parsed.contact.name.trim()) {
                        next.contact.name = parsed.contact.name.trim();
                    }
                    if (typeof parsed.contact.matric === "string" && parsed.contact.matric.trim()) {
                        next.contact.matric = parsed.contact.matric.trim();
                    }
                    if (typeof parsed.contact.phone === "string" && parsed.contact.phone.trim()) {
                        next.contact.phone = parsed.contact.phone.trim();
                    }
                    if (typeof parsed.contact.faculty === "string" && parsed.contact.faculty.trim()) {
                        next.contact.faculty = parsed.contact.faculty.trim();
                    }
                }
                if (parsed?.fulfilMode === "hub" || parsed?.fulfilMode === "delivery") {
                    next.fulfilMode = parsed.fulfilMode;
                }
                if (parsed?.hubId && HUBS[parsed.hubId]) {
                    next.hubId = parsed.hubId;
                }
                if (typeof parsed?.deliveryLocation === "string" && parsed.deliveryLocation.trim()) {
                    next.deliveryLocation = parsed.deliveryLocation.trim();
                }
                if (typeof parsed?.deliveryNote === "string") {
                    next.deliveryNote = parsed.deliveryNote;
                }
                if (parsed?.payMode === "transfer" || parsed?.payMode === "card") {
                    next.payMode = parsed.payMode;
                }
                if (typeof parsed?.gatewayChannel === "string" && parsed.gatewayChannel.trim()) {
                    next.gatewayChannel = parsed.gatewayChannel.trim();
                }
                if ([1, 2, 3, 4].includes(parsed?.activeStep)) {
                    next.activeStep = parsed.activeStep;
                }
                next.placed = Boolean(parsed?.placed);
                return next;
            }

            // Inherit fulfilment choice from cart.html if user has not customized checkout yet
            const cartRaw = localStorage.getItem(CART_STORAGE_KEY);
            if (cartRaw) {
                const cartParsed = JSON.parse(cartRaw);
                if (cartParsed?.fulfilment?.briggs === "delivery") {
                    next.fulfilMode = "delivery";
                }
            }
        } catch {
            // Ignore storage errors
        }
        return next;
    }

    function saveCheckoutState() {
        try {
            localStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(checkoutState));
        } catch {
            // Storage may be disabled; keep state in memory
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

    function getOrders() {
        const orders = [];
        for (const seller of Object.values(SELLERS)) {
            const items = CATALOG.filter(
                (book) => book.sellerId === seller.id && (cartItems[book.id] || 0) > 0,
            ).map((book) => ({
                ...book,
                qty: cartItems[book.id],
                lineTotal: book.price * cartItems[book.id],
            }));
            if (!items.length) continue;
            const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
            orders.push({ seller, items, subtotal });
        }
        return orders;
    }

    function getTotals(orders) {
        const itemCount = orders.reduce(
            (sum, order) => sum + order.items.reduce((s, item) => s + item.qty, 0),
            0,
        );
        const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
        const deliveryFee = checkoutState.fulfilMode === "delivery" ? 500 : 0;
        const total = subtotal + deliveryFee;
        return { itemCount, subtotal, deliveryFee, total };
    }

    function formatPhoneMultiline(phone) {
        const parts = phone.trim().split(/\s+/);
        if (parts.length >= 2) {
            return `${escapeHTML(parts[0])}<br>${escapeHTML(parts.slice(1).join(" "))}`;
        }
        return escapeHTML(phone);
    }

    function renderContact() {
        const { name, matric, phone, faculty } = checkoutState.contact;
        dom.contactName.textContent = name;
        dom.contactMatricPhone.innerHTML = `${escapeHTML(matric)} • ${formatPhoneMultiline(phone)}`;
        dom.contactFaculty.textContent = faculty;
    }

    function renderStepper() {
        const stepEls = dom.stepsWrap.querySelectorAll("[data-step]");
        const checkSVG =
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#006b5a" stroke-width="3"><path d="M4 12l5 5 11-11"/></svg>';

        stepEls.forEach((el) => {
            const num = Number(el.dataset.step);
            const iconBox = el.querySelector("[data-step-icon]");
            el.classList.remove("s-done", "s-on", "s-off");

            if (checkoutState.placed || num < checkoutState.activeStep) {
                el.classList.add("s-done");
                iconBox.innerHTML = checkSVG;
            } else if (num === checkoutState.activeStep) {
                el.classList.add("s-on");
                iconBox.textContent = String(num);
            } else {
                el.classList.add("s-off");
                iconBox.textContent = String(num);
            }
        });
    }

    function renderFulfilment() {
        dom.fulfilOptions.forEach((optEl) => {
            const mode = optEl.dataset.fulfilMode;
            const isSelected = checkoutState.fulfilMode === mode;
            optEl.classList.toggle("on", isSelected);
            optEl.setAttribute("aria-checked", isSelected ? "true" : "false");
            const radio = optEl.querySelector(":scope > .t > .radio");
            if (radio) radio.classList.toggle("on", isSelected);
        });

        dom.hubOptions.forEach((hubEl) => {
            const isSelected =
                checkoutState.fulfilMode === "hub" && hubEl.dataset.hubId === checkoutState.hubId;
            hubEl.classList.toggle("on", isSelected);
            hubEl.setAttribute("aria-checked", isSelected ? "true" : "false");
            const radio = hubEl.querySelector(".radio");
            if (radio) radio.classList.toggle("on", isSelected);
        });

        dom.deliveryExtra.hidden = checkoutState.fulfilMode !== "delivery";
        if (dom.deliveryLocation.value !== checkoutState.deliveryLocation) {
            dom.deliveryLocation.value = checkoutState.deliveryLocation;
        }
        if (dom.deliveryNote.value !== checkoutState.deliveryNote) {
            dom.deliveryNote.value = checkoutState.deliveryNote;
        }
    }

    function renderPayment() {
        dom.payOptions.forEach((payEl) => {
            const mode = payEl.dataset.payMode;
            const isSelected = checkoutState.payMode === mode;
            payEl.classList.toggle("on", isSelected);
            payEl.setAttribute("aria-checked", isSelected ? "true" : "false");
            const radio = payEl.querySelector(":scope > .t > .radio");
            if (radio) radio.classList.toggle("on", isSelected);
        });

        dom.gatewayExtra.hidden = checkoutState.payMode !== "card";
        if (dom.gatewayChannel.value !== checkoutState.gatewayChannel) {
            dom.gatewayChannel.value = checkoutState.gatewayChannel;
        }
    }

    function getSellerHubLabel(seller) {
        if (checkoutState.fulfilMode === "delivery") {
            return `Direct Campus Delivery (${checkoutState.deliveryLocation.split("(")[0].trim()})`;
        }
        if (seller.id === "briggs") {
            return HUBS[checkoutState.hubId].shortName;
        }
        return checkoutState.hubId === "sub" ? HUBS.sub.shortName : seller.defaultHub;
    }

    function renderSummary() {
        const orders = getOrders();
        const totals = getTotals(orders);

        dom.bagCount.textContent = String(orders.length);
        dom.crumbCart.textContent = `Cart (${totals.itemCount} ${totals.itemCount === 1 ? "Item" : "Items"})`;

        dom.sellerBadge.textContent =
            orders.length === 1 ? "1 Seller" : `${orders.length} Distinct Sellers`;

        const splitText =
            checkoutState.payMode === "transfer"
                ? `${orders.length} separate bank transfer ${orders.length === 1 ? "reference" : "references"}`
                : `${orders.length} separate gateway escrow ${orders.length === 1 ? "allocation" : "allocations"}`;
        dom.summaryNotice.innerHTML =
            orders.length > 1
                ? `Because books come from <b>${orders.length} different lecturers, ${splitText}</b> will be generated for student escrow verification (RSU Escrow Protocol #41-B).`
                : `Your order is verified under <b>RSU Escrow Protocol #41-B</b> with a dedicated custodial reference generated on confirmation.`;

        dom.summarySellers.innerHTML = orders
            .map((order, idx) => {
                const { seller, items } = order;
                const sellerImgTag = domAssets.sellerImg
                    ? `<img src="${escapeHTML(domAssets.sellerImg)}" width="22" height="18" alt="" style="flex:none;object-fit:contain">`
                    : "";
                const hubImgTag = domAssets.hubImg
                    ? `<img src="${escapeHTML(domAssets.hubImg)}" width="14" height="20" alt="" style="flex:none">`
                    : "";

                const booksHTML = items
                    .map((item, itemIdx) => {
                        const chipsHTML = item.chips
                            .map(
                                (chip) =>
                                    `<span${chip.muted ? ' class="gr"' : ""}>${escapeHTML(chip.text)}</span>`,
                            )
                            .join("");
                        const thumbSrc = domAssets.bookThumbs[item.id] || item.fallbackImage;
                        const canRemove = totals.itemCount > item.qty;
                        return `
                            <div class="bk"${itemIdx > 0 ? ' style="margin-top:22px"' : ""}>
                                <div class="th"><img src="${escapeHTML(thumbSrc)}" alt="${escapeHTML(item.title)}"></div>
                                <div class="m">
                                    <h6>${escapeHTML(item.title)}</h6>
                                    <div class="chips">${chipsHTML}</div>
                                    <div class="qp"${itemIdx > 0 ? ' style="margin-top:12px"' : ""}>
                                        <div class="qty-ctrl">
                                            <span>Qty:</span>
                                            <button type="button" class="qbtn" data-qty-dec="${escapeHTML(item.id)}" aria-label="Decrease quantity of ${escapeHTML(item.title)}"${item.qty <= 1 ? " disabled" : ""}>−</button>
                                            <span class="qval">${item.qty}</span>
                                            <button type="button" class="qbtn" data-qty-inc="${escapeHTML(item.id)}" aria-label="Increase quantity of ${escapeHTML(item.title)}"${item.qty >= MAX_QTY ? " disabled" : ""}>+</button>
                                            ${canRemove ? `<button type="button" class="qrm" data-remove-item="${escapeHTML(item.id)}" aria-label="Remove ${escapeHTML(item.title)}">Remove</button>` : ""}
                                        </div>
                                        <b>${formatNaira(item.lineTotal)}</b>
                                    </div>
                                </div>
                            </div>
                        `;
                    })
                    .join("");

                const hubLabel = getSellerHubLabel(seller);
                const fhPrefix =
                    checkoutState.fulfilMode === "delivery" ? "Campus Delivery:" : "Fulfilment Hub:";

                return `
                    <div class="sell${highlightedSellerId === seller.id ? " is-highlighted" : ""}" data-summary-seller="${escapeHTML(seller.id)}"${idx > 0 ? ' style="margin-top:28px"' : ""}>
                        <div class="sh">${sellerImgTag}Seller: ${escapeHTML(seller.name)}<span class="vf">VERIFIED FACULTY</span></div>
                        <div class="dept">${escapeHTML(seller.department)}</div>
                        ${booksHTML}
                        <div class="fh">${hubImgTag}${fhPrefix}<span>${escapeHTML(hubLabel)}</span></div>
                    </div>
                `;
            })
            .join("");

        dom.subtotalLabel.textContent = `Subtotal (${totals.itemCount} Academic ${totals.itemCount === 1 ? "Title" : "Titles"})`;
        dom.subtotalValue.textContent = formatNaira(totals.subtotal);

        if (totals.deliveryFee > 0) {
            dom.feeLabel.textContent = "Direct Campus Delivery";
            dom.feeValue.textContent = formatNaira(totals.deliveryFee);
            dom.feeValue.classList.add("is-fee");
        } else {
            dom.feeLabel.textContent = "Campus Collection Fee";
            dom.feeValue.textContent = "₦0 (Free Hub)";
            dom.feeValue.classList.remove("is-fee");
        }

        dom.totalValue.textContent = formatNaira(totals.total);
        dom.placeOrderLabel.textContent = `Review & Place Orders (${orders.length})`;
        dom.protCopy.textContent = `Funds are never paid upfront to vendors. Your ${formatNaira(totals.total)} stays in the peer custodial vault until you stamp and accept the books at campus collection hubs under RSU Escrow Protocol #41-B.`;
    }

    function renderAll() {
        renderContact();
        renderStepper();
        renderFulfilment();
        renderPayment();
        renderSummary();
    }

    function showToast(message) {
        clearTimeout(toastTimer);
        dom.toast.textContent = message;
        dom.toast.hidden = false;
        toastTimer = setTimeout(() => {
            dom.toast.hidden = true;
        }, 3600);
    }

    function openContactForm() {
        const { name, matric, phone, faculty } = checkoutState.contact;
        dom.contactForm.elements.name.value = name;
        dom.contactForm.elements.matric.value = matric;
        dom.contactForm.elements.phone.value = phone;
        dom.contactForm.elements.faculty.value = faculty;
        dom.contactError.hidden = true;
        dom.contactDisplay.hidden = true;
        dom.contactForm.hidden = false;
        dom.sectionContact.classList.add("is-editing");
        dom.editContactBtn.textContent = "Editing";
        dom.contactForm.elements.name.focus();
    }

    function closeContactForm() {
        dom.contactForm.hidden = true;
        dom.contactDisplay.hidden = false;
        dom.sectionContact.classList.remove("is-editing");
        dom.editContactBtn.textContent = "Edit";
        dom.contactError.hidden = true;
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

    function hashCode(str) {
        let h = 0;
        for (let i = 0; i < str.length; i += 1) {
            h = (h * 31 + str.charCodeAt(i)) % 9000;
        }
        return String(1000 + h);
    }

    function openReviewModal() {
        const orders = getOrders();
        const totals = getTotals(orders);

        if (!dom.contactForm.hidden) {
            showToast("Please save or cancel your contact edits first.");
            dom.contactForm.elements.name.focus();
            return;
        }

        checkoutState.activeStep = 4;
        saveCheckoutState();
        renderStepper();

        const stamp = Date.now().toString(36).toUpperCase().slice(-5);
        const handoverSummary =
            checkoutState.fulfilMode === "delivery"
                ? `Direct Campus Delivery — ${checkoutState.deliveryLocation}${checkoutState.deliveryNote ? ` (${checkoutState.deliveryNote})` : ""}`
                : `Campus Collection Hub — ${HUBS[checkoutState.hubId].fullName}`;
        const paymentSummary =
            checkoutState.payMode === "transfer"
                ? "Bank Transfer to Escrow (Zero Fee)"
                : `Debit / ATM Card via ${checkoutState.gatewayChannel}`;

        const orderCards = orders
            .map((order, idx) => {
                const ref = `RSU-${order.seller.id.slice(0, 3).toUpperCase()}-${stamp}${idx + 1}`;
                const token = hashCode(ref);
                const sellerShare =
                    order.subtotal + (idx === 0 ? totals.deliveryFee : 0);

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
                    <div class="modal-box">
                        <div class="modal-box-top">
                            <strong>Order ${idx + 1} of ${orders.length} — ${escapeHTML(order.seller.name)}</strong>
                            <span class="modal-pill">${formatNaira(sellerShare)}</span>
                        </div>
                        <div class="modal-meta">
                            <div><b>Fulfilment:</b> ${escapeHTML(getSellerHubLabel(order.seller))}</div>
                        </div>
                        <div class="modal-items">${itemsHTML}</div>
                        <div class="modal-ref">
                            <span>${checkoutState.payMode === "transfer" ? "Escrow Transfer Ref" : "Gateway Allocation Ref"}: <b>${escapeHTML(ref)}</b></span>
                            <span>Release Token: <b>${escapeHTML(token)}</b></span>
                            <button type="button" class="copy-btn" data-copy-text="${escapeHTML(ref)}">Copy Ref</button>
                        </div>
                    </div>
                `;
            })
            .join("");

        openModal(
            "Step 4: Review & Confirm Escrow Orders",
            `
                <div class="modal-box">
                    <div class="modal-box-top">
                        <strong>Student &amp; Handover Verification</strong>
                        <span class="modal-pill">Protocol #41-B</span>
                    </div>
                    <div class="modal-meta">
                        <div><b>Student:</b> ${escapeHTML(checkoutState.contact.name)} (${escapeHTML(checkoutState.contact.matric)})</div>
                        <div><b>Phone &amp; Faculty:</b> ${escapeHTML(checkoutState.contact.phone)} • ${escapeHTML(checkoutState.contact.faculty)}</div>
                        <div><b>Handover Mode:</b> ${escapeHTML(handoverSummary)}</div>
                        <div><b>Payment Method:</b> ${escapeHTML(paymentSummary)}</div>
                    </div>
                </div>
                ${orderCards}
                <div class="modal-total">
                    <span>Total Payable (${orders.length} Seller ${orders.length === 1 ? "Order" : "Orders"})</span>
                    <strong>${formatNaira(totals.total)}</strong>
                </div>
                <div class="modal-actions">
                    <button type="button" class="cf-btn secondary" data-modal-dismiss>Edit Checkout</button>
                    <button type="button" class="cf-btn primary" data-confirm-orders>Confirm &amp; Place Escrow Orders</button>
                </div>
            `,
        );
    }

    function renderSearchResults(query) {
        const raw = query.trim();
        const norm = raw.toLowerCase().replace(/\s+/g, "");

        const matches = !norm
            ? CATALOG.slice(0, 6)
            : CATALOG.filter((book) => {
                  const seller = SELLERS[book.sellerId];
                  const haystack = [book.title, book.course, seller.name, seller.department]
                      .join(" ")
                      .toLowerCase()
                      .replace(/\s+/g, "");
                  return haystack.includes(norm);
              });

        if (!matches.length) {
            dom.searchResults.innerHTML = `<div class="search-empty">No textbooks matched "${escapeHTML(raw)}". Try MECH 304, ENG 201, EEE 205, LAW 211, or CHM 111.</div>`;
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
                    const inOrderQty = cartItems[book.id] || 0;
                    const thumbSrc = domAssets.bookThumbs[book.id] || book.fallbackImage;
                    const badgeClass = inOrderQty > 0 ? "" : " class=\"add\"";
                    const badgeText =
                        inOrderQty > 0 ? `In order (${inOrderQty}) • Locate` : "+ Add to Order";
                    return `
                        <button type="button" class="search-row" data-search-book="${escapeHTML(book.id)}">
                            <div class="search-row-left">
                                <img class="search-thumb" src="${escapeHTML(thumbSrc)}" alt="">
                                <div>
                                    <strong>${escapeHTML(book.course)} — ${escapeHTML(book.title)}</strong>
                                    <span>${escapeHTML(seller.name)} • ${formatNaira(book.price)}</span>
                                </div>
                            </div>
                            <em${badgeClass}>${escapeHTML(badgeText)}</em>
                        </button>
                    `;
                })
                .join("");
        dom.searchResults.hidden = false;
    }

    // Contact form interactions
    dom.editContactBtn.addEventListener("click", () => {
        if (dom.contactForm.hidden) openContactForm();
        else closeContactForm();
    });

    dom.cancelContactBtn.addEventListener("click", closeContactForm);

    dom.contactForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const name = dom.contactForm.elements.name.value.trim();
        const matric = dom.contactForm.elements.matric.value.trim();
        const phone = dom.contactForm.elements.phone.value.trim();
        const faculty = dom.contactForm.elements.faculty.value.trim();

        const digits = phone.replace(/\D/g, "");
        if (!name || !matric || !faculty || digits.length < 7) {
            dom.contactError.textContent =
                "Please fill in your full name, matric number, faculty/level, and a valid phone number.";
            dom.contactError.hidden = false;
            return;
        }

        checkoutState.contact = { name, matric, phone, faculty };
        saveCheckoutState();
        closeContactForm();
        renderContact();
        showToast("Student contact & verification details updated.");
    });

    // Fulfilment selection (hub vs delivery + sub-hubs)
    dom.fulfilOptions.forEach((optEl) => {
        optEl.addEventListener("click", (event) => {
            if (event.target.closest("#delivery-extra")) return;

            const hubEl = event.target.closest("[data-hub-id]");
            if (hubEl) {
                checkoutState.fulfilMode = "hub";
                checkoutState.hubId = hubEl.dataset.hubId;
            } else {
                checkoutState.fulfilMode = optEl.dataset.fulfilMode;
            }

            if (checkoutState.activeStep < 2) checkoutState.activeStep = 2;
            checkoutState.placed = false;
            saveCheckoutState();
            renderAll();
        });

        optEl.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (event.target.matches("input, select, textarea")) return;
            event.preventDefault();
            optEl.click();
        });
    });

    dom.deliveryLocation.addEventListener("change", (event) => {
        checkoutState.deliveryLocation = event.target.value;
        saveCheckoutState();
        renderSummary();
    });

    dom.deliveryNote.addEventListener("input", (event) => {
        checkoutState.deliveryNote = event.target.value;
        saveCheckoutState();
    });

    // Payment method selection
    dom.payOptions.forEach((payEl) => {
        payEl.addEventListener("click", (event) => {
            if (event.target.closest("#gateway-extra")) return;
            checkoutState.payMode = payEl.dataset.payMode;
            checkoutState.activeStep = 3;
            checkoutState.placed = false;
            saveCheckoutState();
            renderAll();
        });

        payEl.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (event.target.matches("select")) return;
            event.preventDefault();
            payEl.click();
        });
    });

    dom.gatewayChannel.addEventListener("change", (event) => {
        checkoutState.gatewayChannel = event.target.value;
        saveCheckoutState();
    });

    // Stepper navigation
    dom.stepsWrap.addEventListener("click", (event) => {
        const stepBtn = event.target.closest("[data-step]");
        if (!stepBtn) return;
        const step = Number(stepBtn.dataset.step);

        if (step === 1) {
            dom.sectionContact.scrollIntoView({ behavior: "smooth", block: "center" });
            openContactForm();
        } else if (step === 2) {
            checkoutState.activeStep = 2;
            saveCheckoutState();
            renderStepper();
            dom.sectionFulfilment.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (step === 3) {
            checkoutState.activeStep = 3;
            saveCheckoutState();
            renderStepper();
            dom.sectionPayment.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (step === 4) {
            openReviewModal();
        }
    });

    dom.placeOrderBtn.addEventListener("click", openReviewModal);

    dom.feeInfoBtn.addEventListener("click", () => {
        showToast(
            "Campus hubs have ₦0 markup. Optional Direct Faculty/Hall delivery adds a flat ₦500 marshal fee.",
        );
    });

    dom.profileBtn.addEventListener("click", () => {
        dom.sectionContact.scrollIntoView({ behavior: "smooth", block: "center" });
        openContactForm();
    });

    // Order summary quantity +/- and remove controls
    dom.summarySellers.addEventListener("click", (event) => {
        const decBtn = event.target.closest("[data-qty-dec]");
        if (decBtn) {
            const bookId = decBtn.dataset.qtyDec;
            const current = cartItems[bookId] || 1;
            if (current > 1) {
                cartItems[bookId] = current - 1;
                checkoutState.placed = false;
                syncCartStorage();
                saveCheckoutState();
                renderSummary();
                renderStepper();
                dom.summarySellers
                    .querySelector(`[data-qty-dec="${bookId}"]`)
                    ?.focus({ preventScroll: true });
            }
            return;
        }

        const incBtn = event.target.closest("[data-qty-inc]");
        if (incBtn) {
            const bookId = incBtn.dataset.qtyInc;
            const current = cartItems[bookId] || 1;
            if (current < MAX_QTY) {
                cartItems[bookId] = current + 1;
                checkoutState.placed = false;
                syncCartStorage();
                saveCheckoutState();
                renderSummary();
                renderStepper();
                dom.summarySellers
                    .querySelector(`[data-qty-inc="${bookId}"]`)
                    ?.focus({ preventScroll: true });
            }
            return;
        }

        const rmBtn = event.target.closest("[data-remove-item]");
        if (rmBtn) {
            const bookId = rmBtn.dataset.removeItem;
            const totalQty = Object.values(cartItems).reduce((s, q) => s + q, 0);
            if (totalQty <= (cartItems[bookId] || 0)) {
                showToast("At least one book is required for checkout.");
                return;
            }
            const book = CATALOG.find((b) => b.id === bookId);
            delete cartItems[bookId];
            checkoutState.placed = false;
            syncCartStorage();
            saveCheckoutState();
            renderSummary();
            renderStepper();
            showToast(`Removed ${book ? book.course : "book"} from checkout.`);
        }
    });

    // Search interactions
    dom.searchInput.addEventListener("input", (event) => {
        renderSearchResults(event.target.value);
    });

    dom.searchInput.addEventListener("focus", (event) => {
        renderSearchResults(event.target.value);
    });

    dom.searchResults.addEventListener("click", (event) => {
        const row = event.target.closest("[data-search-book]");
        if (!row) return;
        const bookId = row.dataset.searchBook;
        const book = CATALOG.find((b) => b.id === bookId);
        if (!book) return;

        const alreadyInOrder = (cartItems[bookId] || 0) > 0;
        if (!alreadyInOrder) {
            cartItems[bookId] = 1;
            checkoutState.placed = false;
            syncCartStorage();
            saveCheckoutState();
            showToast(`Added ${book.course} (${book.title}) to your order.`);
        }

        dom.searchResults.hidden = true;
        dom.searchInput.value = "";
        highlightedSellerId = book.sellerId;
        renderSummary();
        renderStepper();
        const card = dom.summarySellers.querySelector(
            `[data-summary-seller="${book.sellerId}"]`,
        );
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
            if (highlightedSellerId === book.sellerId) {
                highlightedSellerId = null;
                dom.summarySellers
                    .querySelector(`[data-summary-seller="${book.sellerId}"]`)
                    ?.classList.remove("is-highlighted");
            }
        }, 1800);
    });

    // Modal interactions
    dom.modalClose.addEventListener("click", closeModal);
    dom.modalBackdrop.addEventListener("click", (event) => {
        if (event.target === dom.modalBackdrop || event.target.closest("[data-modal-dismiss]")) {
            closeModal();
            return;
        }

        const copyBtn = event.target.closest("[data-copy-text]");
        if (copyBtn) {
            const text = copyBtn.dataset.copyText;
            if (navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(
                    () => {
                        copyBtn.textContent = "Copied!";
                        showToast(`Copied reference ${text}`);
                    },
                    () => showToast(`Reference: ${text}`),
                );
            } else {
                showToast(`Reference: ${text}`);
            }
            return;
        }

        if (event.target.closest("[data-confirm-orders]")) {
            const orders = getOrders();
            const totals = getTotals(orders);
            checkoutState.placed = true;
            checkoutState.activeStep = 4;
            saveCheckoutState();
            const confirmation = {
                id: `RSU-ESCROW-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
                createdAt: new Date().toISOString(),
                total: totals.total,
                contact: checkoutState.contact,
                fulfilMode: checkoutState.fulfilMode,
                hubId: checkoutState.hubId,
                deliveryLocation: checkoutState.deliveryLocation,
                deliveryNote: checkoutState.deliveryNote,
                paymentMethod: checkoutState.payMode === "transfer" ? "Escrow Bank Transfer" : checkoutState.gatewayChannel,
                orders: orders.map((order) => ({
                    seller: order.seller,
                    subtotal: order.orderTotal,
                    items: order.items.map((item) => ({ id: item.id, title: item.title, course: item.course, price: item.price, qty: item.qty, image: item.fallbackImage, chips: item.chips })),
                })),
            };
            try { localStorage.setItem("rsu.academic.order-confirmation.v1", JSON.stringify(confirmation)); } catch {}
            window.location.href = "order-confirmation.html";
            renderStepper();

            dom.modalTitle.textContent = "Escrow Orders Reserved (Demo Receipt)";
            dom.modalBody.innerHTML = `
                <div class="modal-box">
                    <div class="modal-box-top">
                        <strong>${orders.length} Escrow ${orders.length === 1 ? "Order" : "Orders"} Confirmed in Preview</strong>
                        <span class="modal-pill">${formatNaira(totals.total)}</span>
                    </div>
                    <div class="modal-meta">
                        <div><b>Buyer:</b> ${escapeHTML(checkoutState.contact.name)} (${escapeHTML(checkoutState.contact.matric)})</div>
                        <div><b>Handover:</b> ${escapeHTML(checkoutState.fulfilMode === "delivery" ? checkoutState.deliveryLocation : HUBS[checkoutState.hubId].fullName)}</div>
                        <div><b>Payment:</b> ${escapeHTML(checkoutState.payMode === "transfer" ? "Escrow Bank Transfer (Zero Fee)" : checkoutState.gatewayChannel)}</div>
                        <div style="margin-top:8px;">Frontend preview only — no real bank charge or campus dispatch was triggered.</div>
                    </div>
                </div>
                <div class="modal-actions">
                    <a class="cf-btn secondary" style="text-decoration:none" href="cart.html">Return to Cart</a>
                    <button type="button" class="cf-btn secondary" data-reset-checkout>Reset Checkout</button>
                    <button type="button" class="cf-btn primary" data-modal-dismiss>Done</button>
                </div>
            `;
            showToast("Demo escrow checkout confirmed.");
            return;
        }

        if (event.target.closest("[data-reset-checkout]")) {
            checkoutState = cloneDefaults();
            saveCheckoutState();
            closeModal();
            renderAll();
            showToast("Checkout reset to default preview.");
        }
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".search-wrap")) {
            dom.searchResults.hidden = true;
        }

        const browseInfo = event.target.closest('[data-action="browse-info"]');
        if (browseInfo && browseInfo.getAttribute("href")?.startsWith("#")) {
            event.preventDefault();
            showToast("Returning to course materials is available via Cart & Browse.");
        }

        const sellInfo = event.target.closest('[data-action="sell-info"]');
        if (sellInfo) {
            event.preventDefault();
            openModal(
                "Sell Academic Materials",
                `<p class="modal-meta">Lecturer and student seller listings are verified through the RSU Faculty Portal before appearing in checkout.</p>
                 <div class="modal-actions"><button type="button" class="cf-btn primary" data-modal-dismiss>Got it</button></div>`,
            );
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            if (!dom.modalBackdrop.hidden) closeModal();
            if (!dom.searchResults.hidden) dom.searchResults.hidden = true;
        }
    });

    renderAll();
})();
