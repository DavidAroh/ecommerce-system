
// ==========================================
// RSU MARKETPLACE — HUB CUSTODIAN TERMINAL
// ==========================================

// TOAST NOTIFICATIONS

const toast = document.getElementById("toast");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}


// ==========================================
// TOKEN VERIFICATION
// ==========================================

const tokenInput = document.getElementById("tokenInput");
const matchStatus = document.getElementById("matchStatus");

function verifyToken() {
  const token = tokenInput.value.trim();

  if (!token) {
    showToast("Please scan or enter a student token.");
    return;
  }

  if (token.toUpperCase() === "#RSU-2025-88319") {
    matchStatus.textContent = "Matched #1";
    matchStatus.className = "pill green-pill";
    showToast("Student token successfully matched.");
  } else {
    matchStatus.textContent = "No Match";
    matchStatus.className = "pill";
    showToast("Token not found. Please verify the reference.");
  }
}

tokenInput.addEventListener("keydown", function(event) {
  if (event.key === "Enter") {
    verifyToken();
  }
});

document.getElementById("manualEntryBtn").addEventListener("click", () => {
  tokenInput.focus();
  tokenInput.select();
  showToast("Manual token entry enabled.");
});


// ==========================================
// HUD BEEP TOGGLE
// ==========================================

const beepToggle = document.getElementById("beepToggle");
let beepEnabled = true;

beepToggle.addEventListener("click", () => {
  beepEnabled = !beepEnabled;

  beepToggle.textContent = beepEnabled
    ? "◖ HUD Beep: On"
    : "◖ HUD Beep: Off";

  showToast(beepEnabled ? "HUD sound enabled." : "HUD sound disabled.");
});


// ==========================================
// OTP INPUT NAVIGATION
// ==========================================

const otpInputs = document.querySelectorAll(".otp-inputs input");

otpInputs.forEach((input, index) => {
  input.addEventListener("input", () => {
    if (input.value.length === 1 && index < otpInputs.length - 1) {
      otpInputs[index + 1].focus();
    }
  });

  input.addEventListener("keydown", event => {
    if (
      event.key === "Backspace" &&
      input.value === "" &&
      index > 0
    ) {
      otpInputs[index - 1].focus();
    }
  });
});


// ==========================================
// PHYSICAL CUSTODY AUDIT
// ==========================================

const auditCheckboxes = document.querySelectorAll(
  ".audit-item input[type='checkbox']"
);

const auditProgress = document.getElementById("auditProgress");

function updateAuditProgress() {
  const total = auditCheckboxes.length;

  const completed = [...auditCheckboxes].filter(
    checkbox => checkbox.checked
  ).length;

  auditProgress.textContent =
    `Mandatory (${completed} of ${total} Verified)`;

  if (completed === total) {
    auditProgress.style.background = "#d1fae5";
    auditProgress.style.color = "#047857";
  } else {
    auditProgress.style.background = "#fef3c7";
    auditProgress.style.color = "#92400e";
  }
}

auditCheckboxes.forEach(checkbox => {
  checkbox.addEventListener("change", updateAuditProgress);
});

updateAuditProgress();


// ==========================================
// AUTHORIZE PHYSICAL HANDOVER
// ==========================================

const authorizeBtn = document.getElementById("authorizeBtn");

authorizeBtn.addEventListener("click", () => {
  const allVerified = [...auditCheckboxes].every(
    checkbox => checkbox.checked
  );

  if (!allVerified) {
    showToast("Complete all four custody checks before authorization.");
    return;
  }

  if (!confirm(
    "Confirm physical receipt of the consignment and authorize escrow release?"
  )) {
    return;
  }

  authorizeBtn.textContent = "✓ Handover Authorized";
  authorizeBtn.style.background = "#008b7e";
  authorizeBtn.disabled = true;

  matchStatus.textContent = "Released";
  matchStatus.className = "pill green-pill";

  showToast("Handover authorized successfully. Demo mode: no actual payment was made.");
});


// ==========================================
// PRINT HANDOVER SLIP
// ==========================================

document.getElementById("slipBtn").addEventListener("click", () => {
  window.print();
});


// ==========================================
// FLAG DEFECTIVE CONSIGNMENT
// ==========================================

document.getElementById("flagBtn").addEventListener("click", () => {
  const confirmed = confirm(
    "Flag this consignment as defective and reject the handover?"
  );

  if (confirmed) {
    showToast("Consignment flagged for inspection.");
  }
});


// ==========================================
// FREEZE TOKEN
// ==========================================

document.getElementById("freezeBtn").addEventListener("click", () => {
  const confirmed = confirm(
    "Report suspected impersonation and freeze this token?"
  );

  if (confirmed) {
    matchStatus.textContent = "FROZEN";
    matchStatus.className = "pill";
    showToast("Token flagged for security review. Demo mode.");
  }
});


// ==========================================
// NAVIGATION PLACEHOLDERS
// ==========================================

document.querySelectorAll(".sidebar-nav a").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    document.querySelectorAll(".sidebar-nav a").forEach(item => {
      item.classList.remove("active");
    });

    link.classList.add("active");

    showToast(link.textContent.trim() + " selected.");
  });
});


// ==========================================
// INITIALIZATION
// ==========================================

console.log("RSU Hub Custodian Terminal initialized.");
console.log("Desk: B");
console.log("Scanner Node: DESK-B-TERMINAL-01");
console.log("Mode: Demonstration");
