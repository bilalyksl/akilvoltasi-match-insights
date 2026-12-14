import { t, useLanguage } from '../lib/i18n';
import { GameThemeSurface } from '../components/GameThemes';
import { lazy, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { SabotageArena } from '../components/Sabotage';
import { errorMessage } from '../services/progressionService';
const Game=lazy(() => import('./Game'));
const RiskGame=lazy(() => import('./RiskGame'));
export default function GameRouter() {
  useLanguage();
  const { roomId }=useParams();
  return <GameThemeSurface context="question"><RoomGame key={roomId} roomId={roomId}/></GameThemeSurface>;
}

function RoomGame({ roomId }: { roomId: string | undefined }) {
  useLanguage();
  const [room,setRoom]=useState<{game_mode:string;status:string}|null>(null),[error,setError]=useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!roomId) return;
    let active = true, version = 0;
    setError('');
    const load = async () => {
      const current = ++version;
      try {
        const result = await supabase.from('rooms').select('game_mode,status').eq('id',roomId).single();
        if (!active || current !== version) return;
        if (result.error) throw result.error;
        setRoom(result.data);
        setError('');
      } catch (err) {
        if (active && current === version) setError(errorMessage(err));
      }
    };
    void load();
    const channel = supabase.channel(`game-router:${roomId}`)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'rooms',filter:`id=eq.${roomId}`},() => void load())
      .subscribe();
    return () => { active=false; void supabase.removeChannel(channel); };
  }, [roomId, attempt]);
  if(!room || !roomId)return <section className="mx-auto max-w-lg p-8 space-y-4" aria-label={t("Oyun bağlantısı", "Game connection")}>
    <p role={error?'alert':'status'}>{error || t("Oyun yükleniyor…", "Loading the game…")}</p>
    {error && <div className="flex flex-wrap items-center gap-4">
      <button className="rounded-xl bg-neonCyan px-4 py-3 font-black text-black" onClick={() => { setError(''); setAttempt(value => value + 1); }}>{t("Tekrar dene", "Try again")}</button>
      <Link className="text-neonCyan underline" to={`/lobby/${roomId}`}>{t("Lobiye dön", "Back to lobby")}</Link>
    </div>}
  </section>;
  const game=room.game_mode==='risk_zinciri'?<RiskGame roomId={roomId}/>:<Game/>;
  return room.status==='playing'?<SabotageArena roomId={roomId}>{game}</SabotageArena>:game;
}
