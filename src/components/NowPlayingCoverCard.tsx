import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  Clock,
  Disc3,
  FileText,
  Headphones,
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
  Speaker,
  ThumbsDown,
  ThumbsUp,
  Usb,
} from 'lucide-react';
import { AudioTrack, DesignSkinId, LyricLine } from '../types/audio';
import { extract24BitRgbFromImage, RgbColorInfo } from '../utils/rgbExtractor';
import { RealAudioQualitySnapshot } from '../utils/audioQuality';
import { AnalogVuMeters } from './AnalogVuMeters';
import { SpectrumVisualizer } from './SpectrumVisualizer';
import { useLanguage } from '../i18n/LanguageContext';
import { useAudioProgress } from '../hooks/useAudioProgress';

export interface NowPlayingCoverCardProps {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime?: number;
  duration?: number;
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
  cutoffHz?: number;
  subwooferEnabled?: boolean;
  isPowerSaving?: boolean;
  dacBitDepth?: string;
  nativePcmBits?: number;
  realQuality?: RealAudioQualitySnapshot;
  designSkin?: DesignSkinId;
  coverAuraSync?: boolean;
  cdSpinEnabled?: boolean;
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
  cutoffHz = 80,
  subwooferEnabled = true,
  isPowerSaving = false,
  dacBitDepth = '24',
  nativePcmBits,
  realQuality,
  designSkin = 'obsidian_studio',
  coverAuraSync = true,
  cdSpinEnabled = true,
}) => {
  const { t } = useLanguage();
  const { currentTime: liveCurrentTime, duration: liveDuration } = useAudioProgress(true);
  const effectiveCurrentTime = currentTime ?? liveCurrentTime;
  const effectiveDuration = duration ?? liveDuration;
  const [viewMode, setViewMode] = useState<'cover' | 'lyrics' | 'analyzer'>('cover');
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [isDisliked, setIsDisliked] = useState(false);
  const [showRgbDetails, setShowRgbDetails] = useState(false);
  const [coverLoadError, setCoverLoadError] = useState(false);

  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const cdDiscRef = useRef<HTMLDivElement | null>(null);
  const cdAngleRef = useRef<number>(0);

  const [rgbInfo, setRgbInfo] = useState<RgbColorInfo>({
    r: 194,
    g: 102,
    b: 42,
    hex: '#C2662A',
    rgbString: 'rgb(194, 102, 42)',
    bpc: 8,
    bpp: 24,
    totalColors: '16.777.216 (24-Bit)',
    colorGamut: 'Display-P3 Wide Gamut',
    luminance: 0.48,
    ambientGlow: '0 20px 60px rgba(194, 102, 42, 0.35), 0 0 85px rgba(194, 102, 42, 0.18)',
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

  // Smooth slow turntable/CD rotation (20 deg/sec = 18s per full rotation)
  // Driven via requestAnimationFrame so it never resets on pause and works reliably across all Android/Windows WebViews.
  useEffect(() => {
    const discEl = cdDiscRef.current;
    if (!discEl) return;

    discEl.style.transform = `rotate(${cdAngleRef.current.toFixed(2)}deg)`;

    if (!cdSpinEnabled || !isPlaying || viewMode !== 'cover') {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const degPerMs = 20 / 1000; // Calm 18-second CD / vinyl spin speed

    const step = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        rafId = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(100, Math.max(0, now - lastTs));
      lastTs = now;
      cdAngleRef.current = (cdAngleRef.current + dt * degPerMs) % 360;
      if (cdDiscRef.current) {
        cdDiscRef.current.style.transform = `rotate3d(0, 0, 1, ${cdAngleRef.current.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isPlaying, cdSpinEnabled, viewMode, currentTrack?.id]);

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
      if (effectiveCurrentTime >= syncedLines[i].time) {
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
  }, [effectiveCurrentTime, hasSyncedLyrics, syncedLines, activeLineIndex, viewMode]);

  const waveformBars = useMemo(() => {
    const barCount = 52;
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
    if (!waveformRef.current || effectiveDuration <= 0) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(percentage * effectiveDuration);
  };

  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, Math.max(0, effectiveCurrentTime / effectiveDuration)) : 0;
  const currentBarIndex = Math.floor(progressRatio * waveformBars.length);

  const formatRateText = currentTrack?.sampleRate
    ? `${(currentTrack.sampleRate / 1000).toFixed(1)} kHz`
    : '44.1 kHz';
  const formatBitrateText = currentTrack?.bitrateKbps
    ? `${currentTrack.bitrateKbps} kbps`
    : '1045 kbps';
  const formatCodecText = currentTrack?.format || 'FLAC';
  const effectivePcmBits = nativePcmBits || dacBitDepth || currentTrack?.bitDepth || '24';

  const hasRenderableCover =
    !!currentTrack?.coverUrl &&
    !coverLoadError &&
    !currentTrack.coverUrl.startsWith('content://media/external/audio/albumart');

  return (
    <div className="relative w-full max-w-md lg:max-w-lg h-full mx-auto flex flex-col items-center justify-evenly px-3 sm:px-5 py-1 sm:py-3 text-white select-none">
      {/* Ambient Dynamic Color Aura Backdrop (GPU-friendly smooth radial gradient, no blur-3xl raster bottleneck) */}
      {coverAuraSync && designSkin !== 'pure_oled' && (
        <div
          className={`absolute inset-x-0 top-0 -z-10 pointer-events-none transition-opacity duration-700 ${
            designSkin === 'liquid_glass' ? 'h-[420px] opacity-60' : 'h-[360px] opacity-45'
          }`}
          style={{
            background: `radial-gradient(circle at 50% 35%, ${rgbInfo.hex}55 0%, ${rgbInfo.hex}22 36%, transparent 72%)`,
          }}
        />
      )}

      {/* ================================================================= */}
      {/* 1. PROPORTIONAL SQUARE ARTWORK / LYRICS / LIVE ANALYZER STAGE     */}
      {/* Fits comfortably inside a single viewport height on all devices   */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col items-center justify-center relative shrink-0">
        {viewMode === 'cover' ? (
          cdSpinEnabled ? (
            /* Full-Size Circular CD / Vinyl Disc Artwork + Clean External Action Strip */
            <div className="relative flex flex-col items-center w-[min(74vw,35dvh,310px)] lg:w-[min(330px,42dvh)] mx-auto">
              <div
                data-album-overlay="true"
                className="relative w-full aspect-square rounded-full flex items-center justify-center transition-shadow duration-500"
                style={{
                  boxShadow:
                    isPlaying && coverAuraSync
                      ? rgbInfo.ambientGlow
                      : '0 20px 50px rgba(0,0,0,0.55)',
                }}
              >
                {/* Full-Bleed Rotating Disc Layer */}
                <div
                  ref={cdDiscRef}
                  className="relative w-full h-full rounded-full overflow-hidden border-2 border-white/25 bg-[#141418] will-change-transform"
                >
                  {hasRenderableCover ? (
                    <img
                      src={currentTrack!.coverUrl}
                      alt={currentTrack?.title || t.coverView}
                      referrerPolicy="no-referrer"
                      onError={() => setCoverLoadError(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : !currentTrack ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#111113]">
                      <img
                        src="/pwa-512x512.png"
                        alt={`${t.brandShort} ${t.brandSuffix}`}
                        referrerPolicy="no-referrer"
                        className="w-40 h-40 sm:w-48 sm:h-48 object-contain drop-shadow-[0_12px_28px_rgba(245,158,11,0.3)]"
                      />
                    </div>
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-2 px-6 text-center"
                      style={{
                        background: `radial-gradient(circle at 35% 25%, ${
                          currentTrack?.coverColor || '#c2662a'
                        }dd 0%, #141418 78%)`,
                        color: '#ffffff',
                      }}
                    >
                      <Disc3 className="w-14 h-14 opacity-65 text-white" />
                      <span className="font-bold text-sm text-white/95 line-clamp-1 max-w-[76%]">
                        {currentTrack?.title || `${t.brandShort} ${t.brandSuffix}`}
                      </span>
                    </div>
                  )}

                  {/* Ultra-Subtle Optical Disc Groove & Outer Edge Rim */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full pointer-events-none"
                    style={{
                      background:
                        'repeating-radial-gradient(circle at center, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 1px, transparent 2px, transparent 7px)',
                      boxShadow:
                        'inset 0 0 18px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.18)',
                    }}
                  />
                </div>

                {/* Subtle Stationary Overhead Disc Reflection */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full pointer-events-none opacity-20 mix-blend-screen"
                  style={{
                    background:
                      'conic-gradient(from 35deg at 50% 50%, transparent 0deg, rgba(255,255,255,0.35) 26deg, transparent 60deg, transparent 180deg, rgba(255,255,255,0.25) 206deg, transparent 240deg, transparent 360deg)',
                  }}
                />

                {/* Minimal Non-Obstructive Center CD Spindle Ring */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                >
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/25 backdrop-blur-[1px] border border-white/40 flex items-center justify-center shadow-md">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#111113]/90 border border-white/35" />
                  </div>
                </div>

                {/* Subtle Popover Inside Artwork Stage for RGB Details */}
                {showRgbDetails && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRgbDetails(false);
                    }}
                    className="absolute top-6 right-5 left-5 z-30 p-2.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/15 flex flex-col gap-1 text-[10px] font-mono cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-white/75">24-Bit TrueColor</span>
                      <span className="text-amber-400 font-bold">{rgbInfo.hex}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 tabular-nums text-white/90">
                      <span>R: {rgbInfo.r}</span>
                      <span>G: {rgbInfo.g}</span>
                      <span>B: {rgbInfo.b}</span>
                    </div>
                    <span className="text-[9px] text-white/55">{rgbInfo.colorGamut}</span>
                  </div>
                )}
              </div>

              {/* Clean External Action Row Below Circular Cover (Zero Cover Obstruction) */}
              <div
                data-album-overlay="true"
                className="w-full mt-2 px-1 flex items-center justify-between z-20"
              >
                <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md px-1.5 py-0.5 rounded-full border border-white/15">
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
                    title={isLiked ? t.favoriteRemove : t.favoriteAdd}
                    aria-label={t.likeLabel}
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
                    title={t.dislikeLabel}
                    aria-label={t.dislikeLabel}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRgbDetails((v) => !v);
                    }}
                    className={`w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                      showRgbDetails
                        ? 'bg-amber-400/25 border-amber-400/60 text-amber-300'
                        : 'bg-black/55 border-white/15 text-white/80 hover:text-white'
                    }`}
                    title={t.rgbAnalysisLabel}
                    aria-label={t.rgbAnalysisLabel}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewMode('lyrics');
                    }}
                    className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                    title={t.lyrics}
                    aria-label={t.lyrics}
                  >
                    <Mic2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onOpenPlaylist) onOpenPlaylist();
                    }}
                    className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    title={t.libraryTitle}
                    aria-label={t.libraryTitle}
                  >
                    <ListMusic className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              {designSkin === 'vinyl_hi_fi' && (
                <div
                  aria-hidden="true"
                  className={`hidden sm:flex items-center justify-center w-[min(64vw,32dvh,270px)] lg:w-[min(290px,38dvh)] aspect-square rounded-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-black border border-amber-400/25 shadow-2xl absolute -right-12 lg:-right-14 z-0 transition-transform ${
                    isPlaying ? 'animate-spin [animation-duration:10s]' : ''
                  }`}
                  style={{
                    backgroundImage:
                      'repeating-radial-gradient(circle at center, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 2px, transparent 5px)',
                  }}
                >
                  <div
                    className="w-16 h-16 rounded-full flex items-center justify-center border-2 border-white/20 shadow-inner"
                    style={{ backgroundColor: 'var(--accent-color, #f59e0b)' }}
                  >
                    <div className="w-3.5 h-3.5 rounded-full bg-[#111113] border border-white/30" />
                  </div>
                </div>
              )}
              <div
                data-album-overlay="true"
                className="aura-cover-frame relative z-10 group w-[min(74vw,36dvh,310px)] lg:w-[min(330px,42dvh)] aspect-square mx-auto overflow-hidden border border-white/15 bg-black/80 shadow-2xl transition-all duration-500"
                style={{
                  boxShadow:
                    isPlaying && coverAuraSync
                      ? rgbInfo.ambientGlow
                      : '0 20px 50px rgba(0,0,0,0.45)',
                }}
              >
                {hasRenderableCover ? (
                  <img
                    src={currentTrack!.coverUrl}
                    alt={currentTrack?.title || t.coverView}
                    referrerPolicy="no-referrer"
                    onError={() => setCoverLoadError(true)}
                    className={`w-full h-full object-cover object-center transition-transform duration-700 ${
                      isPlaying ? 'scale-[1.015]' : 'scale-100'
                    }`}
                  />
                ) : !currentTrack ? (
                  <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#111113]">
                    <img
                      src="/pwa-512x512.png"
                      alt={`${t.brandShort} ${t.brandSuffix}`}
                      referrerPolicy="no-referrer"
                      className="w-40 h-40 sm:w-44 sm:h-44 object-contain drop-shadow-[0_12px_28px_rgba(245,158,11,0.28)]"
                    />
                    <div className="flex flex-col items-center gap-0.5 max-w-full px-5 -mt-1 text-center">
                      <span className="font-bold text-sm text-white/95 line-clamp-1">
                        {t.brandShort} {t.brandSuffix}
                      </span>
                      <span className="text-[11px] font-mono tracking-wider uppercase text-amber-300/85">
                        HI-RES AUDIO · 32-BIT DSP
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center gap-2.5 px-5 text-center"
                    style={{
                      background: `radial-gradient(circle at 35% 25%, ${
                        currentTrack?.coverColor || '#c2662a'
                      }cc 0%, #141418 78%)`,
                      color: '#ffffff',
                    }}
                  >
                    <Disc3
                      className={`w-14 h-14 opacity-70 text-white ${
                        isPlaying ? 'animate-spin [animation-duration:8s]' : ''
                      }`}
                    />
                    <div className="flex flex-col items-center gap-0.5 max-w-full">
                      <span className="font-bold text-sm text-white/95 line-clamp-1">
                        {currentTrack?.title || `${t.brandShort} ${t.brandSuffix}`}
                      </span>
                      <span className="text-[11px] font-mono tracking-wider uppercase text-amber-300/85">
                        {currentTrack?.format || 'FLAC'} · {formatRateText}
                      </span>
                    </div>
                  </div>
                )}

                {/* Measured Bottom Contrast Scrim */}
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

                {/* Clean In-Cover Action Row */}
                <div className="absolute inset-x-0 bottom-2.5 px-3.5 flex items-center justify-between z-20">
                  <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md px-1.5 py-0.5 rounded-full border border-white/15">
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
                      title={isLiked ? t.favoriteRemove : t.favoriteAdd}
                      aria-label={t.likeLabel}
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
                      title={t.dislikeLabel}
                      aria-label={t.dislikeLabel}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowRgbDetails((v) => !v);
                      }}
                      className={`w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                        showRgbDetails
                          ? 'bg-amber-400/25 border-amber-400/60 text-amber-300'
                          : 'bg-black/55 border-white/15 text-white/80 hover:text-white'
                      }`}
                      title={t.rgbAnalysisLabel}
                      aria-label={t.rgbAnalysisLabel}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewMode('lyrics');
                      }}
                      className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                      title={t.lyrics}
                      aria-label={t.lyrics}
                    >
                      <Mic2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenPlaylist) onOpenPlaylist();
                      }}
                      className="w-8 h-8 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      title={t.libraryTitle}
                      aria-label={t.libraryTitle}
                    >
                      <ListMusic className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Subtle Popover Inside Artwork Card for RGB Details */}
                {showRgbDetails && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRgbDetails(false);
                    }}
                    className="absolute top-3 right-3 left-3 z-30 p-2.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/15 flex flex-col gap-1 text-[10px] font-mono cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-white/75">24-Bit TrueColor</span>
                      <span className="text-amber-400 font-bold">{rgbInfo.hex}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 tabular-nums text-white/90">
                      <span>R: {rgbInfo.r}</span>
                      <span>G: {rgbInfo.g}</span>
                      <span>B: {rgbInfo.b}</span>
                    </div>
                    <span className="text-[9px] text-white/55">{rgbInfo.colorGamut}</span>
                  </div>
                )}
              </div>
            </div>
          )
        ) : viewMode === 'lyrics' ? (
          /* Lyrics Flip View */
          <div
            data-album-overlay="true"
            className="w-[min(74vw,36dvh,310px)] lg:w-[min(330px,42dvh)] aspect-square mx-auto rounded-[26px] overflow-hidden border border-white/15 bg-black/90 backdrop-blur-xl flex flex-col p-3.5 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5" />
                {t.lyrics}
              </span>
              <button
                type="button"
                onClick={() => setViewMode('cover')}
                className="text-xs text-white/70 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Disc3 className="w-3.5 h-3.5" />
                <span>{t.coverView}</span>
              </button>
            </div>

            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto flex flex-col gap-1.5 p-1 scroll-smooth"
            >
              {hasSyncedLyrics ? (
                syncedLines.map((line, idx) => {
                  const isActive = idx === activeLineIndex;
                  return (
                    <div
                      key={idx}
                      ref={isActive ? activeLineRef : null}
                      onClick={() => onSeek(line.time)}
                      className={`cursor-pointer transition-all duration-200 px-2.5 py-1 rounded-xl ${
                        isActive
                          ? 'bg-amber-400/20 text-amber-300 font-bold'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <span className="text-[10px] opacity-40 font-mono mr-2 tabular-nums">
                        {formatTime(line.time)}
                      </span>
                      <span className="text-xs sm:text-sm">{line.text}</span>
                    </div>
                  );
                })
              ) : currentTrack?.lyrics ? (
                <div className="whitespace-pre-line text-xs sm:text-sm text-white/85 leading-relaxed">
                  {currentTrack.lyrics}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-2 text-white/50">
                  <FileText className="w-7 h-7 opacity-40" />
                  <span className="text-xs">{t.noLyricsShort}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Live VU Meter & FFT Analyzer View Inside Stage */
          <div className="w-[min(86vw,38dvh,360px)] aspect-square mx-auto rounded-[26px] overflow-y-auto border border-white/15 bg-neutral-900/90 backdrop-blur-xl flex flex-col gap-2.5 p-2.5 shadow-2xl">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" />
                {t.liveAnalyzer}
              </span>
              <button
                type="button"
                onClick={() => setViewMode('cover')}
                className="text-xs text-neutral-300 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
              >
                <Disc3 className="w-3.5 h-3.5" />
                <span>{t.coverView}</span>
              </button>
            </div>
            <AnalogVuMeters isPowerSaving={isPowerSaving} />
            <SpectrumVisualizer
              cutoffHz={cutoffHz}
              subwooferEnabled={subwooferEnabled}
              isPowerSaving={isPowerSaving}
            />
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* 2. TRACK TITLE & ARTIST (SINGLE CLEAN HIERARCHY)                  */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col items-center text-center px-2 mt-2">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight truncate max-w-full">
          {currentTrack?.title || 'İki Deli'}
        </h1>
        <p className="text-xs sm:text-sm font-medium text-white/70 mt-0.5 truncate max-w-full">
          {currentTrack?.artist || 'Hande Yener'}
          {currentTrack?.album ? ` · ${currentTrack.album}` : ''}
        </p>
      </div>

      {/* ================================================================= */}
      {/* 3. SECONDARY CONTROLS ROW (ANALYZER / TIMER / REPEAT / SHUFFLE)   */}
      {/* ================================================================= */}
      <div className="w-full flex items-center justify-between px-2 mt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setViewMode((prev) => (prev === 'analyzer' ? 'cover' : 'analyzer'))
            }
            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center cursor-pointer ${
              viewMode === 'analyzer'
                ? 'bg-amber-400 text-black font-bold'
                : 'bg-white/10 hover:bg-white/20 text-amber-400'
            }`}
            title={t.vuSpectrumToggle}
            aria-label={t.vuSpectrumToggle}
          >
            <Activity className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('sleeptimer')}
            className={`h-10 transition-all flex items-center justify-center gap-1.5 px-3 rounded-full cursor-pointer ${
              sleepTimerActive
                ? 'bg-amber-400 text-black font-mono text-xs font-bold'
                : 'w-10 bg-white/10 hover:bg-white/20 text-white/75 hover:text-white'
            }`}
            title={t.sleepTimer}
            aria-label={t.sleepTimer}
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
            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center cursor-pointer ${
              repeatMode !== 'off'
                ? 'bg-white/15 text-amber-400 border border-amber-400/40'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={`${t.repeat}: ${
              repeatMode === 'one' ? t.repeatOne : repeatMode === 'all' ? t.repeatAll : t.repeatOff
            }`}
            aria-label={t.repeat}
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
            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center cursor-pointer ${
              isShuffle
                ? 'bg-white/15 text-amber-400 border border-amber-400/40'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={t.shuffle}
            aria-label={t.shuffle}
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 4. UNOBSTRUCTED SYMMETRIC MIRROR WAVEFORM SCRUBBER                */}
      {/* ================================================================= */}
      <div dir="ltr" className="w-full flex flex-col gap-1 px-1 mt-2">
        <div
          ref={waveformRef}
          onClick={handleWaveformClick}
          className="w-full h-11 sm:h-12 flex items-center justify-between gap-[2px] sm:gap-[3px] py-0.5 cursor-pointer group"
          title={t.seekWaveformHint}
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
                    minHeight: '5px',
                  }}
                />
              </div>
            );
          })}
        </div>

        <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums px-1 text-white/75">
          <span className="font-semibold">{formatTime(effectiveCurrentTime)}</span>
          <span className="text-white/55">{formatTime(effectiveDuration)}</span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* 5. CLEAN TACTILE TRANSPORT CONTROLS                               */}
      {/* ================================================================= */}
      <div className="w-full flex items-center justify-center gap-3 sm:gap-4 mt-1">
        <button
          type="button"
          onClick={() => onSeek(Math.max(0, effectiveCurrentTime - 10))}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
          title={t.seekBack10}
          aria-label={t.seekBack10}
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPrevious}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/15 shadow-lg transition-transform active:scale-95 cursor-pointer"
          title={t.prevTrack}
          aria-label={t.prevTrack}
        >
          <SkipBack className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        <button
          type="button"
          data-play-btn="true"
          onClick={onPlayPause}
          className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full bg-white text-black flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
          title={isPlaying ? t.pause : t.play}
          aria-label={isPlaying ? t.pause : t.play}
        >
          {isPlaying ? (
            <Pause className="w-7 h-7 fill-current" />
          ) : (
            <Play className="w-7 h-7 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center border border-white/15 shadow-lg transition-transform active:scale-95 cursor-pointer"
          title={t.nextTrack}
          aria-label={t.nextTrack}
        >
          <SkipForward className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        <button
          type="button"
          onClick={() => onSeek(Math.min(effectiveDuration, effectiveCurrentTime + 10))}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
          title={t.seekForward10}
          aria-label={t.seekForward10}
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      {/* ================================================================= */}
      {/* 6. REAL AUDIO QUALITY & ACTIVE CODEC / ROUTE TELEMETRY            */}
      {/* ================================================================= */}
      {(() => {
        const displayRate = realQuality?.actualSampleRateLabel || formatRateText;
        const rateConverted =
          realQuality &&
          realQuality.sourceSampleRateHz > 0 &&
          realQuality.actualSampleRateHz > 0 &&
          realQuality.sourceSampleRateHz !== realQuality.actualSampleRateHz;
        const displayBits = realQuality?.actualBitDepthShort || `${effectivePcmBits}-Bit`;
        const displayDriver = realQuality?.driverLabel || 'AudioTrack';
        const routeKind = realQuality?.routeKind || 'speaker';

        const RouteIcon =
          routeKind === 'usbdac'
            ? Usb
            : routeKind === 'bluetooth'
              ? Bluetooth
              : routeKind === 'headphones'
                ? Headphones
                : Speaker;

        const routeAccentClass =
          routeKind === 'usbdac'
            ? 'text-emerald-400'
            : routeKind === 'bluetooth'
              ? 'text-blue-400'
              : routeKind === 'headphones'
                ? 'text-cyan-300'
                : 'text-white/70';

        return (
          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('output')}
            className="mt-1 w-full max-w-[390px] px-2.5 py-1 rounded-xl border border-white/10 bg-black/40 hover:border-amber-400/40 text-[10.5px] font-mono-numbers tabular-nums text-white/75 flex flex-col items-center gap-0.5 transition-colors cursor-pointer"
            title={t.realOutputQualityTitle}
          >
            {/* Row 1: Real Sample Rate · Real Bit Depth · Driver · Track Codec */}
            <div className="w-full flex items-center justify-center gap-1.5 truncate">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  realQuality?.isLiveNativePlayback
                    ? 'bg-emerald-400'
                    : isPlaying
                      ? 'bg-amber-400'
                      : 'bg-white/35'
                }`}
              />
              <span className="font-bold text-white">
                {rateConverted
                  ? `${realQuality.sourceSampleRateLabel.replace(' kHz', '')}→${displayRate}`
                  : displayRate}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-cyan-300 font-bold">{displayBits}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-white/80">{displayDriver}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="font-bold text-amber-400">{formatCodecText}</span>
              <span className="hidden sm:inline text-white/50">({formatBitrateText})</span>
            </div>

            {/* Row 2: Active Bluetooth Codec or USB DAC or Analog Route */}
            <div className="w-full flex items-center justify-center gap-1.5 text-[10px] truncate">
              <RouteIcon className={`w-3 h-3 shrink-0 ${routeAccentClass}`} />
              <span className={`font-bold ${routeAccentClass}`}>
                {routeKind === 'bluetooth'
                  ? `BT ${realQuality?.codecBadge || 'Codec'}`
                  : routeKind === 'usbdac'
                    ? 'USB DAC'
                    : realQuality?.codecBadge || t.systemOutput}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-white/75 truncate max-w-[130px] sm:max-w-[165px]">
                {realQuality?.deviceName || t.internalOutput}
              </span>
              {realQuality?.codecSpecLine && (
                <>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="text-white/60 truncate">{realQuality.codecSpecLine}</span>
                </>
              )}
            </div>
          </button>
        );
      })()}
    </div>
  );
};
