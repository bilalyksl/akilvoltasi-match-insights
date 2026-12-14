import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { errorMessage } from '../../services/progressionService';
import { useLanguage } from '../../lib/i18n';
import { localizeWorldView } from '../../lib/worldLocale';

export function useEcosystemRpc<T>(name: string, initial: Record<string, unknown> = {}) {
  const language = useLanguage();
  const key = JSON.stringify(initial);
  const scope = useMemo(() => ({ active: false, locked: false, version: 0 }), [name, key]);
  const [state, setState] = useState({ scope, data: null as T | null, busy: false, error: '', ready: false });
  const call = useCallback(async (args?: Record<string, unknown>, replace = true, rpcName = name) => {
    if (!scope.active || scope.locked) return undefined;
    scope.locked = true;
    const version = ++scope.version;
    setState(previous => ({ ...previous, scope, busy: true, error: '' }));
    try {
      const result = await supabase.rpc(rpcName, args ?? JSON.parse(key));
      if (!scope.active || version !== scope.version) return undefined;
      if (result.error) throw result.error;
      setState(previous => ({ scope, data: replace ? result.data as T : previous.data, busy: false, error: '', ready: true }));
      return result.data as T;
    } catch (err) {
      if (scope.active && version === scope.version) setState(previous => ({ ...previous, busy: false, error: errorMessage(err), ready: true }));
      return undefined;
    } finally { if (version === scope.version) scope.locked = false; }
  }, [key, name, scope]);
  useEffect(() => {
    scope.active = true;
    setState({ scope, data: null, busy: false, error: '', ready: false });
    void call();
    return () => { scope.active = false; scope.version++; scope.locked = false; };
  }, [call, scope]);
  const visible = state.scope === scope ? state : { data: null, busy: false, error: '', ready: false };
  const data = useMemo(() => name.startsWith('world_') ? localizeWorldView(visible.data, language) : visible.data, [visible.data, name, language]);
  return { ...visible, data, call };
}
