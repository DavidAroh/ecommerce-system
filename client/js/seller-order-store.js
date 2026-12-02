// Simulated fulfilment progress, remembered for this browser tab only.
// Order fixtures live in seller-orders-data.js; this module only stores deltas.
export const DEMO_TOKEN = "882104";
export const MAX_TOKEN_ATTEMPTS = 5;

const STORAGE_KEY = "rsu.seller.order-progress.v1";

function readAll() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeAll(all) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage can be unavailable (private mode, quota); the preview then forgets changes.
  }
}

export function loadProgress(id) {
  return readAll()[id] ?? null;
}

export function saveProgress(id, patch) {
  const all = readAll();
  all[id] = { ...(all[id] || {}), ...patch };
  writeAll(all);
  return all[id];
}

export function clearProgress(id) {
  const all = readAll();
  delete all[id];
  writeAll(all);
}

export function clearAllProgress() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing persisted to clear.
  }
}
