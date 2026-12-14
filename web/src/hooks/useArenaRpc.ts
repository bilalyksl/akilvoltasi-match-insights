import { useLanguage } from '../lib/i18n.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { errorMessage } from '../services/progressionService';
import { createRefreshScheduler } from '../lib/refreshScheduler';

export function useArenaRpc<T>(name: string, args: Record<string, string> = {}, tables: string[] = [], refreshMs = 100) {
  useLanguage();
  const argsKey = JSON.stringify(args), tablesKey = tables.join(',');
  // Requests and mutations belong to one RPC/argument scope, never the next screen.
  const scope = useMemo(() => ({ active: false, version: 0, mutation: 0, locked: false }), [name, argsKey]);
  const [state, setState] = useState({ scope, data: null as T | null, error: null as unknown, busy: false, ready: false, connected: false });
  const update = useCallback((patch: Partial<Omit<typeof state, 'scope'>>) => {
    if (scope.active) setState(previous => previous.scope === scope ? { ...previous, ...patch } : previous);
  }, [scope]);
  const load = useCallback(async () => {
    if (!scope.active) return;
    const current = ++scope.version;
    try {
      const result = await supabase.rpc(name, JSON.parse(argsKey) as Record<string,string>);
      if (!scope.active || current !== scope.version) return;
      if (result.error) update({ error: result.error });
      else update({ data: result.data as T, error: '' });
    } catch(err) { if (scope.active && current === scope.version) update({ error: err }); }
    finally { if (scope.active && current === scope.version) update({ ready: true }); }
  }, [name, argsKey, scope, update]);
  useEffect(() => {
    scope.active = true;
    scope.locked = false;
    scope.mutation++;
    setState(previous => previous.scope === scope ? { ...previous, busy: false, connected: false } : { scope, data: null, error: '', busy: false, ready: false, connected: false });
    let active = true;
    const queue = createRefreshScheduler(async () => { if (active && !document.hidden) await load(); }, refreshMs);
    const reload = () => { if (active && !document.hidden) queue.request(); };
    let channel = tablesKey ? supabase.channel('arena:' + crypto.randomUUID()) : null;
    for (const spec of tablesKey.split(',').filter(Boolean)) {
      const [table, filter] = spec.split('|');
      channel = channel!.on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? {filter} : {}) }, reload);
    }
    channel?.subscribe(status => { if (!active) return; update({ connected: status === 'SUBSCRIBED' }); if (status === 'SUBSCRIBED') reload(); });
    void load(); window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', reload);
    return () => {
      active = false; scope.active = false; scope.version++; scope.mutation++;
      queue.stop(); window.removeEventListener('focus', reload); document.removeEventListener('visibilitychange', reload);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [load, tablesKey, refreshMs, scope, update]);
  const act = async (rpc: string, params: Record<string, unknown>): Promise<unknown> => {
    if (!scope.active || scope.locked) return undefined;
    const current = ++scope.mutation;
    scope.locked = true; update({ busy: true, error: '' });
    try {
      const result = await supabase.rpc(rpc, params);
      if (!scope.active || current !== scope.mutation) return undefined;
      if (result.error) throw result.error;
      await load();
      return scope.active && current === scope.mutation ? result.data : undefined;
    } catch (err) {
      if (scope.active && current === scope.mutation) update({ error: err });
      return undefined;
    } finally {
      if (scope.active && current === scope.mutation) { scope.locked = false; update({ busy: false }); }
    }
  };
  const visible = state.scope === scope ? state : { data: null, error: '', busy: false, ready: false, connected: false };
  return { data: visible.data, error: visible.error ? errorMessage(visible.error) : '', busy: visible.busy, ready: visible.ready, connected: visible.connected, load, act };
}
