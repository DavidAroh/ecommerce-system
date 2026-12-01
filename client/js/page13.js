import { initContributorUI } from "./contributor-ui.js";
initContributorUI();

/* ============================================================
   RSU Academic Book Marketplace -- Page 13 interactions
   ============================================================ */

(function () {
  "use strict";

  const toast = document.getElementById("toast");
  let toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2400);
  }

  /* Copy the six-digit verification token. */
  const copyButton = document.getElementById("copyToken");
  const otpCode = document.getElementById("otpCode");

  if (copyButton && otpCode) {
    copyButton.addEventListener("click", async function () {
      const token = otpCode.textContent.replace(/[^0-9]/g, "");

      try {
        await navigator.clipboard.writeText(token);
        showToast("Sample code copied; not valid for a real handover");
      } catch (error) {
        const helper = document.createElement("textarea");
        helper.value = token;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();

        try {
          if (!document.execCommand("copy"))
            throw new Error("Copy unavailable");
          showToast("Sample code copied; not valid for a real handover");
        } catch (fallbackError) {
          showToast("Unable to copy the token");
        }

        document.body.removeChild(helper);
      }
    });
  }

  /* Track form -- basic lookup feedback. */
  const trackForm = document.getElementById("trackForm");
  const trackInput = document.getElementById("trackId");

  if (trackForm && trackInput) {
    trackForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const value = trackInput.value.trim();

      if (!value) {
        trackInput.focus();
        trackForm.classList.remove("is-shaking");
        void trackForm.offsetWidth;
        trackForm.classList.add("is-shaking");
        return;
      }

      showToast("Preview only — no order lookup was made for " + value);
    });
  }

  /* View desk directions -- bring the campus map into view. */
  const directionsButton = document.getElementById("directionsBtn");
  const mapWrap = document.querySelector(".map-wrap");

  if (directionsButton) {
    directionsButton.addEventListener("click", function () {
      if (!mapWrap) return;
      mapWrap.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "center",
      });
      mapWrap.classList.add("is-highlighted");
      window.setTimeout(function () {
        mapWrap.classList.remove("is-highlighted");
      }, 1400);
    });
  }

  /* Notify the desk. */
  const notifyButton = document.getElementById("notifyBtn");
  if (notifyButton) {
    notifyButton.addEventListener("click", function () {
      showToast("Preview only — no pickup desk was notified");
    });
  }

  /* Call desk. */
  const callButton = document.getElementById("callDeskBtn");
  if (callButton) {
    callButton.addEventListener("click", function () {
      showToast("Preview only — no phone call was started");
    });
  }

  /* Freeze escrow. */
  const freezeButton = document.getElementById("freezeBtn");
  if (freezeButton) {
    freezeButton.addEventListener("click", function () {
      showToast("Escrow is not enabled; no freeze request was made");
    });
  }

  /* Download slip. */
  const downloadButton = document.getElementById("downloadBtn");
  if (downloadButton) {
    downloadButton.addEventListener("click", function () {
      showToast("PDF download is not implemented; no file was created");
    });
  }

  /* Confirm receipt. */
  const confirmButton = document.getElementById("confirmBtn");
  if (confirmButton) {
    confirmButton.addEventListener("click", function () {
      showToast(
        "Preview only — no receipt was recorded and no funds were released",
      );
    });
  }

  /* Help. */
  const helpButton = document.getElementById("helpBtn");
  if (helpButton) {
    helpButton.addEventListener("click", function () {
      showToast("Preview only — no support request was sent");
    });
  }

  /* Keep placeholder links from jumping to the top of the page. */
  document.querySelectorAll('a[href="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
    });
  });
})();
