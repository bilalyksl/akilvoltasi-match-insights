import { useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { createRefreshScheduler } from '../lib/refreshScheduler';

/** At most one ranking refresh per 15 seconds, including during event storms. */
export function subscribeLeaderboardRefresh(load: () => Promise<void>) {
  const queue = createRefreshScheduler(async () => { if (!document.hidden) await load(); }, 15_000);
  let healthy = false, stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  let eventTimer: ReturnType<typeof setTimeout> | undefined;
  const request = () => { if (!document.hidden) queue.request(); };
  const onEvent = () => {
    if (stopped || document.hidden || eventTimer !== undefined) return;
    eventTimer = setTimeout(() => { eventTimer = undefined; request(); }, Math.floor(Math.random() * 750));
  };
  const heartbeat = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { request(); heartbeat(); }, (healthy ? 60_000 : 15_000) + Math.floor(Math.random() * 3000));
  };
  const channel = supabase.channel(`ranking:${crypto.randomUUID()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, onEvent)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'leaderboard_settings' }, onEvent)
    .subscribe(status => {
      if (stopped) return;
      healthy = status === 'SUBSCRIBED';
      if (healthy) request();
      heartbeat();
    });
  request(); heartbeat();
  document.addEventListener('visibilitychange', onEvent);
  return () => {
    stopped = true; queue.stop(); clearTimeout(timer); clearTimeout(eventTimer);
    document.removeEventListener('visibilitychange', onEvent);
    void supabase.removeChannel(channel);
  };
}

export function useSabotageReconciliation(load: () => Promise<void>, connected: boolean) {
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(async () => {
        if (!document.hidden) await load();
        if (!stopped) schedule();
      }, connected ? 60_000 : 5_000);
    };
    schedule();
    return () => { stopped = true; clearTimeout(timer); };
  }, [load, connected]);
}
