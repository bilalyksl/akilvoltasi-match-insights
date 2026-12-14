import PlayerRoomLink from './PlayerRoomLink';
export function getInitials(name) {
  return (name || '?')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const SIZE_CLASSES = {
  xs: 'size-6 text-[9px]',
  sm: 'size-8 text-[10px]',
  md: 'size-10 text-xs',
  lg: 'size-14 text-lg',
  xl: 'size-16 text-xl',
};

/**
 * @param {{
 *   displayName: string;
 *   avatarUrl?: string | null;
 *   size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
 *   isHost?: boolean;
 *   className?: string;
 *   userId?: string | null;
 *   roomNewTab?: boolean;
 * }} props
 */
export default function PlayerAvatar({
  displayName,
  avatarUrl,
  size = 'md',
  isHost = false,
  className = '',
  userId = null,
  roomNewTab = false,
}) {
  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;

  if (avatarUrl) {
    return (
      <PlayerRoomLink userId={userId} username={displayName} newTab={roomNewTab}><img
        src={avatarUrl}
        alt={displayName}
        className={[
          'shrink-0 rounded-full border-2 object-cover',
          isHost ? 'border-amber-500/60' : 'border-slate-600',
          sizeClass,
          className,
        ].join(' ')}
      /></PlayerRoomLink>
    );
  }

  return (
    <PlayerRoomLink userId={userId} username={displayName} newTab={roomNewTab}><div
      className={[
        'flex shrink-0 items-center justify-center rounded-full border-2 font-bold',
        isHost
          ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
          : 'border-slate-600 bg-slate-700 text-slate-200',
        sizeClass,
        className,
      ].join(' ')}
      aria-hidden
    >
      {getInitials(displayName)}
    </div></PlayerRoomLink>
  );
}
