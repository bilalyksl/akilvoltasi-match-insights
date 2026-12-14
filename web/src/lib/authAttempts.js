import { t } from './i18n.js';
// Browser feedback only. Supabase Auth enforces the server-side limits.
export function createAuthAttempts({ now = Date.now, storage = () => globalThis.localStorage } = {}) {
  const deadlines = new Map();
  const pending = new Set();
  const key = (kind) => `av-auth-wait-v1:${kind}`;
  function remaining(kind) {
    let until = deadlines.get(kind) || 0;
    try { until = Math.max(until, Number(storage()?.getItem(key(kind))) || 0); } catch { /* Storage can be disabled. */ }
    return Math.ceil(Math.min(120000, Math.max(0, until - now())) / 1000);
  }
  function defer(kind, seconds) {
    const until = now() + seconds * 1000;
    deadlines.set(kind, until);
    try { storage()?.setItem(key(kind), String(until)); } catch { /* Memory fallback. */ }
  }
  async function run(kind, operation) {
    const seconds = remaining(kind);
    if (pending.has(kind) || seconds) {
      throw Object.assign(new Error(t('Tekrar denemeden önce {seconds} saniye bekle.', 'Wait {seconds} seconds before trying again.', {seconds:seconds || 1})), { code: 'local_auth_cooldown' });
    }
    pending.add(kind);
    try {
      const result = await operation();
      defer(kind, kind === 'recovery' ? 120 : 0);
      return result;
    } catch (error) {
      const limited = error?.status === 429 || ['over_request_rate_limit', 'over_email_send_rate_limit'].includes(error?.code);
      defer(kind, limited ? (kind === 'recovery' ? 120 : 60) : 1);
      throw error;
    } finally { pending.delete(kind); }
  }
  return { remaining, run };
}
export const authAttempts = createAuthAttempts();
