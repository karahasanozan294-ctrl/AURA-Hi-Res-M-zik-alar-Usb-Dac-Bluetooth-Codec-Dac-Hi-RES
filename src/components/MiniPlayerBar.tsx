import React, { useState } from 'react';
import { Disc3, Pause, Play, SkipForward } from 'lucide-react';
import { AudioTrack } from '../types/audio';
import { useLanguage } from '../i18n/LanguageContext';
import { useAudioProgress } from '../hooks/useAudioProgress';

interface MiniPlayerBarProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime?: number;
  duration?: number;
  onPlayPause: () => void;
  onNext: () => void;
  onOpenPlayer: () => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = React.memo(({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  onPlayPause,
  onNext,
  onOpenPlayer,
}) => {
  const [imgError, setImgError] = useState(false);
  const { t } = useLanguage();
  const { currentTime: liveCurrentTime, duration: liveDuration } = useAudioProgress(!!currentTrack);
  const effectiveTime = currentTime ?? liveCurrentTime;
  const effectiveDuration = duration ?? liveDuration;

  if (!currentTrack) return null;

  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (effectiveTime / effectiveDuration) * 100)) : 0;

  const hasRenderableCover =
    !!currentTrack.coverUrl &&
    !imgError &&
    !currentTrack.coverUrl.startsWith('content://media/external/audio/albumart');

  return (
    <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] inset-x-0 z-30 px-3 sm:px-6 pointer-events-none">
      <div
        onClick={onOpenPlayer}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenPlayer();
          }
        }}
        className="pointer-events-auto max-w-3xl mx-auto rounded-2xl aura-panel border border-white/15 shadow-2xl overflow-hidden cursor-pointer hover:border-amber-400/40 transition-colors"
        title={t.backToPlayer}
      >
        {/* Linear Scrub Progress Strip */}
        <div className="w-full h-[2.5px] bg-white/10 overflow-hidden">
          <div
            className="h-full transition-[width] duration-200 ease-linear"
            style={{
              width: `${progressPct}%`,
              backgroundColor: 'var(--accent-color, #f59e0b)',
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-3 py-2">
          {/* Left: Cover Thumbnail & Track Info */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-white/15 bg-neutral-900 flex items-center justify-center relative">
              {hasRenderableCover ? (
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{
                    background: `radial-gradient(circle at 30% 30%, ${
                      currentTrack.coverColor || '#f59e0b'
                    }cc 0%, #17171a 85%)`,
                  }}
                >
                  <Disc3
                    className={`w-5 h-5 text-white/90 ${
                      isPlaying ? 'animate-spin [animation-duration:4s]' : ''
                    }`}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-bold text-[#f2efeb] truncate leading-snug">
                {currentTrack.title}
              </span>
              <span className="text-xs text-neutral-400 truncate">
                {currentTrack.artist} · {currentTrack.format}
              </span>
            </div>
          </div>

          {/* Right: Touch Transport Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayPause();
              }}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#f2efeb] hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
              aria-label={isPlaying ? t.pause : t.play}
              title={isPlaying ? t.pause : t.play}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-neutral-400 hover:text-[#f2efeb] hover:bg-white/10 active:scale-90 transition-all cursor-pointer"
              aria-label={t.nextTrack}
              title={t.nextTrack}
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
