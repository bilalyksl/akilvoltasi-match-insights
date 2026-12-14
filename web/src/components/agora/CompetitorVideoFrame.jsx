import { useEffect, useRef } from 'react';
import { t, useLanguage } from '../../lib/i18n';
import TomatoSplatterOverlay from '../TomatoSplatterOverlay';

/**
 * Agora videoTrack oynatıcı — soru alanının üstünde canlı kamera.
 */
export default function CompetitorVideoFrame({
  videoTrack,
  label,
  isTomatoHit = false,
  compact = false,
  placeholder,
  containerId = null,
}) {
  useLanguage();
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if ((!el && !containerId) || !videoTrack) return undefined;

    // String ID ile oynamak, spectator tarafında DOM/track race-condition durumlarında daha stabil olabiliyor.
    if (containerId) {
      videoTrack.play(containerId);
    } else {
      videoTrack.play(el);
    }
    return () => {
      try {
        videoTrack.stop();
      } catch {
        /* ignore */
      }
    };
  }, [videoTrack, containerId]);

  return (
    <div
      className={[
        'relative mx-auto shrink-0 overflow-hidden rounded-lg border border-slate-600/80 bg-black',
        compact ? 'mb-2 max-w-[320px]' : 'mb-3 max-w-[320px]',
      ].join(' ')}
    >
      <div
        className={`relative w-full bg-slate-950 ${
          compact ? 'aspect-video max-h-[140px]' : 'aspect-video max-h-[220px]'
        }`}
      >
        <div
          id={containerId || undefined}
          ref={containerRef}
          className="absolute inset-0 z-20 block h-full min-h-[150px] w-full bg-black"
        />

        {!videoTrack && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-slate-500">
            <span className="text-lg">📷</span>
            <span className="px-2 text-center text-[10px]">{placeholder ?? t('Kamera bekleniyor…','Waiting for camera…')}</span>
          </div>
        )}

        {label && (
          <span className="absolute top-1.5 left-1.5 z-[2] rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300 backdrop-blur-sm">
            {t('CANLI','LIVE')}
          </span>
        )}

        {isTomatoHit && <TomatoSplatterOverlay variant="video" />}
      </div>
    </div>
  );
}
