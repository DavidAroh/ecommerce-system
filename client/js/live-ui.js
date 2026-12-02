import { api } from "./api.js";
import { getUser, redirectToLogin, logout, updateUser } from "./auth.js";
import { escapeHTML as e, href, toast, initUI } from "./ui.js";
export { e, href, toast };
export function errorState(target, error) {
  target.innerHTML =
    '<div class="notice" role="alert"><p>' +
    e(error.message || "This request could not be completed.") +
    '</p><button class="btn btn--secondary" type="button" data-reload>Retry</button></div>';
  target
    .querySelector("[data-reload]")
    ?.addEventListener("click", () => location.reload());
}
export async function signedIn(roles) {
  if (!getUser()) {
    redirectToLogin();
    return null;
  }
  let me;
  try {
    me = await api("/me");
  } catch (error) {
    if (error.status !== 401) errorState(document.querySelector("main"), error);
    return null;
  }
  updateUser(me);
  if (roles && !roles.includes(me.role)) {
    location.assign(href("account.html"));
    return null;
  }
  return me;
}
export function formButton(form, busy) {
  const button = form.querySelector("[type=submit],button:not([type])");
  if (button) button.disabled = busy;
  form.setAttribute("aria-busy", String(busy));
}
export function handle(form, work) {
  form.inert = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.getAttribute("aria-busy") === "true" || !form.reportValidity())
      return;
    const message = form.querySelector("[data-form-error]");
    if (message) message.textContent = "";
    formButton(form, true);
    try {
      await work(new FormData(form));
    } catch (error) {
      for (const issue of Array.isArray(error.details) ? error.details : []) {
        const input = form.elements.namedItem(issue.field?.split(".").at(-1));
        if (input?.setCustomValidity) {
          input.setCustomValidity(issue.message);
          input.addEventListener("input", () => input.setCustomValidity(""), {
            once: true,
          });
        }
      }
      form.reportValidity();
      if (message) message.textContent = error.message;
      else toast(error.message, "error");
    } finally {
      formButton(form, false);
    }
  });
}
export function pager(host, meta, load) {
  host.replaceChildren();
  for (const [label, next, off] of [
    ["Previous", meta.page - 1, meta.page === 1],
    ["Next", meta.page + 1, meta.page >= meta.pages],
  ]) {
    const b = document.createElement("button");
    b.className = "btn btn--secondary";
    b.type = "button";
    b.textContent = label;
    b.disabled = off;
    b.onclick = () => load(next);
    host.append(b);
  }
  host.insertAdjacentHTML(
    "beforeend",
    "<span> Page " +
      meta.page +
      " of " +
      Math.max(meta.pages, 1) +
      " · " +
      meta.total +
      " records</span>",
  );
}
export function field(label, name, type = "text", value = "", required = true) {
  return (
    '<label class="field">' +
    e(label) +
    '<input name="' +
    e(name) +
    '" type="' +
    type +
    '" value="' +
    e(value) +
    '" ' +
    (required ? "required" : "") +
    "></label>"
  );
}
export function selectField(label, name, options, value = "") {
  return (
    '<label class="field">' +
    e(label) +
    '<select name="' +
    e(name) +
    '">' +
    options
      .map(
        ([id, text]) =>
          '<option value="' +
          e(id) +
          '" ' +
          (String(id) === String(value) ? "selected" : "") +
          ">" +
          e(text) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
export function setupLiveUI() {
  initUI();
  document
    .querySelectorAll("[data-logout]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          logout().catch((error) => toast(error.message, "error"))),
    );
}
