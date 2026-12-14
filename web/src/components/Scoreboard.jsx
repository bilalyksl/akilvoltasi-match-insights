import { t, useLanguage } from '../lib/i18n';
import PlayerRoomLink from './PlayerRoomLink';
import { useState } from 'react';
import UserAvatar from './UserAvatar';

export default function Scoreboard({
  players,
  currentUserId,
  myPlayer,
  gamePlaying = false,
  questionIndex,
  speedrun = false,
  totalQuestions = 10,
  onThrowTomato,
  tomatoTargetId,
}) {
  useLanguage();
  const [throwingAt, setThrowingAt] = useState(null);
  const myTomatoes = myPlayer?.domates_hakki ?? 0;
  const canThrow = gamePlaying && myPlayer && myTomatoes > 0 && onThrowTomato;

  const ranked = [...players]
    .filter((p) => ['host', 'player'].includes(p.role))
    .sort((a, b) => b.score - a.score || (a.seat_number ?? 99) - (b.seat_number ?? 99));

  async function handleThrow(targetPlayer) {
    if (!canThrow || !myPlayer?.id) return;

    setThrowingAt(targetPlayer.id);
    try {
      await onThrowTomato(myPlayer.id, targetPlayer.id);
    } finally {
      setThrowingAt(null);
    }
  }

  return (
    <aside className="rounded-2xl border border-slate-700/60 bg-surface-elevated/90 p-4">
      <h2 className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase"> {t("Skor tablosu", "Scoreboard")} </h2>
      {canThrow && (
        <p className="mb-2 text-[10px] text-red-300/90"> {t("🍅 Kalan domates:", "🍅 Tomatoes left:")} {myTomatoes}
        </p>
      )}
      {questionIndex != null && !speedrun && (
        <p className="mb-3 text-xs text-indigo-300">{t("Ortak soru", "Shared question")} {questionIndex + 1}</p>
      )}
      {speedrun && (
        <p className="mb-3 text-xs text-cyan-400">{t("Bireysel ilerleme", "Individual progress")}</p>
      )}
      <ul className="space-y-2">
        {ranked.map((p, i) => {
          const qProgress = (p.current_question_index ?? 0) + 1;
          const finished = (p.current_question_index ?? 0) >= totalQuestions;
          const isMe = p.user_id === currentUserId;
          const showTomatoBtn =
            canThrow && !isMe && p.role !== 'spectator';
          const isTomatoTarget = tomatoTargetId === p.id;

          return (
            <li
              key={p.id}
              className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-all ${
                isMe
                  ? 'border border-indigo-500/40 bg-indigo-500/15'
                  : 'bg-surface-muted/60'
              } ${isTomatoTarget ? 'animate-pulse border-red-500/60 bg-red-500/20' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="w-5 shrink-0 text-xs text-slate-500">{i + 1}</span>
                <UserAvatar
 userId={p.user_id} roomNewTab={true}
                  avatarUrl={p.avatar_url}
                  username={p.display_name}
                  equippedTitle={p.equipped_title}
                  equippedFrame={p.equipped_frame}
                  size="sm"
                  showTitle={false}
                />
                <span className="truncate font-medium text-white">
                  <PlayerRoomLink userId={p.user_id} username={p.display_name} newTab={true}>{p.display_name}</PlayerRoomLink>
                  {p.role === 'host' && (
                    <span className="ml-1 text-[10px] text-amber-400">★</span>
                  )}
                  {p.active_debuff === 'tomato' && (
                    <span className="ml-1" title={t("Domates yedi", "Hit by a tomato")}>
                      🍅
                    </span>
                  )}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {showTomatoBtn && (
                  <button
                    type="button"
                    title={t('{player} adlı oyuncuya domates at', 'Throw a tomato at {player}', {player:p.display_name})}
                    disabled={throwingAt != null}
                    onClick={() => handleThrow(p)}
                    className="flex size-7 items-center justify-center rounded-lg border border-red-500/40 bg-red-500/15 text-sm transition hover:scale-110 hover:bg-red-500/30 active:scale-95 disabled:opacity-40"
                  >
                    {throwingAt === p.id ? '…' : '🍅'}
                  </button>
                )}
                {speedrun && (
                  <span className="text-[10px] text-cyan-500 tabular-nums">
                    {finished ? t("Bitti", "Finished") : t("S{progress}", "Q{progress}", {progress: qProgress})}
                  </span>
                )}
                {!speedrun && p.state === 'answered' && (
                  <span className="text-[10px] text-emerald-400">✓</span>
                )}
                <span className="min-w-[2ch] font-bold text-indigo-300 tabular-nums">
                  {p.score}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
