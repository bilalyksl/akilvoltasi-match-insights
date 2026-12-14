import { localizeCatalogText } from '../lib/catalogLocale';
import { useState } from 'react';
import { useGrowthPresentation } from './GrowthPresentation';
import { assetPath, isImageAsset } from '../lib/cosmeticAssets';
import PlayerRoomLink from './PlayerRoomLink';

const sizeClasses = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-base',
  xl: 'w-24 h-24 text-lg',
};

/** @param {{ avatarUrl?: string | null; username?: string | null; equippedTitle?: string | null; equippedFrame?: string | null; size?: string; showTitle?: boolean; className?: string; honorGrowth?: boolean; userId?: string | null; roomNewTab?: boolean }} props */
export default function UserAvatar({
  avatarUrl,
  username,
  equippedTitle = null,
  equippedFrame: selectedFrame,
  size = 'md',
  showTitle = true,
  className = '',
  honorGrowth = true,
  userId = null,
  roomNewTab = false,
}) {
  const growth = useGrowthPresentation();
  if (honorGrowth && growth.username === username) { selectedFrame = growth.frame || selectedFrame; equippedTitle = growth.title || equippedTitle; }
  const equippedFrame = ({ 'frame-sprite-1': 'frame-blue.png', 'frame-sprite-2': 'frame-flower.png', 'frame-sprite-3': 'frame-digital.png', 'frame-sprite-4': 'frame-water.png' })[selectedFrame] || selectedFrame;
  const [failedAvatar, setFailedAvatar] = useState(null);
  const [failedAsset, setFailedAsset] = useState(null);
  const sizeClass = sizeClasses[size] || sizeClasses.md;

  // Handle frame classes: if it starts with 'frame-', use it as a custom CSS class
  // Otherwise, use it as Tailwind ring classes (backward compatibility)
  const frameClass = equippedFrame?.startsWith('frame-')
    ? equippedFrame
    : equippedFrame || '';

  // Check if this is the realistic fire frame (uses GIF overlay)
  const isFireFrame = equippedFrame === 'frame-fire-realistic';

  // Check if this is a sprite frame (uses CSS sprite from single image)
  const isSpriteFrame = equippedFrame?.startsWith('frame-sprite-');

  // Check if this is a PNG/GIF image frame (uses image overlay with perfect centering)
  const isImageFrame = isImageAsset(equippedFrame);

  return (
    <PlayerRoomLink userId={userId} username={username} newTab={roomNewTab}><div className={`relative inline-flex flex-col items-center ${className}`}>
      {/* Apply frame class to outer wrapper for CSS-based frames only */}
      <div className={`relative flex items-center justify-center rounded-full ${sizeClass} ${!isFireFrame && !isSpriteFrame && !isImageFrame ? frameClass : ''}`}>
        {avatarUrl && failedAvatar !== avatarUrl ? (
          <img
            src={assetPath(avatarUrl)} onError={() => setFailedAvatar(avatarUrl)}
            alt={username}
            className="w-full h-full object-cover rounded-full z-10"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold rounded-full z-10">
            {username?.charAt(0)?.toUpperCase() || '?'}
          </div>
        )}

        {/* GIF overlay for realistic fire frame */}
        {isFireFrame && failedAsset !== 'fire' && (
          <img
            src="/fire-frame.gif" onError={() => setFailedAsset('fire')}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none object-contain"
            style={{ width: '135%', height: '135%', maxWidth: 'none' }}
            alt="Fire Frame"
          />
        )}

        {/* CSS sprite overlay for Pinterest frames */}
        {isSpriteFrame && (
          <div className={`frame-sprite ${equippedFrame}`}></div>
        )}

        {/* PNG/GIF image overlay with perfect centering */}
        {isImageFrame && failedAsset !== equippedFrame && (
          <img
            src={assetPath(equippedFrame)} onError={() => setFailedAsset(equippedFrame)}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none object-contain"
            style={{ width: '135%', height: '135%', maxWidth: 'none' }}
            alt="Avatar Frame"
          />
        )}
      </div>

      {showTitle && equippedTitle && (
        <div className="mt-1 px-2 py-0.5 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-full border border-indigo-500/30">
          <span className="text-xs font-semibold text-indigo-300">
            {localizeCatalogText(equippedTitle)}
          </span>
        </div>
      )}
    </div></PlayerRoomLink>
  );
}
