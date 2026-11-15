import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Clock,
  Disc3,
  FileText,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { AudioTrack, LyricLine } from '../types/audio';
import { extract24BitRgbFromImage, RgbColorInfo } from '../utils/rgbExtractor';

export interface NowPlayingCoverCardProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onSeek: (seconds: number) => void;
  onOpenLyricsModal?: () => void;
  isShuffle?: boolean;
  onToggleShuffle?: () => void;
  repeatMode?: 'off' | 'all' | 'one';
  onCycleRepeat?: () => void;
  onOpenSettings?: (tab?: string) => void;
  onOpenPlaylist?: () => void;
  sleepTimerActive?: boolean;
  sleepTimerRemaining?: string;
  isLiked?: boolean;
  onToggleLike?: (trackId: string) => void;
}

export const NowPlayingCoverCard: React.FC<NowPlayingCoverCardProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  onPlayPause,
  onNext,
  onPrevious,
  onSeek,
  isShuffle = false,
  onToggleShuffle,
  repeatMode = 'all',
  onCycleRepeat,
  onOpenSettings,
  onOpenPlaylist,
  sleepTimerActive = false,
  sleepTimerRemaining,
  isLiked = false,
  onToggleLike,
}) => {
  const [viewMode, setViewMode] = useState<'cover' | 'lyrics'>('cover');
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [isDisliked, setIsDisliked] = useState(false);
  const [showRgbDetails, setShowRgbDetails] = useState(false);
  const [coverLoadError, setCoverLoadError] = useState(false);

  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  const [rgbInfo, setRgbInfo] = useState<RgbColorInfo>({
    r: 194,
    g: 102,
    b: 42,
    hex: '#C2662A',
    rgbString: 'rgb(194, 102, 42)',
    bpc: 8,
    bpp: 24,
    totalColors: '16.777.216 (24-Bit)',
    colorGamut: 'Display-P3 (Geniş Renk Gamutu)',
    luminance: 0.48,
    ambientGlow: '0 24px 70px rgba(194, 102, 42, 0.35), 0 0 90px rgba(194, 102, 42, 0.18)',
  });

  useEffect(() => {
    setCoverLoadError(false);
    setIsDisliked(false);
    let isCancelled = false;
    extract24BitRgbFromImage(currentTrack?.coverUrl, currentTrack?.coverColor || '#c2662a').then(
      (info) => {
        if (!isCancelled) {
          setRgbInfo(info);
        }
      }
    );
    return () => {
      isCancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.coverUrl, currentTrack?.coverColor]);

  const syncedLines: LyricLine[] = currentTrack?.syncedLyrics || [];
  const hasSyncedLyrics = syncedLines.length > 0 && syncedLines[0].time >= 0;

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  useEffect(() => {
    if (!hasSyncedLyrics) {
      setActiveLineIndex(-1);
      return;
    }

    let foundIdx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime >= syncedLines[i].time) {
        foundIdx = i;
      } else {
        break;
      }
    }

    if (foundIdx !== activeLineIndex) {
      setActiveLineIndex(foundIdx);
      if (viewMode === 'lyrics' && activeLineRef.current && scrollContainerRef.current) {
        activeLineRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    }
  }, [currentTime, hasSyncedLyrics, syncedLines, activeLineIndex, viewMode]);

  // Symmetric Mirror Waveform bars (distinct, unobstructed design)
  const waveformBars = useMemo(() => {
    const barCount = 56;
    const bars: number[] = [];
    const seed = (currentTrack?.title || 'aurasub')
      .split('')
      .reduce((acc, c) => acc + c.charCodeAt(0), 0);

    for (let i = 0; i < barCount; i++) {
      const progress = i / barCount;
      const envelope = Math.sin(progress * Math.PI);
      const ripple =
        Math.sin(i * 1.45 + seed) * 0.34 + Math.cos(i * 2.9 + seed * 0.4) * 0.24;
      const height = Math.min(
        100,
        Math.max(20, Math.round((envelope * 0.68 + ripple * 0.32 + 0.32) * 95))
      );
      bars.push(height);
    }
    return bars;
  }, [currentTrack?.id, currentTrack?.title]);

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!waveformRef.current || duration <= 0) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(percentage * duration);
  };

  const progressRatio =
    duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const currentBarIndex = Math.floor(progressRatio * waveformBars.length);

  const formatRateText = currentTrack?.sampleRate
    ? `${(currentTrack.sampleRate / 1000).toFixed(1)} kHz`
    : '44.1 kHz';
  const formatBitrateText = currentTrack?.bitrateKbps
    ? `${currentTrack.bitrateKbps} kbps`
    : '1045 kbps';
  const formatCodecText = currentTrack?.format || 'FLAC';

  const hasRenderableCover =
    !!currentTrack?.coverUrl &&
    !coverLoadError &&
    !currentTrack.coverUrl.startsWith('content://media/external/audio/albumart');

  return (
    <div className="relative w-full max-w-lg mx-auto flex flex-col items-center justify-between px-3 sm:px-5 pt-2 pb-4 text-white select-none">
      {/* Ambient Dynamic Color Aura Backdrop */}
      <div
        className="absolute inset-x-0 -top-6 h-[420px] -z-10 pointer-events-none transition-all duration-1000 blur-3xl opacity-35"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${rgbInfo.hex} 0%, transparent 72%)`,
        }}
      />

      {/* ================================================================= */}
      {/* 1. ARTWORK / LYRICS STAGE                                         */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col items-center justify-center relative mt-1">
        {viewMode === 'cover' ? (
          <div
            data-album-overlay="true"
            className="relative group w-[min(78vw,310px)] sm:w-[340px] aspect-square mx-auto rounded-[28px] overflow-hidden border border-white/15 bg-black/80 shadow-2xl transition-all duration-500"
            style={{
              boxShadow: isPlaying
                ? rgbInfo.ambientGlow
                : '0 22px 52px rgba(0,0,0,0.45)',
            }}
          >
            {hasRenderableCover ? (
              <img
                src={currentTrack!.coverUrl}
                alt={currentTrack?.title || 'Albüm Kapağı'}
                referrerPolicy="no-referrer"
                onError={() => setCoverLoadError(true)}
                className={`w-full h-full object-cover object-center transition-transform duration-700 ${
                  isPlaying ? 'scale-[1.015]' : 'scale-100'
                }`}
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center"
                style={{
                  background: `radial-gradient(circle at 35% 25%, ${
                    currentTrack?.coverColor || '#c2662a'
                  }cc 0%, #141418 78%)`,
                  color: '#ffffff',
                }}
              >
                <Disc3
                  className={`w-16 h-16 opacity-70 text-white ${
                    isPlaying ? 'animate-spin [animation-duration:8s]' : ''
                  }`}
                />
                <div className="flex flex-col items-center gap-1 max-w-full">
                  <span className="font-bold text-sm text-white/95 line-clamp-1">
                    {currentTrack?.title || 'AuraSub Hi-Res'}
                  </span>
                  <span className="text-[11px] font-mono tracking-wider uppercase text-amber-300/85">
                    {currentTrack?.format || 'FLAC'} · {formatRateText}
                  </span>
                </div>
              </div>
            )}

            {/* Measured Bottom Contrast Scrim for In-Cover Actions */}
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

            {/* Clean In-Cover Action Row */}
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-center justify-between z-20">
              {/* Like / Dislike Pair */}
              <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md px-2 py-1 rounded-full border border-white/15">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsDisliked(false);
                    if (currentTrack && onToggleLike) {
                      onToggleLike(currentTrack.id);
                    }
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLiked ? 'text-emerald-400' : 'text-white/75 hover:text-white'
                  }`}
                  title="Favorilere Ekle / Beğen"
                  aria-label="Beğen"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <div className="w-[1px] h-3.5 bg-white/20" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsDisliked((d) => !d);
                    if (isLiked && currentTrack && onToggleLike) {
                      onToggleLike(currentTrack.id);
                    }
                  }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isDisliked ? 'text-rose-400' : 'text-white/75 hover:text-white'
                  }`}
                  title="Beğenme"
                  aria-label="Beğenme"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Cover Tools: RGB Info, Lyrics Flip, Library */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowRgbDetails((v) => !v);
                  }}
                  className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                    showRgbDetails
                      ? 'bg-amber-400/25 border-amber-400/60 text-amber-300'
                      : 'bg-black/55 border-white/15 text-white/80 hover:text-white'
                  }`}
                  title="24-Bit Renk Analizi"
                  aria-label="24-Bit Renk Analizi"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewMode('lyrics');
                  }}
                  className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                  title="Şarkı Sözleri"
                  aria-label="Şarkı Sözleri"
                >
                  <Mic2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onOpenPlaylist) onOpenPlaylist();
                  }}
                  className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  title="Kitaplığı Aç"
                  aria-label="Kitaplığı Aç"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Lyrics Flip View */
          <div
            data-album-overlay="true"
            className="w-[min(78vw,310px)] sm:w-[340px] aspect-square mx-auto rounded-[28px] overflow-hidden border border-white/15 bg-black/90 backdrop-blur-xl flex flex-col p-4 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-white/10">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5" />
                Şarkı Sözleri
              </span>
              <button
                type="button"
                onClick={() => setViewMode('cover')}
                className="text-xs text-white/70 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Disc3 className="w-3.5 h-3.5" />
                <span>Kapağa Dön</span>
              </button>
            </div>

            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto flex flex-col gap-2 p-1.5 scroll-smooth"
            >
              {hasSyncedLyrics ? (
                syncedLines.map((line, idx) => {
                  const isActive = idx === activeLineIndex;
                  return (
                    <div
                      key={idx}
                      ref={isActive ? activeLineRef : null}
                      onClick={() => onSeek(line.time)}
                      className={`cursor-pointer transition-all duration-200 px-3 py-1.5 rounded-xl ${
                        isActive
                          ? 'bg-amber-400/20 text-amber-300 font-bold scale-[1.01]'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <span className="text-[10px] opacity-40 font-mono mr-2 tabular-nums">
                        {formatTime(line.time)}
                      </span>
                      <span className="text-sm">{line.text}</span>
                    </div>
                  );
                })
              ) : currentTrack?.lyrics ? (
                <div className="whitespace-pre-line text-sm text-white/85 leading-relaxed">
                  {currentTrack.lyrics}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-2 text-white/50">
                  <FileText className="w-8 h-8 opacity-40" />
                  <span className="text-xs">Şarkı sözü bulunamadı</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Expandable 24-Bit Color Analysis Panel */}
        {showRgbDetails && (
          <div className="w-full max-w-[340px] mt-3 p-3 rounded-2xl bg-neutral-900/90 border border-white/15 flex flex-col gap-1.5 text-[11px] font-mono">
            <div className="flex items-center justify-between">
              <span className="text-neutral-300">24-Bit TrueColor RGB</span>
              <span className="text-amber-400 font-bold">{rgbInfo.hex}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <span>R: {rgbInfo.r}</span>
              <span>G: {rgbInfo.g}</span>
              <span>B: {rgbInfo.b}</span>
            </div>
            <div className="text-[10px] text-neutral-400 border-t border-white/10 pt-1 flex justify-between">
              <span>{rgbInfo.colorGamut}</span>
              <span>16.7M Renk</span>
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* 2. TRACK TITLE & ARTIST (CLEAN UNBOXED TYPOGRAPHY)                */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col items-center text-center px-2 mt-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug truncate max-w-full">
          {currentTrack?.title || 'İki Deli'}
        </h1>
        <p className="text-sm sm:text-base font-medium text-white/70 mt-1 truncate max-w-full">
          {currentTrack?.artist || 'Hande Yener'}
          {currentTrack?.album ? ` · ${currentTrack.album}` : ''}
        </p>
      </div>

      {/* ================================================================= */}
      {/* 3. SECONDARY CONTROLS ROW (44px+ TOUCH TARGETS)                   */}
      {/* ================================================================= */}
      <div className="w-full flex items-center justify-between px-2 mt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('subwoofer')}
            className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-amber-400 cursor-pointer"
            title="Subwoofer & Ekolayzer"
            aria-label="Subwoofer ve Ekolayzer"
          >
            <Activity className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('sleeptimer')}
            className={`h-11 transition-all flex items-center justify-center gap-1.5 px-3 rounded-full cursor-pointer ${
              sleepTimerActive
                ? 'bg-amber-400 text-black font-mono text-xs font-bold'
                : 'w-11 bg-white/10 hover:bg-white/20 text-white/75 hover:text-white'
            }`}
            title="Uyku Zamanlayıcısı"
            aria-label="Uyku Zamanlayıcısı"
          >
            <Clock className="w-4 h-4 shrink-0" />
            {sleepTimerActive && sleepTimerRemaining && (
              <span className="text-[11px] tabular-nums">{sleepTimerRemaining}</span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCycleRepeat}
            className={`w-11 h-11 rounded-full transition-all flex items-center justify-center cursor-pointer ${
              repeatMode !== 'off'
                ? 'bg-white/15 text-amber-400 border border-amber-400/40'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={`Tekrar: ${
              repeatMode === 'one' ? 'Tek Parça' : repeatMode === 'all' ? 'Tümü' : 'Kapalı'
            }`}
            aria-label="Tekrar modu"
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4 text-amber-400" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleShuffle}
            className={`w-11 h-11 rounded-full transition-all flex items-center justify-center cursor-pointer ${
              isShuffle
                ? 'bg-white/15 text-amber-400 border border-amber-400/40'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={`Karışık: ${isShuffle ? 'Açık' : 'Kapalı'}`}
            aria-label="Karışık çalma"
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 4. UNOBSTRUCTED SYMMETRIC MIRROR WAVEFORM SCRUBBER                */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col gap-1.5 px-1 mt-4">
        <div
          ref={waveformRef}
          onClick={handleWaveformClick}
          className="w-full h-14 sm:h-16 flex items-center justify-between gap-[2px] sm:gap-[3px] py-1 cursor-pointer group"
          title="Parçada atlamak için dalga formuna dokunun"
        >
          {waveformBars.map((heightPercent, idx) => {
            const isPlayed = idx <= currentBarIndex;
            return (
              <div
                key={idx}
                className="flex-1 h-full flex items-center justify-center"
              >
                <div
                  className={`w-full rounded-full transition-all duration-100 ${
                    isPlayed ? 'waveform-bar-played' : 'waveform-bar-unplayed'
                  }`}
                  style={{
                    height: `${heightPercent}%`,
                    minHeight: '6px',
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Clean Tabular Timestamps */}
        <div className="w-full flex items-center justify-between text-xs font-mono-numbers tabular-nums px-1 text-white/75">
          <span className="font-semibold">{formatTime(currentTime)}</span>
          <span className="text-white/55">{formatTime(duration)}</span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 5. CLEAN TACTILE TRANSPORT CONTROLS (ZERO OVERLAP WITH WAVEFORM)  */}
      {/* ================================================================= */}
      <div className="w-full flex items-center justify-center gap-3 sm:gap-5 mt-3">
        <button
          type="button"
          onClick={() => onSeek(Math.max(0, currentTime - 10))}
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
          title="10 sn Geri"
          aria-label="10 saniye geri"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPrevious}
          className="w-14 h-14 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/15 shadow-lg transition-transform active:scale-95 cursor-pointer"
          title="Önceki Parça"
          aria-label="Önceki parça"
        >
          <SkipBack className="w-6 h-6 fill-current" />
        </button>

        <button
          type="button"
          data-play-btn="true"
          onClick={onPlayPause}
          className="w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full bg-white text-black flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={isPlaying ? 'Duraklat' : 'Oynat'}
          aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
        >
          {isPlaying ? (
            <Pause className="w-8 h-8 fill-current" />
          ) : (
            <Play className="w-8 h-8 fill-current ml-1" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          className="w-14 h-14 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/15 shadow-lg transition-transform active:scale-95 cursor-pointer"
          title="Sonraki Parça"
          aria-label="Sonraki parça"
        >
          <SkipForward className="w-6 h-6 fill-current" />
        </button>

        <button
          type="button"
          onClick={() => onSeek(Math.min(duration, currentTime + 10))}
          className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
          title="10 sn İleri"
          aria-label="10 saniye ileri"
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      {/* ================================================================= */}
      {/* 6. QUIET UNBOXED AUDIO QUALITY TELEMETRY LINE                     */}
      {/* ================================================================= */}
      <button
        type="button"
        onClick={() => onOpenSettings && onOpenSettings('output')}
        className="mt-4 px-3 py-1.5 text-[11px] font-mono-numbers tracking-wide text-white/65 hover:text-amber-400 flex items-center gap-1.5 transition-colors cursor-pointer"
        title="DAC ve Ses Çıkışı Ayarları"
      >
        <span>{formatRateText}</span>
        <span aria-hidden="true">·</span>
        <span>{formatBitrateText}</span>
        <span aria-hidden="true">·</span>
        <span className="font-bold text-amber-400">{formatCodecText}</span>
      </button>
    </div>
  );
};
