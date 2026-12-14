import { t, useLanguage } from '../lib/i18n';
import PlayerRoomLink from './PlayerRoomLink';
import UserAvatar from './UserAvatar';
import CompetitorVideoFrame from './agora/CompetitorVideoFrame';

export default function LobbySeat({
  seatNumber,
  player,
  isMe,
  camerasEnabled = false,
  videoTrack = null,
}) {
  useLanguage();
  const occupied = Boolean(player);
  const isTomatoHit = player?.active_debuff === 'tomato';

  return (
    <div
      data-seat={seatNumber}
      data-occupied={occupied}
      data-me={Boolean(isMe)}
      className={[
        'relative flex flex-col items-center rounded-2xl border p-4 transition-all duration-300',
        occupied
          ? isMe
            ? 'border-indigo-400/80 bg-indigo-950/65 shadow-lg shadow-indigo-500/20 backdrop-blur-md'
            : 'border-slate-600 bg-slate-900/75 backdrop-blur-md'
          : 'border-dashed border-slate-700/80 bg-black/45 backdrop-blur-sm',
      ].join(' ')}
    >
      <span className="absolute top-2 left-2 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
        #{seatNumber}
      </span>

      {occupied ? (
        <>
          {camerasEnabled && (
            <div className="mb-2 w-full">
              <CompetitorVideoFrame
                videoTrack={videoTrack}
                label={false}
                compact
                isTomatoHit={isTomatoHit}
                placeholder={t("Yayın hazır değil…", "Stream not ready…")}
              />
            </div>
          )}

          {(!camerasEnabled || !videoTrack) && (
            <UserAvatar
 userId={player.user_id} roomNewTab={true}
              avatarUrl={player.avatar_url}
              username={player.display_name}
              equippedTitle={player.equipped_title}
              equippedFrame={player.equipped_frame}
              size="lg"
              showTitle={false}
              className="mb-2"
            />
          )}

          <p className="max-w-full truncate text-center text-sm font-semibold text-white">
            <PlayerRoomLink userId={player.user_id} username={player.display_name} newTab={true}>{player.display_name}</PlayerRoomLink>
            {isMe && (
              <span className="ml-1 text-xs font-normal text-indigo-300">{t("(Sen)", "(You)")}</span>
            )}
          </p>

          {player.role === 'host' && (
            <span className="mt-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              Host
            </span>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center py-4 text-slate-500">
          <div className="mb-2 flex size-14 items-center justify-center rounded-full border-2 border-dashed border-slate-700">
            <span className="text-2xl leading-none">+</span>
          </div>
          <p className="text-xs">{t("Boş Yer", "Empty Seat")}</p>
        </div>
      )}
    </div>
  );
}
