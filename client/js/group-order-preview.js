import { initMarketplace } from "./marketplace.js";

initMarketplace();

const form = document.querySelector("[data-demo-join]");
const joined = document.querySelector("[data-demo-joined]");
const confirmation = document.querySelector("[data-demo-result]");
const cancel = document.querySelector("[data-demo-cancel]");
const progress = document.querySelector("progress");
const count = document.querySelector("[data-demo-count]");
const initialCount = progress.value;

function updateCount(value) {
  progress.value = value;
  count.textContent = `${value} of ${progress.max} sample places filled`;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const pickup = form.elements.pickup.selectedOptions[0];
  confirmation.textContent = `You joined the sample batch for ${pickup.textContent}.`;
  updateCount(initialCount + 1);
  form.hidden = true;
  joined.hidden = false;
  confirmation.focus();
});

cancel.addEventListener("click", () => {
  form.reset();
  updateCount(initialCount);
  joined.hidden = true;
  form.hidden = false;
  form.elements.pickup.focus();
});

form.inert = false;
