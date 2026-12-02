import {
  escapeHTML as e,
  money,
  toast,
  setFieldError,
  renderState,
  href,
} from "./ui.js";
import { initSellerShell } from "./seller-shell.js";
import { sellerIcon as icon } from "./seller-icons.js";
import { faculty } from "./seller-data.js";
import {
  getOrder,
  custodyFor,
  formatToken,
  nowTime,
} from "./seller-orders-data.js";
import {
  DEMO_TOKEN,
  MAX_TOKEN_ATTEMPTS,
  saveProgress,
  clearProgress,
} from "./seller-order-store.js";

initSellerShell();

const $ = (selector) => document.querySelector(selector);
const orderId =
  new URLSearchParams(location.search).get("id") || "RSU-ORD-ENG-0419";
const order = getOrder(orderId);

if (!order) {
  $("[data-order-root]").hidden = true;
  const target = $("[data-not-found]");
  renderState(target, {
    title: "Order not found",
    message: `No sample order matches "${orderId}".`,
  });
  target.insertAdjacentHTML(
    "beforeend",
    `<p style="text-align:center;margin-top:12px"><a class="text-link" href="${href("seller/orders.html")}">Back to Lecturer Orders</a></p>`,
  );
  throw new Error("Order not found"); // stop the module; the page already shows the not-found state
}

document.title = `Order Manifest ${order.id} | RSU Academic Book Marketplace`;

const state = {
  step: order.step,
  times: { ...order.times },
  token: order.token,
  attempts: MAX_TOKEN_ATTEMPTS,
};
const paymentPending = order.payment === "pending";

const STAGES = [
  {
    key: "accept",
    title: "Accept Order",
    action: "Accept order",
    icon: "check",
  },
  {
    key: "deposit",
    title: "Hub Deposit",
    action: "Confirm hub deposit",
    icon: "box",
  },
  {
    key: "ready",
    title: "Ready for Collection",
    action: "Mark ready",
    icon: "pin",
  },
  {
    key: "handover",
    title: "Confirm Handover",
    action: "Requires token",
    icon: "key",
  },
];
const FULFILMENT_LABEL = [
  "Awaiting Acceptance",
  "Order Accepted",
  "Deposited at Hub",
  "Ready for Collection",
  "Handover Complete",
];

const persist = () =>
  saveProgress(order.id, {
    step: state.step,
    times: state.times,
    token: state.token,
    locker: order.custody.assigned ? order.custody.locker : undefined,
    attendant: order.custody.assigned ? order.custody.attendant : undefined,
  });

/* ---------- Rendering ---------- */
function renderHeader() {
  const done = state.step >= 4;
  $("[data-order-badges]").innerHTML = `
    ${
      paymentPending
        ? `<span class="badge badge--warning">${icon("clock")}Payment Pending</span>`
        : `<span class="badge badge--teal">${icon("check")}Payment Confirmed</span>`
    }
    <span class="badge ${done ? "badge--teal" : "badge--neutral"}">${icon("pin")}${FULFILMENT_LABEL[state.step]}</span>`;
  $("[data-escrow-chip]").innerHTML =
    `${icon("shield")}${paymentPending ? "Escrow Pending" : done ? "Escrow Released (simulated)" : "Escrow Secured"}`;
}

function renderProtocol() {
  const step = state.step;
  const pill = $("[data-protocol-pill]");
  pill.className = `order-pill ${step >= 4 ? "order-pill--done" : step === 3 ? "order-pill--wait" : "order-pill--idle"}`;
  pill.textContent =
    step >= 4
      ? "Handover verified (simulated)"
      : step === 3
        ? "Awaiting Student Token Presentation"
        : paymentPending
          ? "Awaiting payment confirmation"
          : "Awaiting hub readiness";

  const input = $("#handover-token");
  const locked = state.attempts <= 0;
  const enabled = step === 3 && !locked;
  input.disabled = !enabled;
  $("[data-verify]").disabled = !enabled;
  $("[data-token-hint]").textContent =
    step < 3
      ? "The token field unlocks once the order is Ready for Collection."
      : step >= 4
        ? "Token accepted. No further entry is needed."
        : locked
          ? "Too many wrong attempts. In this simulation, use Reset demo to try again."
          : `Simulation only: the demo token for this order is ${DEMO_TOKEN}. ${state.attempts} ${state.attempts === 1 ? "attempt" : "attempts"} left.`;

  $("[data-token-result]").innerHTML =
    step >= 4
      ? `<div class="notice" role="status">${icon("check")}<p><strong>Handover verified.</strong> ${money(order.amount)} would now be credited to wallet ${e(order.walletId)}. Simulation only: no funds moved and no SMS was sent.</p></div>`
      : "";
}

