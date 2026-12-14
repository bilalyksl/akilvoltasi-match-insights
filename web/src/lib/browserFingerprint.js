// Local demo. The collection function returns null and sends no data.
const choiceKey = 'av-browser-fingerprint-choice-v1';
const choiceEvent = 'av-fingerprint-choice';
const retentionMs = 30 * 86400000;
const attempts = new Set();
let volatileChoice = null;
export function readFingerprintChoice(storage, now = Date.now()) {
  let choice;
  try {
    choice = JSON.parse((storage ?? globalThis.localStorage).getItem(choiceKey) ?? 'null');
  } catch { choice = volatileChoice; }
  return choice && ['allow', 'decline'].includes(choice.value) && Number.isFinite(choice.expiresAt) && choice.expiresAt > now && choice.expiresAt <= now + retentionMs ? choice.value : null;
}
export function setFingerprintChoice(value) {
  if (!['allow', 'decline'].includes(value)) return;
  volatileChoice = { value, expiresAt: Date.now() + retentionMs };
  try { localStorage.setItem(choiceKey, JSON.stringify(volatileChoice)); } catch { /* The current choice still works when storage is unavailable. */ }
  window.dispatchEvent(new CustomEvent(choiceEvent, { detail: value }));
}
export function subscribeFingerprintChoice(callback) {
  const local = event => callback(event.detail);
  const other = event => { if (event.key === choiceKey) callback(readFingerprintChoice()); };
  window.addEventListener(choiceEvent, local); window.addEventListener('storage', other);
  return () => { window.removeEventListener(choiceEvent, local); window.removeEventListener('storage', other); };
}
export function claimFingerprintSession(sessionKey) {
  if (!sessionKey || attempts.has(sessionKey)) return false;
  attempts.add(sessionKey); return true;
}
export function orientationIndependentScreen(screen) {
  return [Number(screen.width) || 0, Number(screen.height) || 0].sort((a, b) => a - b);
}
export async function collectBrowserFingerprint() { return null; }
