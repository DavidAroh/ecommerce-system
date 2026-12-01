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
        showToast("Verification token copied");
      } catch (error) {
        const helper = document.createElement("textarea");
        helper.value = token;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();

        try {
          document.execCommand("copy");
          showToast("Verification token copied");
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

      showToast("Tracking " + value);
    });
  }

  /* View desk directions -- bring the campus map into view. */
  const directionsButton = document.getElementById("directionsBtn");
  const mapWrap = document.querySelector(".map-wrap");

  if (directionsButton) {
    directionsButton.addEventListener("click", function () {
      if (!mapWrap) return;
      mapWrap.scrollIntoView({ behavior: "smooth", block: "center" });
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
      showToast("Pickup desk notified");
    });
  }

  /* Call desk. */
  const callButton = document.getElementById("callDeskBtn");
  if (callButton) {
    callButton.addEventListener("click", function () {
      showToast("Calling the pickup desk");
    });
  }

  /* Freeze escrow. */
  const freezeButton = document.getElementById("freezeBtn");
  if (freezeButton) {
    freezeButton.addEventListener("click", function () {
      showToast("Escrow freeze request opened");
    });
  }

  /* Download slip. */
  const downloadButton = document.getElementById("downloadBtn");
  if (downloadButton) {
    downloadButton.addEventListener("click", function () {
      showToast("Preparing your escrow slip");
    });
  }

  /* Confirm receipt. */
  const confirmButton = document.getElementById("confirmBtn");
  if (confirmButton) {
    confirmButton.addEventListener("click", function () {
      showToast("Book receipt confirmation recorded");
    });
  }

  /* Help. */
  const helpButton = document.getElementById("helpBtn");
  if (helpButton) {
    helpButton.addEventListener("click", function () {
      showToast("Escrow help is on the way");
    });
  }

  /* Keep placeholder links from jumping to the top of the page. */
  document.querySelectorAll('a[href="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
    });
  });
})();