function renderManifest() {
  const b = order.book;
  $("[data-manifest]").innerHTML = `
    <div class="order-book">
      <div class="order-cover"><img src="../${e(b.cover)}" alt="Cover of ${e(b.title)}" width="146" height="200"><span>${e(b.badge)}</span></div>
      <div class="order-book__info">
        <div class="order-chips"><span class="seller-code">${e(b.course)}</span><span class="seller-chip">Condition: ${e(b.condition)}</span></div>
        <small>Faculty Verified Copy</small>
        <h3>${e(b.title)}</h3>
        <p>${e(b.department)} • ${e(b.level)}</p>
        <dl class="order-facts">
          <div><dt>Format</dt><dd>${e(b.format)}</dd></div>
          <div><dt>ISBN-13</dt><dd><code>${e(b.isbn)}</code></dd></div>
          <div><dt>Annotations</dt><dd class="order-teal">${e(b.annotations)}</dd></div>
        </dl>
        <div class="order-book__price"><span>Quantity: <strong>${b.quantity} ${b.quantity === 1 ? "unit" : "units"}</strong></span><span>Agreed Price: <strong>${money(b.price)}</strong></span></div>
      </div>
    </div>`;
  $("[data-copy-count]").textContent =
    `${b.quantity} ${b.quantity === 1 ? "Copy" : "Copies"} Specified`;
}

function renderCustody() {
  const c = order.custody;
  const deposited = state.step >= 2;
  $("[data-custody]").innerHTML = `
    <span class="order-round">${icon("box")}</span>
    <div>
      <strong>Holding Custody: ${e(c.location)} <span class="order-tag">${e(c.locker)}</span></strong>
      <p>Assigned Attendant: <strong>${e(c.attendant)}</strong> (${e(c.attendantRole)})</p>
    </div>
    <span class="order-deposit ${deposited ? "" : "is-pending"}">${deposited ? `Deposit confirmed${state.times.deposit ? ` · ${e(state.times.deposit)}` : ""}` : "Awaiting deposit"}</span>`;
}

function renderStages() {
  $("[data-stages]").innerHTML = STAGES.map((stage, i) => {
    const status =
      i < state.step ? "done" : i === state.step ? "current" : "upcoming";
    const note =
      status === "done"
        ? state.times[stage.key]
          ? `${i === 3 ? "Handed over" : i === 2 ? "Active at Desk" : i === 1 ? "Deposited" : "Accepted"} · ${e(state.times[stage.key])}`
          : "Completed"
        : status === "current"
          ? e(stage.action)
          : "Locked";
    return `<button type="button" class="order-stage order-stage--${status}" data-stage="${i}" ${status === "current" ? "" : "disabled"} ${status === "current" ? 'aria-current="step"' : ""}>
      ${icon(status === "done" ? "check" : stage.icon)}<strong>${stage.title}</strong><small>${note}</small></button>`;
  }).join("");
  $("[data-stage-summary]").textContent =
    state.step >= 4
      ? "All stages complete. The handover has been verified (simulated)."
      : `Current status: ${FULFILMENT_LABEL[state.step]}. Next step: ${STAGES[state.step].title}.`;
}

function renderTransaction() {
  $("[data-transaction]").innerHTML = `
    <dl class="order-rows">
      <div><dt>Transaction Record</dt><dd><code>${e(order.id)}</code></dd></div>
      <div><dt>Academic Session</dt><dd>${e(order.session)}</dd></div>
      <div><dt>Order Placed</dt><dd>${e(order.placed)}</dd></div>
      <div><dt>Settlement Target</dt><dd>${e(order.settlementTarget)}</dd></div>
      <div><dt>Faculty Wallet ID</dt><dd><code>${e(order.walletId)}</code></dd></div>
    </dl>
    <div class="order-total"><span>Total Escrow Value</span><strong>${money(order.amount)}</strong><small>${paymentPending ? "Awaiting bank confirmation" : state.step >= 4 ? "Released (simulated)" : "100% Guaranteed"}</small></div>`;
}

function renderBuyer() {
  const b = order.buyer;
  $("[data-buyer]").innerHTML = `
    <div class="order-side-head"><h3>${icon("user")}Student Buyer Profile</h3><span class="seller-chip">Verified Student</span></div>
    <p class="order-muted">In line with RSU student privacy rules, buyer identity is masked to prevent academic bias.</p>
    <dl class="order-buyer">
      <div><dt>Matriculation Identifier &amp; Name</dt><dd><code>${e(b.matric)} • ${e(b.name)}</code></dd></div>
      <div><dt>Department &amp; Academic Level</dt><dd>${e(b.department)} (${e(b.level)})</dd></div>
      <div><dt>Direct Contact Channel</dt><dd class="order-teal">${icon("mail")}${e(b.channel)}</dd></div>
    </dl>
    <p class="order-muted">Student has signed the pledge acknowledging this is a physical peer-to-peer textbook handoff. No off-platform communication permitted.</p>`;
}

