import { t, useLanguage } from '../lib/i18n';
import PlayerRoomLink from './PlayerRoomLink';
import { useEffect } from 'react';
import { OPTION_LABELS, parseQuestionOptions } from '../services/gameService';
import PlayerAvatar from './PlayerAvatar';
import TomatoSplatterOverlay from './TomatoSplatterOverlay';

export default function CompetitorLiveCard({
  player,
  question,
  compact = false,
  playerFinished = false,
  camerasEnabled = false,
  cameraOnly = false,
  videoTrack = null,
  tomatoFlash = false,
}) {
  useLanguage();
  const options = parseQuestionOptions(question?.options);
  const qNum = (player.current_question_index ?? 0) + 1;
  const done = playerFinished;
  const showTomatoOverlay = Boolean(tomatoFlash);
  const videoContainerId = `agora-video-${player.seat_number}`;

  useEffect(() => {
    if (videoTrack && camerasEnabled) {
      try {
        videoTrack.stop();
      } catch {
        /* ignore */
      }
      videoTrack.play(videoContainerId);
    }
    return () => {
      if (videoTrack) {
        try {
          videoTrack.stop();
        } catch {
          /* ignore */
        }
      }
    };
  }, [videoTrack, player.seat_number, camerasEnabled, videoContainerId]);

  return (
    <div className="relative block w-full min-h-[200px] rounded-xl border border-slate-800 bg-slate-900">
      <div
        className={`relative flex min-h-[200px] flex-col overflow-hidden rounded-xl border border-slate-600/80 bg-slate-900/90 backdrop-blur-sm ${
          showTomatoOverlay ? 'border-red-500/50' : ''
        } ${compact ? 'p-3' : 'p-4'}`}
      >
        {showTomatoOverlay && (
          <div className="pointer-events-none absolute inset-0 z-20">
            <TomatoSplatterOverlay variant="card" />
          </div>
        )}

        <header className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            <PlayerAvatar
 userId={player.user_id} roomNewTab={true}
              displayName={player.display_name}
              avatarUrl={player.avatar_url}
              size="sm"
              isHost={player.role === 'host'}
            />
            <div className="min-w-0">
              <p className="truncate font-bold text-white">
                <PlayerRoomLink userId={player.user_id} username={player.display_name} newTab={true}>{player.display_name}</PlayerRoomLink>
                {player.role === 'host' && (
                  <span className="ml-1 text-[10px] text-amber-400">★</span>
                )}
              </p>
              <p className="text-[10px] text-slate-500">{t("Koltuk #", "Seat #")}{player.seat_number}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-cyan-300 tabular-nums">{player.score}</p>
            <p className="text-[10px] text-slate-500">{t("puan", "points")}</p>
          </div>
        </header>

        {camerasEnabled && (
          <div className="relative mb-3 w-full aspect-video overflow-hidden rounded-lg border border-slate-800 bg-black">
            <div id={videoContainerId} className="h-full w-full" />
            {!videoTrack && (
              <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-slate-500"> {t("Kamera aranıyor...", "Looking for camera...")} </div>
            )}
          </div>
        )}

        {!cameraOnly && (done ? (
          <p className="flex min-h-0 flex-1 items-center justify-center text-center text-sm text-emerald-400"> {t("Tüm sorular tamamlandı", "All questions completed")} </p>
        ) : question ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <p className="mb-1 text-[10px] font-medium text-indigo-400 uppercase"> {t("Soru", "Question")} {qNum}
            </p>
            <p
              className={`mb-3 shrink-0 font-medium leading-snug text-slate-200 ${
                compact ? 'text-xs line-clamp-3' : 'text-sm line-clamp-4'
              }`}
            >
              {question.question_text}
            </p>
            <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {options.map((text, i) => (
                <li
                  key={i}
                  className={`flex items-start gap-2 rounded-lg border px-2 py-1.5 text-xs ${
                    player.selected_option_index === i
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-100'
                      : 'border-slate-700/60 bg-slate-800/50 text-slate-400'
                  }`}
                >
                  <span className="shrink-0 font-bold text-slate-500">
                    {OPTION_LABELS[i]}
                  </span>
                  <span className="line-clamp-2">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex min-h-0 flex-1 items-center justify-center text-sm text-slate-500"> {t("Soru yükleniyor…", "Loading question…")} </p>
        ))}
      </div>

      {/* Eski davranış (kalıcı debuff overlay) spectator için flash ile yönetiliyor. */}
    </div>
  );
}
