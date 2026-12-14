import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { getMyProfile, errorMessage } from '../services/progressionService';
import type { ProfileSummary } from '../types/progression';

export function useProfileSummary() {
  const [data, setData] = useState<ProfileSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const previous = useRef<number | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++generation.current;
    try {
      const result = await getMyProfile();
      if (request !== generation.current) return undefined;
      if (previous.current !== null && result.profile.level > previous.current) setLevelUp(result.profile.level);
      previous.current = result.profile.level;
      setData(result); setError('');
      return true;
    } catch (err) {
      if (request !== generation.current) return undefined;
      setError(errorMessage(err)); return false;
    }
    finally { if (request === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let initialTimer: ReturnType<typeof setTimeout>;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { if (active) void refresh(); }, 150); };
    const start = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!active) return;
      const userId = sessionData.session?.user.id;
      if (!userId) { void refresh(); return; }
      channel = supabase.channel(`profile-summary:${userId}:${crypto.randomUUID()}`);
      for (const table of ['profiles', 'user_rewards', 'user_achievements']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `${table === 'profiles' ? 'id' : 'user_id'}=eq.${userId}` }, schedule);
      }
      // Subscribe before the one snapshot request; retain an HTTP fallback if realtime is offline.
      initialTimer = setTimeout(() => { if (active) void refresh(); }, 1000);
      channel.subscribe(status => { if (active && status === 'SUBSCRIBED') { clearTimeout(initialTimer); schedule(); } });
    };
    void start().catch(err => { if (active) { setError(errorMessage(err)); setLoading(false); } });
    return () => { active = false; generation.current++; clearTimeout(timer); clearTimeout(initialTimer); if (channel) void supabase.removeChannel(channel); };
  }, [refresh]);
  return { data, loading, error, refresh, levelUp };
}