function renderTimeline() {
  const done = state.step >= 4;
  const items = [
    {
      title: "Order Placed & Escrow Funded",
      time: state.times.placed,
      text: paymentPending
        ? "Awaiting bank confirmation before escrow is funded."
        : `${money(order.amount)} held in a simulated escrow ledger.`,
      done: !paymentPending,
    },
    {
      title: "Lecturer Accepted Order",
      time: state.times.accept,
      text:
        state.step >= 1
          ? `${faculty.name} prepared learning materials.`
          : "Awaiting lecturer acceptance.",
      done: state.step >= 1,
    },
    {
      title: `Deposited at ${order.custody.location}`,
      time: state.times.deposit,
      text:
        state.step >= 2
          ? `Secured in ${order.custody.locker} under ${order.custody.attendant}.`
          : "Awaiting hub deposit.",
      done: state.step >= 2,
    },
    {
      title: "Token Verification & Handoff",
      time: state.times.handover,
      text: done
        ? "Student 6-digit token accepted (simulated)."
        : "Awaiting student 6-digit OTP code entry.",
      done,
    },
    {
      title: "Escrow Disbursed to Faculty",
      time: done ? state.times.handover : "",
      text: done
        ? `Simulated credit to ${faculty.name}'s wallet.`
        : "Instant disbursement into the faculty wallet.",
      done,
    },
  ];
  const current = items.findIndex((item) => !item.done);
  $("[data-timeline-stage]").textContent =
    `Stage ${Math.min(state.step + 1, 5)} of 5`;
  $("[data-timeline]").innerHTML = items
    .map((item, i) => {
      const kind = item.done ? "done" : i === current ? "current" : "pending";
      const label = item.done
        ? e(item.time)
        : kind === "current"
          ? state.step === 3
            ? "In Progress"
            : "Up next"
          : `Pending #${i}`;
      return `<li class="order-step order-step--${kind}"><span class="order-step__dot">${item.done ? icon("check") : ""}</span>
      <div><div class="order-step__head"><strong>${e(item.title)}</strong><small>${label}</small></div><p>${e(item.text)}</p></div></li>`;
    })
    .join("");
}

function renderAll() {
  renderHeader();
  renderProtocol();
  renderManifest();
  renderCustody();
  renderStages();
  renderTransaction();
  renderBuyer();
  renderTimeline();
}

/* ---------- Behaviour (all simulated) ---------- */
function advance(index) {
  if (index !== state.step) return;
  if (paymentPending) {
    toast(
      "Payment is not confirmed yet. This order can be accepted once the bank transfer is verified.",
      "error",
    );
    return;
  }
  if (index === 3) {
    $("#handover-token").scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    $("#handover-token").focus({ preventScroll: true });
    toast(
      "Enter the student's 6-digit handover token to confirm the handover.",
    );
    return;
  }
  if (index === 0 && !order.custody.assigned) {
    const custody = custodyFor(order.id, order.custody.location);
    Object.assign(order.custody, { ...custody, assigned: true });
  }
  const stage = STAGES[index];
  state.times[stage.key] = nowTime();
  state.step += 1;
  persist();
  renderAll();
  toast(
    `${stage.title} recorded (frontend simulation, nothing was saved or sent).`,
  );
}

$("[data-stages]").addEventListener("click", (event) => {
  const button = event.target.closest("[data-stage]");
  if (button && !button.disabled) advance(Number(button.dataset.stage));
});

const tokenInput = $("#handover-token");
tokenInput.addEventListener("input", () => {
  tokenInput.value = tokenInput.value.replace(/\D/g, "").slice(0, 6);
  setFieldError(tokenInput, "");
});

$("[data-token-form]").addEventListener("submit", (event) => {
  event.preventDefault();
  if (state.step !== 3 || state.attempts <= 0) return;
  const value = tokenInput.value.trim();
  if (!/^\d{6}$/.test(value)) {
    setFieldError(tokenInput, "Enter all 6 digits of the student's token.");
    tokenInput.focus();
    return;
  }
  if (value !== DEMO_TOKEN) {
    state.attempts -= 1;
    setFieldError(
      tokenInput,
      state.attempts > 0
        ? `Token does not match. ${state.attempts} ${state.attempts === 1 ? "attempt" : "attempts"} left.`
        : "Too many wrong attempts. Entry locked (simulation).",
    );
    toast("Token verification failed.", "error");
    renderProtocol();
    return;
  }
  setFieldError(tokenInput, "");
  tokenInput.value = "";
  state.times.handover = nowTime();
  state.token = formatToken(DEMO_TOKEN);
  state.step = 4;
  persist();
  renderAll();
  toast(
    `Handover verified. ${money(order.amount)} release simulated; no real funds moved.`,
  );
});

$("[data-reset]").addEventListener("click", () => {
  clearProgress(order.id);
  location.reload();
});

document.querySelectorAll("[data-print]").forEach((button) =>
  button.addEventListener("click", () => {
    if (button.dataset.print === "pdf")
      toast(
        'In the print dialog, choose "Save as PDF" to download the docket.',
      );
    window.print();
  }),
);

$("#crumb-id").textContent = order.id;
$("[data-yield]").textContent = money(order.amount);
$("#staff-name").textContent = faculty.name;

renderAll();

// Arriving from the orders list with #token: jump straight to the token field.
if (location.hash === "#token" && state.step === 3) {
  tokenInput.scrollIntoView({ block: "center" });
  tokenInput.focus({ preventScroll: true });
}
