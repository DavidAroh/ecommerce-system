import { initUI } from './ui.js';
export function initScaffold() {
  initUI();
  // TODO FR-01–FR-34: connect each page in its prescribed milestone; the visible notice is intentional.
  const notice = document.querySelector('[data-scaffold]');
  if (notice) notice.textContent = 'This page is reserved for the next implementation milestones. The shared layout and visual tokens are ready; no shopping or account action is available here yet.';
}
