/* RSU Academic Book Marketplace — order confirmation page behaviour */
(function () {
  "use strict";

  var $ = function (s, r) {
    return (r || document).querySelector(s);
  };
  var $$ = function (s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  };

  var ORDER_DATA_KEY = "rsu.academic.order-confirmation.v1";
  var orderData = {};
  try {
    orderData = JSON.parse(localStorage.getItem(ORDER_DATA_KEY) || "{}") || {};
  } catch (e) {}
  var ORDER_REF =
    typeof orderData.id === "string" ? orderData.id : "RSU-ESCROW-2024-8841";
  var ACCOUNT = "5092048119";
  var TOTAL = Number.isFinite(Number(orderData.total))
    ? Number(orderData.total)
    : 26000;
  var RESERVE_SECONDS = 7184; // 01:59:44
  var VERIFY_DELAY_MS = 8000; // simulated clearing reconciliation
  var KEY = "rsu_order_state_" + ORDER_REF;

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(
      /[&<>"']/g,
      function (char) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[char];
      },
    );
  }
  function formatNaira(value) {
    return "₦" + Number(value || 0).toLocaleString("en-NG");
  }
  function renderOrderData() {
    if (!Array.isArray(orderData.orders) || !orderData.orders.length) return;
    var meta = $(".hero .meta");
    if (meta)
      meta.textContent =
        "CONSOLIDATED ESCROW #" + ORDER_REF + " • Order placed";
    var total = $(".total > div:nth-child(2) > b");
    if (total) total.textContent = formatNaira(TOTAL);
    var narration = $(".narration-ref");
    if (narration) narration.textContent = ORDER_REF;
    var packs = $(".rh + .sub");
    var manifest = packs && packs.parentElement;
    if (!manifest) return;
    manifest.querySelectorAll(":scope > .sub").forEach(function (node) {
      node.remove();
    });
    var heading = $(".rh span", manifest);
    if (heading)
      heading.textContent =
        orderData.orders.length +
        (orderData.orders.length === 1
          ? " Separate Sub-Order"
          : " Separate Sub-Orders");
    orderData.orders.forEach(function (order, index) {
      var seller = escapeHTML(
        (order.seller && order.seller.name) ||
          order.seller ||
          "Marketplace seller",
      );
      var items = Array.isArray(order.items) ? order.items : [];
      var rows = items
        .map(function (item) {
          var lineTotal = Number(item.price || 0) * Number(item.qty || 0);
          return (
            '<div class="it"><div class="d"><div class="k">' +
            escapeHTML(item.course || "COURSE MATERIAL") +
            "</div><h4>" +
            escapeHTML(item.title) +
            '</h4><p>Order item</p><div class="pr"><b>' +
            formatNaira(lineTotal) +
            "</b><span>Qty: " +
            escapeHTML(item.qty || 0) +
            "</span></div></div></div>"
          );
        })
        .join("");
      var pack = document.createElement("div");
      pack.className = "sub";
      pack.style.marginTop = index ? "36px" : "30px";
      pack.innerHTML =
        '<div class="sh"><div class="ref">SUB-ORDER REF:<b>' +
        escapeHTML(ORDER_REF + "-" + (index + 1)) +
        "</b></div><h3>" +
        seller +
        '</h3><p>Seller order</p><span class="fp">ORDER ' +
        (index + 1) +
        '</span></div><div class="sb">' +
        rows +
        '<div class="sbt">Seller subtotal<b>' +
        formatNaira(order.subtotal) +
        '</b></div><div class="hub"><div class="r1"><div><div class="lbl">HANDOVER</div><p>' +
        escapeHTML(
          orderData.fulfilMode === "delivery"
            ? orderData.deliveryLocation
            : "Campus collection",
        ) +
        '</p></div></div><div class="tok"><span>Order status:</span><code>Awaiting payment</code></div></div></div>';
      manifest.insertBefore(pack, $(".faq", manifest));
    });
  }
  renderOrderData();

  /* ---------- storage (safe) ---------- */
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function save(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {}
  }
  var store = load();
  if (!store.deadline) {
    store.deadline = Date.now() + RESERVE_SECONDS * 1000;
    store.state = "pending";
    save(store);
  }

  /* ---------- toast ---------- */
  var toastEl = document.createElement("div");
  toastEl.className = "toast";
  toastEl.setAttribute("role", "status");
  document.body.appendChild(toastEl);
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2400);
  }

  /* ---------- clipboard ---------- */
  function legacyCopy(text) {
    return new Promise(function (res, rej) {
      var t = document.createElement("textarea");
      t.value = text;
      t.setAttribute("readonly", "");
      t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
      document.body.appendChild(t);
      t.focus();
      t.select();
      t.setSelectionRange(0, text.length);
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {}
      document.body.removeChild(t);
      ok ? res() : rej(new Error("copy failed"));
    });
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }
  function flash(btn, label) {
    if (btn._busy) return;
    btn._busy = true;
    var old = btn.innerHTML,
      w = btn.offsetWidth;
    btn.style.minWidth = w + "px";
    btn.innerHTML = label;
    btn.classList.add("copied");
    setTimeout(function () {
      btn.innerHTML = old;
      btn.classList.remove("copied");
      btn.style.minWidth = "";
      btn._busy = false;
    }, 1600);
  }

  function wireCopy(btn, text, size, toastMsg) {
    if (!btn) return;
    btn.addEventListener("click", function () {
      copyText(text).then(
        function () {
          flash(
            btn,
            '<svg viewBox="0 0 24 24" style="font-size:' +
              size +
              'px"><use href="#check"/></svg>Copied!',
          );
          toast(toastMsg);
        },
        function () {
          toast(
            "Could not copy automatically — please copy " + text + " manually",
          );
        },
      );
    });
  }
  var copyBtns = $$(".cbtn");
  wireCopy(copyBtns[0], ACCOUNT, 20, "Account number copied");
  wireCopy(copyBtns[1], ORDER_REF, 18, "Narration " + ORDER_REF + " copied");

  /* ---------- countdown ---------- */
  var timerEl = $(".timer");
  var tickId;
  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function fmt(s) {
    return (
      pad(Math.floor(s / 3600)) +
      ":" +
      pad(Math.floor((s % 3600) / 60)) +
      ":" +
      pad(s % 60)
    );
  }
  function remaining() {
    return Math.max(0, Math.round((store.deadline - Date.now()) / 1000));
  }
  function tick() {
    var r = remaining();
    if (timerEl) timerEl.textContent = fmt(r);
    if (r <= 0 && store.state === "pending") {
      clearInterval(tickId);
      applyState("expired");
    }
  }

  /* ---------- element handles ---------- */
  var h1 = $(".hero h1"),
    heroP = $(".hero p");
  var pillA = $(".pill.a"),
    pillB = $(".pill.b");
  var steps = $$(".st");
  var tokens = $$(".tok code");
  var mainBtn = $(".main");
  var actNote = $(".act span");
  var initialP = heroP.innerHTML;
  var REFRESH = steps[1] ? $(".lbl svg", steps[1]).outerHTML : "";
  var CHECK = '<svg viewBox="0 0 24 24"><use href="#check"/></svg>';

  function setStep(el, mode, icon, ft, p) {
    if (!el) return;
    el.className =
      "st" + (mode === "on" ? " on" : mode === "off" ? " off" : "");
    var lbl = $(".lbl", el);
    lbl.innerHTML = lbl.firstChild.textContent + icon;
    if (ft) $(".ft", el).textContent = ft;
    if (p) $("p", el).textContent = p;
  }
  function setPill(pill, text) {
    pill.lastChild.textContent = text;
  }
  function setBtn(label, disabled) {
    mainBtn.disabled = disabled;
    mainBtn.style.opacity = disabled ? ".75" : "";
    mainBtn.style.cursor = disabled ? "default" : "";
    mainBtn.lastChild.textContent = label;
  }

  var verifyTimer;
  function applyState(state) {
    store.state = state;
    save(store);
    if (state === "pending") return;

    if (state === "expired") {
      h1.textContent = "Reservation Expired — Orders Released";
      heroP.textContent =
        "Payment was not received in time, so your copies have been released back to the campus catalog.";
      setPill(pillA, "EXPIRED");
      setStep(steps[1], "off", REFRESH, "Not completed");
      setBtn("Reservation expired", true);
      return;
    }

    if (state === "verifying") {
      h1.textContent = "Demo: Transfer Marked — Simulating Verification";
      heroP.textContent =
        "This preview only records that you clicked the button. No payment was requested or checked, and no campus clearing is running.";
      setPill(pillA, "DEMO — VERIFYING");
      setStep(steps[0], "done", CHECK);
      setStep(
        steps[1],
        "on",
        REFRESH,
        "Verifying…",
        "Escrow reconciliation ongoing",
      );
      setBtn("Demo: verifying…", true);
      actNote.lastChild.textContent =
        "No transfer is verified; this page only simulates the next step";
      clearTimeout(verifyTimer);
      var started =
        store.verifyStart ||
        ((store.verifyStart = Date.now()), save(store), store.verifyStart);
      verifyTimer = setTimeout(
        function () {
          applyState("confirmed");
        },
        Math.max(0, VERIFY_DELAY_MS - (Date.now() - started)),
      );
      return;
    }

    if (state === "confirmed") {
      clearInterval(tickId);
      h1.textContent = "Demo: Simulated Payment Confirmation";
      heroP.textContent =
        "Nothing was paid, no transfer was verified and no lecturer was notified. The handover tokens below are fictional preview values.";
      setPill(pillA, "DEMO — SIMULATED");
      setStep(steps[0], "done", CHECK);
      setStep(steps[1], "done", CHECK, "Simulated", "No payment was matched");
      setStep(steps[2], "on", REFRESH, "Not started");
      setBtn("Demo: transfer recorded", true);
      actNote.lastChild.textContent =
        "Fictional demo tokens — not valid at any collection hub";
      if (!store.tokens) {
        store.tokens = ["RSU-HT-" + rand(), "RSU-HT-" + rand()];
        save(store);
      }
      tokens.forEach(function (c, i) {
        c.textContent = store.tokens[i];
        c.title = "Click to copy";
        c.style.cursor = "pointer";
      });
      toast("Demo confirmation — no payment was received");
    }
  }
  function rand() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  tokens.forEach(function (c) {
    c.addEventListener("click", function () {
      if (store.state !== "confirmed") return;
      copyText(c.textContent).then(function () {
        toast("Handover token copied");
      });
    });
  });

  function askConfirm(title, text, yesLabel, onYes) {
    var ov = document.createElement("div");
    ov.className = "modal-ov";
    ov.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-label="' +
      title +
      '"><h3>' +
      title +
      "</h3><p>" +
      text +
      '</p><div class="mb"><button type="button" class="mc">Cancel</button><button type="button" class="my">' +
      yesLabel +
      "</button></div></div>";
    document.body.appendChild(ov);
    var yes = $(".my", ov),
      no = $(".mc", ov);
    function close() {
      document.removeEventListener("keydown", esc);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      mainBtn.focus();
    }
    function esc(e) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("keydown", esc);
    no.addEventListener("click", close);
    ov.addEventListener("click", function (e) {
      if (e.target === ov) close();
    });
    yes.addEventListener("click", function () {
      close();
      onYes();
    });
    yes.focus();
  }

  mainBtn.addEventListener("click", function () {
    if (store.state !== "pending") return;
    askConfirm(
      "Confirm your transfer",
      "Have you transferred <b>₦" +
        TOTAL.toLocaleString() +
        "</b> to account <b>" +
        ACCOUNT +
        "</b> using <b>" +
        ORDER_REF +
        "</b> as the narration?",
      "Yes, I have made the transfer",
      function () {
        store.verifyStart = Date.now();
        save(store);
        applyState("verifying");
      },
    );
  });

  /* ---------- support actions ---------- */
  var sbtn = $$(".sbtn button");
  if (sbtn[0])
    sbtn[0].addEventListener("click", function () {
      var msg = "Hello, I need help with my escrow order " + ORDER_REF + ".";
      window.open(
        "https://wa.me/?text=" + encodeURIComponent(msg),
        "_blank",
        "noopener",
      );
    });
  if (sbtn[1])
    sbtn[1].addEventListener("click", function () {
      var lines = [
        "RSU ACADEMIC BOOK MARKETPLACE — PAYMENT VOUCHER (DEMO)",
        "================================================",
        "Demo reference : " + ORDER_REF,
        "Recorded       : " + new Date().toISOString(),
        "Beneficiary    : none — this is a design preview, no account exists",
        "Account number : " + ACCOUNT + " (fictional)",
        "Narration      : " + ORDER_REF,
      ];
      (Array.isArray(orderData.orders) ? orderData.orders : []).forEach(
        function (order, index) {
          var name =
            (order.seller && order.seller.name) ||
            order.seller ||
            "Marketplace seller";
          lines.push(
            "",
            "Sub-order " + ORDER_REF + "-" + (index + 1) + " (" + name + ")",
          );
          (Array.isArray(order.items) ? order.items : []).forEach(
            function (item) {
              lines.push(
                "  " +
                  item.title +
                  " x" +
                  (item.qty || 0) +
                  " ... NGN " +
                  (
                    Number(item.price || 0) * Number(item.qty || 0)
                  ).toLocaleString(),
              );
            },
          );
        },
      );
      lines.push(
        "",
        "TOTAL DUE TO ESCROW : NGN " + TOTAL.toLocaleString(),
        "Escrow transfer fee : NGN 0",
        "",
        "Demo only: no payment was requested, received or verified.",
        "A student project serving the RSU community. Not an official university service.",
      );
      var a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([lines.join("\r\n")], { type: "text/plain" }),
      );
      a.download = "RSU-payment-voucher-" + ORDER_REF + ".txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 1000);
      toast("Payment voucher downloaded");
    });

  var links = $$(".links button");
  if (links[0])
    links[0].addEventListener("click", function () {
      toast("Student orders: 1 consolidated escrow order (" + ORDER_REF + ")");
    });
  if (links[1])
    links[1].addEventListener("click", function () {
      window.location.href =
        "mailto:escrow@rsu-marketplace.example?subject=" +
        encodeURIComponent("Escrow enquiry " + ORDER_REF);
    });

  /* ---------- header ---------- */
  var searchBox = $(".search");
  if (searchBox) {
    var input = document.createElement("input");
    input.type = "search";
    input.placeholder = searchBox.lastChild.textContent.trim();
    input.setAttribute("aria-label", "Search books");
    searchBox.removeChild(searchBox.lastChild);
    searchBox.appendChild(input);
    var clear = document.createElement("button");
    clear.type = "button";
    clear.className = "sclear";
    clear.hidden = true;
    clear.setAttribute("aria-label", "Clear search");
    clear.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    searchBox.appendChild(clear);
    function sync() {
      clear.hidden = !input.value;
    }
    input.addEventListener("input", sync);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && input.value.trim())
        toast("Searching the catalog for “" + input.value.trim() + "”…");
      if (e.key === "Escape") {
        input.value = "";
        sync();
      }
    });
    clear.addEventListener("click", function () {
      input.value = "";
      sync();
      input.focus();
    });
  }
  $$("nav > span:not(.bag):not(.avatar)").forEach(function (n) {
    n.setAttribute("role", "link");
    n.tabIndex = 0;
    var go = function () {
      toast(n.textContent + " — available from the main marketplace");
    };
    n.addEventListener("click", go);
    n.addEventListener("keydown", function (e) {
      if (e.key === "Enter") go();
    });
  });
  var bag = $(".bag");
  if (bag)
    bag.addEventListener("click", function () {
      toast("2 faculty packs reserved in escrow");
    });
  var av = $(".avatar");
  if (av)
    av.addEventListener("click", function () {
      toast("Student account menu");
    });
  $$(".fc a").forEach(function (a) {
    a.addEventListener("click", function () {
      toast(a.textContent + " — opens in the main marketplace");
    });
  });

  /* ---------- init ---------- */
  if (store.state === "pending") {
    tick();
    tickId = setInterval(tick, 1000);
  } else {
    if (store.state !== "expired" && timerEl)
      timerEl.textContent = fmt(remaining());
    applyState(store.state);
  }
})();
