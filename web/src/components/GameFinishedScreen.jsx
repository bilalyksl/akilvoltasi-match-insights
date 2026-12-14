import { t, useLanguage } from '../lib/i18n';
import PlayerRoomLink from './PlayerRoomLink';
import { useEffect, useRef, useMemo } from 'react';
import { useAuth } from './AuthBootstrap';
import './postmatch.css';
import PlayerAvatar from './PlayerAvatar';
import PostmatchActions from './PostmatchActions';
import { triggerConfetti } from '../services/confettiService';
import { getSeatedPlayers } from '../services/gameService';

export default function GameFinishedScreen({
  payout,
  players,
  userId,
  gameMode,
  roomId: sourceRoomId,
}) {
  useLanguage();
  const confettiFiredRef = useRef(false);
  const ranked = useMemo(() => [...getSeatedPlayers(players ?? [])].sort((a, b) => b.score - a.score), [players]);
  const { user } = useAuth() ?? {};
  const member = !!user && !user.is_anonymous;
  const bestScore = ranked[0]?.score ?? 0;
  const leaders = ranked.filter(p => p.score === bestScore);
  const winner = leaders.length === 1 && bestScore > 0 ? leaders[0] : null;
  const mine = ranked.find(p => p.user_id === userId);
  const myRank = mine ? ranked.filter(p => p.score > mine.score).length + 1 : null;
  const roomId = sourceRoomId ?? ranked[0]?.room_id;
  const title = !ranked.length ? t("Maç tamamlandı", "Match complete") : bestScore === 0 ? t("Bu maçta puan çıkmadı", "No points scored this match") : leaders.length > 1 ? t("Zirve paylaşıldı!", "A tie at the top!") : winner?.user_id === userId ? t("Bu turun lideri sensin!", "You’re leading this round!") : t("Bu tur tamamlandı", "Round complete");

  useEffect(() => {
    if (confettiFiredRef.current) return;
    confettiFiredRef.current = true;
    if (bestScore > 0) triggerConfetti();
  }, [bestScore]);

  return (
    <div className="postmatch relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-700/60 bg-surface-elevated p-8 text-center shadow-xl">
        <p className="text-sm font-medium tracking-widest text-emerald-400 uppercase"> {t("Oyun bitti", "Game over")} </p>
        {payout && <p className="my-3 text-neonYellow">{t("Büyük Rest · Kasa:", "High Stakes · Pool:")} {payout.pot} {t("Coin · Dağıtılan:", "Coins · Awarded:")} {payout.paid} {t("· Yakılan:", "· Removed:")} {payout.burned}<br />{t("Kazancın:", "Your winnings:")} {payout.awards?.[userId] ?? 0} Coin</p>}
        {gameMode === 'speedrun' && (
          <p className="mt-1 text-xs text-cyan-400">{t("Zamana Karşı modu", "Speedrun mode")}</p>
        )}
        {gameMode === 'ben_bilirim' && (
          <p className="mt-1 text-xs text-amber-400">{t("Ben Bilirim modu", "Word Arena mode")}</p>
        )}

        <p className="mt-3 text-sm text-slate-400"> {t("Sonuçları incele; aynı ekiple devam etmek için rövanşa katıl.", "Review the results and join a rematch with the same group.")} </p>

        <h1 className="postmatch__title">{title}</h1>
        {leaders.length > 1 && bestScore > 0 && <p className="postmatch__summary">{leaders.map(p => p.display_name).join(' · ')} — {bestScore} {t("puanla ortak birinci.", "points, tied for first.")}</p>}
        {mine && <section aria-label={t("Senin maç özetin", "Your match summary")} className="postmatch__personal"><strong>{mine.score} {t("puan", "points")}</strong><span>{myRank}{t(". sıra", "place")}{ranked.filter(p => p.score === mine.score).length > 1 ? t(" (eşit puan)", " (tied score)") : ''}</span><p>{bestScore === 0 ? t("Yeni tur, yeni bir başlangıç.", "New round, fresh start.") : myRank === 1 ? t("Bu maçın en yüksek puanına ulaştın.", "You reached the highest score this match.") : t("Liderle aranda ", "You’re ") + (bestScore - mine.score) + t(" puan var.", " points behind the leader.")}</p></section>}
        {winner && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <PlayerAvatar
              userId={winner.user_id} roomNewTab={true} displayName={winner.display_name}
              avatarUrl={winner.avatar_url}
              size="xl"
              isHost={winner.role === 'host'}
            />
            <p className="text-lg font-semibold text-amber-300">
              🏆 <PlayerRoomLink userId={winner.user_id} username={winner.display_name} newTab>{winner.display_name}</PlayerRoomLink>
              {winner.user_id === userId && (
                <span className="text-indigo-300"> {t("(Sen kazandın!)", "(You won!)")}</span>
              )}
            </p>
          </div>
        )}
        <h2 className="mt-4 text-2xl font-bold text-white">{t("Sıralama", "Ranking")}</h2>
        <ol className="mt-6 space-y-3 text-left">
          {ranked.map((p) => (
            <li
              key={p.id}
              className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 ${
                p.score === bestScore && bestScore > 0
                  ? 'border border-amber-500/40 bg-amber-500/15'
                  : 'bg-surface-muted'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="w-5 shrink-0 text-xs text-slate-500">{ranked.filter(other => other.score > p.score).length + 1}</span>
                <PlayerAvatar
                  userId={p.user_id} roomNewTab={true} displayName={p.display_name}
                  avatarUrl={p.avatar_url}
                  size="sm"
                  isHost={p.role === 'host'}
                />
                <span className="truncate font-medium text-white">
                  <PlayerRoomLink userId={p.user_id} username={p.display_name} newTab={true}>{p.display_name}</PlayerRoomLink>
                  {p.user_id === userId && (
                    <span className="ml-1 text-sm text-indigo-300">{t("(Sen)", "(You)")}</span>
                  )}
                </span>
              </div>
              <span className="shrink-0 font-bold text-indigo-300">{p.score} {t("puan", "points")}</span>
            </li>
          ))}
        </ol>

        <PostmatchActions key={roomId} roomId={roomId ?? ''} member={member} canRematch={!!mine} />
      </div>
    </div>
  );
}
