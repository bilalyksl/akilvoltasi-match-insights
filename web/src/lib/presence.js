import { supabase } from './supabaseClient';

let identity = '', lastAttempt = 0, inflight = null, leaving = null;
const stopped = new Set();

export function presenceArea(pathname) {
  const match = pathname.match(/^\/(lobby|game)\/([0-9a-f-]{36})(?:\/|$)/i);
  if (match) return { p_area: match[1].toLowerCase(), p_room_id: match[2] };
  const section = pathname.split('/')[1];
  return {
    p_area: section === 'admin' ? 'admin' : ['world', 'ecosystem', 'studio', 'packs', 'clubs'].includes(section) ? 'world' : ['store', 'shop'].includes(section) ? 'store' : section === 'profile' ? 'profile' : ['', 'menu', 'home'].includes(section) ? 'home' : 'other',
    p_room_id: null,
  };
}

// Also bounds waiting for Auth's storage lock, before fetch can start.
async function boundedRpc(name, args, timeout) {
  const controller = new AbortController();
  let timer;
  try {
    await Promise.race([
      Promise.resolve(supabase.rpc(name, args).abortSignal(controller.signal)),
      new Promise(resolve => { timer = setTimeout(() => { controller.abort(); resolve(); }, timeout); }),
    ]);
  } catch { /* Presence must never interrupt play or logout. */ }
  finally { clearTimeout(timer); }
}

export async function pulsePresence(key, area) {
  if (identity !== key) { identity = key; lastAttempt = 0; }
  if (stopped.has(key) || inflight || Date.now() - lastAttempt < 30000) return;
  lastAttempt = Date.now();
  const task = boundedRpc('presence_heartbeat', area, 6000);
  inflight = task;
  try { await task; } finally { if (inflight === task) inflight = null; }
}

export async function leavePresence() {
  const key = identity;
  if (key) stopped.add(key);
  if (leaving?.key === key) return leaving.task;
  const task = (async () => {
    // Finish the pulse already on the wire before marking explicit departure.
    await inflight;
    if (identity === key) await boundedRpc('presence_leave', undefined, 4000);
  })();
  leaving = { key, task };
  try { await task; } finally { if (leaving?.task === task) leaving = null; }
}

// Auth sign-out can fail while keeping the session. Resume monitoring only
// when that failure is known, after leavePresence has already completed.
export function resumePresence() {
  stopped.delete(identity);
  lastAttempt = 0;
}
