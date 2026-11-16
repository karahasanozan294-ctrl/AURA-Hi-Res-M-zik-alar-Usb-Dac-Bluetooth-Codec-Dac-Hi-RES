import React from 'react';
import {
  FastForward,
  Mic2,
  Pause,
  Play,
  Repeat,
  Rewind,
  Shuffle,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { AudioTrack, DacConfig, SubwooferConfig } from '../types/audio';

interface TransportBarProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  subConfig: SubwooferConfig;
  dacConfig: DacConfig;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onOpenLyrics?: () => void;
}

export const TransportBar: React.FC<TransportBarProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isShuffle,
  repeatMode,
  subConfig,
  dacConfig,
  onPlayPause,
  onNext,
  onPrevious,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onOpenLyrics,
}) => {
  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const volumeDb = isMuted || volume === 0 ? '-∞' : `${(20 * Math.log10(volume)).toFixed(1)}`;

  return (
    <footer className="fixed bottom-0 inset-x-0 z-40 bg-[#111113]/98 border-t-2 border-[#f2efeb]/20 backdrop-blur-md px-2.5 sm:px-8 pt-2 sm:pt-3 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] sm:pb-3 shadow-2xl w-full max-w-full overflow-hidden">
      <div className="max-w-7xl mx-auto flex flex-col gap-1.5 sm:gap-2">
        {/* Scrubber Bar with Space Mono Labels */}
        <div className="flex items-center gap-2 sm:gap-3 w-full font-mono text-[10px] sm:text-[11px] text-[#f2efeb]/70">
          <span className="w-8 sm:w-10 text-right font-mono shrink-0">{formatTime(currentTime)}</span>
          <div className="flex-1 relative flex items-center group">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="w-full h-1.5 accent-amber-400 cursor-pointer bg-[#f2efeb]/10"
            />
          </div>
          <span className="w-8 sm:w-10 text-left font-mono shrink-0">{formatTime(duration)}</span>
        </div>

        {/* Controls Grid: Left Track info, Center Controls, Right Volume & Status */}
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Industrial Track Details & Square Cover Art */}
          <div
            onClick={onOpenLyrics}
            className="flex items-center gap-2 sm:gap-3 min-w-0 max-w-[110px] sm:max-w-none sm:w-1/4 cursor-pointer group select-none shrink"
            title="Şarkı sözlerini ve albüm kapağını açmak için tıklayın"
          >
            <div className="w-8 h-8 sm:w-10 sm:h-10 border border-[#f2efeb]/40 shrink-0 relative bg-black overflow-hidden group-hover:border-amber-400 transition-colors">
              {currentTrack?.coverUrl && !currentTrack.coverUrl.startsWith('content://media/external/audio/albumart') ? (
                <img
                  src={currentTrack.coverUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center font-syne font-extrabold text-[8px] sm:text-[9px] text-[#f2efeb]"
                  style={{ backgroundColor: currentTrack?.coverColor || '#171717' }}
                >
                  {currentTrack?.format || 'DAC'}
                </div>
              )}
            </div>

            <div className="min-w-0 flex flex-col">
              <span className="font-syne font-bold text-[11px] sm:text-xs text-[#f2efeb] truncate group-hover:text-amber-400 transition-colors">
                {currentTrack?.title || 'Seismic Sweep'}
              </span>
              <span className="label-industrial text-[8px] sm:text-[9px] truncate">
                {currentTrack?.artist || 'AURA Hi RES Müzik Çalar'}
              </span>
            </div>
          </div>

          {/* Center: Playback Controls */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-4 flex-1">
            {/* Shuffle (desktop & tablet) */}
            <button
              onClick={onToggleShuffle}
              className={`p-1.5 transition-colors hidden sm:inline-flex ${
                isShuffle
                  ? 'text-amber-400'
                  : 'text-[#f2efeb]/40 hover:text-[#f2efeb]'
              }`}
              title="Karışık Çal"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            {/* Previous */}
            <button
              onClick={onPrevious}
              className="p-1 sm:p-1.5 text-[#f2efeb]/80 hover:text-amber-400 transition-colors active:scale-95"
              title="Önceki Parça"
            >
              <Rewind className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
            </button>

            {/* Play / Pause - Industrial Accent Button */}
            <button
              onClick={onPlayPause}
              className="w-8 h-8 sm:w-10 sm:h-10 bg-amber-400 hover:bg-amber-300 text-[#111113] flex items-center justify-center transition-all shadow-md active:scale-90"
              title={isPlaying ? 'Durdur' : 'Oynat'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current ml-0.5" />
              )}
            </button>

            {/* Next */}
            <button
              onClick={onNext}
              className="p-1 sm:p-1.5 text-[#f2efeb]/80 hover:text-amber-400 transition-colors active:scale-95"
              title="Sonraki Parça"
            >
              <FastForward className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
            </button>

            {/* Repeat (desktop & tablet) */}
            <button
              onClick={onCycleRepeat}
              className={`p-1.5 transition-colors relative hidden sm:inline-flex ${
                repeatMode !== 'off'
                  ? 'text-amber-400'
                  : 'text-[#f2efeb]/40 hover:text-[#f2efeb]'
              }`}
              title={`Tekrar: ${repeatMode}`}
            >
              <Repeat className="w-4 h-4" />
              {repeatMode === 'one' && (
                <span className="absolute -top-1 -right-1 text-[8px] font-bold font-mono bg-amber-400 text-[#111113] px-1">
                  1
                </span>
              )}
            </button>
          </div>

          {/* Right: Lyrics Button + Volume + Quick Subwoofer */}
          <div className="flex items-center justify-end gap-3 sm:gap-4 w-1/4">
            {/* Lyrics Toggle Button */}
            <button
              onClick={onOpenLyrics}
              className="btn-industrial-outline px-2 py-1 text-[10px] hidden sm:inline-flex cursor-pointer"
              title="Şarkı Sözlerini Aç (Lyrics)"
            >
              <Mic2 className="w-3 h-3 text-amber-400" />
              <span>SÖZLER</span>
            </button>

            {/* Quick Subwoofer indicator */}
            <div className="hidden lg:flex items-center gap-1 text-[11px] font-mono">
              <Waves className={`w-3.5 h-3.5 ${subConfig.enabled ? 'text-amber-400' : 'text-[#f2efeb]/30'}`} />
              <span className={subConfig.enabled ? 'text-amber-400' : 'text-[#f2efeb]/30'}>
                {subConfig.cutoffHz}Hz
              </span>
            </div>

            {/* Master Volume with Mute and Industrial readout */}
            <div className="flex items-center gap-2">
              <span className="label-industrial text-[10px] hidden sm:inline">VOL</span>
              <button
                onClick={onToggleMute}
                className="p-1 text-[#f2efeb]/60 hover:text-[#f2efeb] transition-colors"
                title={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-16 sm:w-20 h-1 accent-amber-400"
                title="Ana Ses Seviyesi"
              />

              <span className="w-12 text-right font-mono text-[11px] text-[#f2efeb]/80 hidden md:inline">
                {volumeDb}dB
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
