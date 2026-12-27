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
  trackBpm?: number | null;
  isAnalyzingBpm?: boolean;
  smartDjEnabled?: boolean;
  activeTempoSyncRatio?: number | null;
  activeAutoEqLabel?: string;
  activeAutoEqEnabled?: boolean;
  onOpenAutoEqSheet?: () => void;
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
  trackBpm = null,
  isAnalyzingBpm = false,
  smartDjEnabled = false,
  activeTempoSyncRatio = null,
  activeAutoEqLabel,
  activeAutoEqEnabled = false,
  onOpenAutoEqSheet,
}) => {
  const { t } = useLanguage();
  const { currentTime: liveCurrentTime, duration: liveDuration } = useAudioProgress(true);
  const effectiveCurrentTime = currentTime ?? liveCurrentTime;
  const effectiveDuration = duration ?? liveDuration;
  const [viewMode, setViewMode] = useState<'cover' | 'lyrics' | 'analyzer'>('cover');
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [isDisliked, setIsDisliked] = useState(false);
  const [showRgbDetails, setShowRgbDetails] = useState(false);
  const [showVinylLyrics, setShowVinylLyrics] = useState(false);
  const [coverLoadError, setCoverLoadError] = useState(false);

  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const vinylActiveLineRef = useRef<HTMLDivElement | null>(null);
  const vinylScrollRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const cdDiscRef = useRef<HTMLDivElement | null>(null);
  const cdAngleRef = useRef<number>(0);

  const [rgbInfo, setRgbInfo] = useState<RgbColorInfo>({
    r: 245,
    g: 158,
    b: 11,
    hex: '#F59E0B',
    rgbString: 'rgb(245, 158, 11)',
    bpc: 8,
    bpp: 24,
    totalColors: '16.777.216 (24-Bit)',
    colorGamut: 'Display-P3 Wide Gamut',
    luminance: 0.65,
    ambientGlow: '0 0 48px rgba(245, 158, 11, 0.36), 0 0 96px rgba(245, 158, 11, 0.18)',
  });
  const [prevGlowHex, setPrevGlowHex] = useState<string>('#F59E0B');
  const [glowCrossfading, setGlowCrossfading] = useState(false);
  const [glowFadeActive, setGlowFadeActive] = useState(false);

  useEffect(() => {
    setCoverLoadError(false);
    setIsDisliked(false);
    setShowVinylLyrics(false);
    let isCancelled = false;
    let rafId = 0;
    let timerId = 0;
    extract24BitRgbFromImage(currentTrack?.coverUrl, currentTrack?.coverColor || '#f59e0b').then(
      (info) => {
        if (!isCancelled) {
          setRgbInfo((current) => {
            if (current.hex !== info.hex) {
              setPrevGlowHex(current.hex);
              setGlowCrossfading(true);
              setGlowFadeActive(false);
              rafId = window.requestAnimationFrame(() => {
                setGlowFadeActive(true);
              });
              timerId = window.setTimeout(() => {
                setGlowCrossfading(false);
                setGlowFadeActive(false);
              }, 640);
            }
            return info;
          });
        }
      }
    );
    return () => {
      isCancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
    };
  }, [currentTrack?.id, currentTrack?.coverUrl, currentTrack?.coverColor]);

  // Smooth slow turntable/CD rotation (20 deg/sec = 18s per full rotation)
  useEffect(() => {
    const discEl = cdDiscRef.current;
    if (!discEl) return;

    discEl.style.transform = `rotate(${cdAngleRef.current.toFixed(2)}deg)`;

    if (!cdSpinEnabled || !isPlaying || viewMode !== 'cover') {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const degPerMs = 20 / 1000;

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
      if (showVinylLyrics && viewMode === 'cover' && vinylActiveLineRef.current && vinylScrollRef.current) {
        vinylActiveLineRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
    }
  }, [effectiveCurrentTime, hasSyncedLyrics, syncedLines, activeLineIndex, viewMode, showVinylLyrics]);

  useEffect(() => {
    if (showVinylLyrics && viewMode === 'cover' && vinylActiveLineRef.current && vinylScrollRef.current) {
      const timer = window.setTimeout(() => {
        vinylActiveLineRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [showVinylLyrics, viewMode]);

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

  const handleScrubAtClientX = (clientX: number) => {
    if (!scrubberRef.current || effectiveDuration <= 0) return;
    const rect = scrubberRef.current.getBoundingClientRect();
    const percentage = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(percentage * effectiveDuration);
  };

  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, Math.max(0, effectiveCurrentTime / effectiveDuration)) : 0;
  const progressPct = Math.round(progressRatio * 1000) / 10;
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

  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDisliked(false);
    if (currentTrack && onToggleLike) {
      onToggleLike(currentTrack.id);
    }
  };

  const handleDislikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDisliked((d) => !d);
    if (isLiked && currentTrack && onToggleLike) {
      onToggleLike(currentTrack.id);
    }
  };

  // Layout classification per skin
  const isIntegratedHeaderSkin = designSkin === 'pure_oled' || designSkin === 'bento_spatial';
  const isLiquidGlass = designSkin === 'liquid_glass';
  const isVinyl = designSkin === 'vinyl_hi_fi';
  const isPureOled = designSkin === 'pure_oled';
  const isPrism = designSkin === 'cyber_prism';
  const isWalkman = designSkin === 'walkman_reference';
  const isBento = designSkin === 'bento_spatial';

  // Reusable Action Buttons (Like, Dislike, RGB, Lyrics, Queue)
  const renderActionRow = (compact = false) => {
    const btnShape = isPrism
      ? 'rounded-lg'
      : isVinyl || isBento
        ? 'rounded-xl'
        : 'rounded-full';
    const clusterBg = isPureOled
      ? 'bg-transparent border-transparent px-0'
      : isLiquidGlass
        ? 'bg-white/12 backdrop-blur-xl border border-white/25'
        : isVinyl || isWalkman || isPrism || isBento
          ? 'aura-deck-key border'
          : 'bg-black/55 backdrop-blur-md border border-white/15';

    const iconBtnClass = isPureOled
      ? 'w-9 h-9 rounded-full hover:bg-white/10'
      : `${compact ? 'w-8 h-8' : 'w-8 h-8'} ${btnShape} ${
          isLiquidGlass
            ? 'bg-white/12 backdrop-blur-xl border border-white/25'
            : isVinyl || isWalkman || isPrism || isBento
              ? 'aura-deck-key border'
              : 'bg-black/55 backdrop-blur-md border border-white/15'
        }`;

    return (
      <div
        data-album-overlay={!isPureOled && !isBento ? 'true' : undefined}
        className={`flex items-center justify-between gap-1.5 z-20 ${compact ? 'shrink-0' : 'w-full mt-2 px-1'}`}
      >
        <div className={`flex items-center gap-0.5 px-1 py-0.5 ${btnShape} ${clusterBg}`}>
          <button
            type="button"
            onClick={handleLikeClick}
            className={`w-8 h-8 ${btnShape} flex items-center justify-center transition-colors cursor-pointer ${
              isLiked ? 'text-emerald-400' : 'text-white/75 hover:text-white'
            }`}
            title={isLiked ? t.favoriteRemove : t.favoriteAdd}
            aria-label={t.likeLabel}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
          </button>
          {!compact && (
            <>
              <div className="w-[1px] h-3.5 bg-white/20" />
              <button
                type="button"
                onClick={handleDislikeClick}
                className={`w-8 h-8 ${btnShape} flex items-center justify-center transition-colors cursor-pointer ${
                  isDisliked ? 'text-rose-400' : 'text-white/75 hover:text-white'
                }`}
                title={t.dislikeLabel}
                aria-label={t.dislikeLabel}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowRgbDetails((v) => !v);
            }}
            className={`${iconBtnClass} flex items-center justify-center transition-colors cursor-pointer ${
              showRgbDetails ? 'text-amber-300 border-amber-400/60' : 'text-white/80 hover:text-white'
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
              setViewMode((prev) => (prev === 'lyrics' ? 'cover' : 'lyrics'));
            }}
            className={`${iconBtnClass} flex items-center justify-center transition-colors cursor-pointer ${
              viewMode === 'lyrics' ? 'text-amber-400' : 'text-white/80 hover:text-amber-400'
            }`}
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
            className={`${iconBtnClass} flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer`}
            title={t.libraryTitle}
            aria-label={t.libraryTitle}
          >
            <ListMusic className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  // Interactive Scrubber tailored per Design Skin
  const renderScrubber = () => {
    const rateTxt = formatTime(effectiveCurrentTime);
    const durTxt = formatTime(effectiveDuration);

    // 1. LIQUID GLASS: Specular floating liquid pill track + glow handle
    if (isLiquidGlass) {
      return (
        <div dir="ltr" className="w-full flex flex-col gap-1.5 px-0.5">
          <div
            ref={scrubberRef}
            onClick={(e) => handleScrubAtClientX(e.clientX)}
            className="w-full h-8 flex items-center cursor-pointer group"
            title={t.seekWaveformHint}
          >
            <div className="relative w-full h-2.5 rounded-full bg-white/15 backdrop-blur-md border border-white/15 overflow-visible shadow-inner">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, rgba(255,255,255,0.45) 0%, var(--accent-color) 100%)',
                  boxShadow: '0 0 14px var(--accent-glow)',
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-white/80 shadow-[0_0_12px_rgba(255,255,255,0.85)] transition-transform group-hover:scale-115"
                style={{ left: `${progressPct}%` }}
              />
            </div>
          </div>
          <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums text-white/75">
            <span className="font-semibold">{rateTxt}</span>
            <span className="text-white/55">{durTxt}</span>
          </div>
        </div>
      );
    }

    // 2. VINYL HI-FI: Calibrated Analog Linear Tape Ruler with brass thumb
    if (isVinyl) {
      return (
        <div dir="ltr" className="w-full flex flex-col gap-1 px-0.5">
          <div
            ref={scrubberRef}
            onClick={(e) => handleScrubAtClientX(e.clientX)}
            className="w-full h-9 flex flex-col justify-center cursor-pointer group"
            title={t.seekWaveformHint}
          >
            <div className="relative w-full h-2 rounded-sm bg-black/40 border border-amber-300/20 overflow-visible">
              <div
                className="h-full rounded-sm transition-all duration-100"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #b45309 0%, var(--accent-color) 100%)',
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-5 rounded-[4px] bg-amber-300 border border-amber-950/60 shadow-md"
                style={{ left: `${progressPct}%` }}
              />
            </div>
            {/* Calibrated hairline scale ticks */}
            <div className="w-full flex justify-between px-0.5 mt-1.5 opacity-45 pointer-events-none">
              {Array.from({ length: 21 }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-[1px] bg-amber-200 ${idx % 5 === 0 ? 'h-2' : 'h-1'}`}
                />
              ))}
            </div>
          </div>
          <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums text-white/75">
            <span className="font-semibold text-amber-300">{rateTxt}</span>
            <span className="text-white/55">{durTxt}</span>
          </div>
        </div>
      );
    }

    // 3. PURE OLED MINIMAL: Razor Hairline Swiss Slider
    if (isPureOled) {
      return (
        <div dir="ltr" className="w-full flex flex-col gap-1">
          <div
            ref={scrubberRef}
            onClick={(e) => handleScrubAtClientX(e.clientX)}
            className="w-full h-7 flex items-center cursor-pointer group"
            title={t.seekWaveformHint}
          >
            <div className="relative w-full h-[3px] group-hover:h-[5px] transition-all bg-white/20 rounded-full overflow-visible">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--accent-color, #ffffff)',
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full shadow-sm"
                style={{
                  left: `${progressPct}%`,
                  backgroundColor: 'var(--accent-color, #ffffff)',
                }}
              />
            </div>
          </div>
          <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums text-white/65">
            <span className="font-semibold text-white">{rateTxt}</span>
            <span>{durTxt}</span>
          </div>
        </div>
      );
    }

    // 4. WALKMAN GOLD REFERENCE: Dual-Rail Copper-Gold Precision Slider
    if (isWalkman) {
      return (
        <div dir="ltr" className="w-full flex flex-col gap-1 px-0.5">
          <div
            ref={scrubberRef}
            onClick={(e) => handleScrubAtClientX(e.clientX)}
            className="w-full h-8 flex items-center cursor-pointer group"
            title={t.seekWaveformHint}
          >
            <div className="relative w-full h-1.5 rounded-full bg-white/12 border border-amber-400/20 overflow-visible">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #d97706 0%, #fbbf24 100%)',
                  boxShadow: '0 0 10px rgba(245, 158, 11, 0.45)',
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#1a1816] border-2 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.55)] flex items-center justify-center"
                style={{ left: `${progressPct}%` }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
              </span>
            </div>
          </div>
          <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums text-white/75">
            <span className="font-bold text-amber-300">{rateTxt}</span>
            <span className="text-white/50">{durTxt}</span>
          </div>
        </div>
      );
    }

    // 5. OBSIDIAN / CYBER PRISM / BENTO SPATIAL: Waveform Bars (rounded vs crisp prism blocks)
    return (
      <div dir="ltr" className="w-full flex flex-col gap-1 px-0.5">
        <div
          ref={scrubberRef}
          onClick={(e) => handleScrubAtClientX(e.clientX)}
          className="w-full h-10 sm:h-11 flex items-center justify-between gap-[2px] sm:gap-[3px] py-0.5 cursor-pointer group"
          title={t.seekWaveformHint}
        >
          {waveformBars.map((heightPercent, idx) => {
            const isPlayed = idx <= currentBarIndex;
            return (
              <div key={idx} className="flex-1 h-full flex items-center justify-center">
                <div
                  className={`w-full transition-all duration-100 ${
                    isPrism ? 'rounded-[2px]' : 'rounded-full'
                  } ${isPlayed ? 'waveform-bar-played' : 'waveform-bar-unplayed'}`}
                  style={{
                    height: `${heightPercent}%`,
                    minHeight: '5px',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="w-full flex items-center justify-between text-[11px] font-mono-numbers tabular-nums px-0.5 text-white/75">
          <span className="font-semibold">{rateTxt}</span>
          <span className="text-white/55">{durTxt}</span>
        </div>
      </div>
    );
  };

  // Secondary Controls Row (Analyzer / Sleep Timer / Repeat / Shuffle)
  const renderSecondaryRow = () => {
    const keyShape = isPrism
      ? 'rounded-lg'
      : isVinyl
        ? 'rounded-xl'
        : isBento
          ? 'rounded-xl'
          : 'rounded-full';
    const keyBg = isPureOled
      ? 'bg-transparent hover:bg-white/10'
      : isLiquidGlass
        ? 'bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20'
        : isVinyl || isWalkman || isPrism || isBento
          ? 'aura-deck-key border hover:brightness-110'
          : 'bg-white/10 hover:bg-white/20';

    if (isBento) {
      return (
        <div className="w-full grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode((prev) => (prev === 'analyzer' ? 'cover' : 'analyzer'))}
            className={`h-9 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer text-[11px] font-semibold ${
              viewMode === 'analyzer'
                ? 'bg-amber-400 text-black font-bold'
                : 'aura-deck-key border text-amber-400'
            }`}
            title={t.vuSpectrumToggle}
            aria-label={t.vuSpectrumToggle}
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="truncate hidden sm:inline">FFT</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('sleeptimer')}
            className={`h-9 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer text-[11px] font-mono ${
              sleepTimerActive
                ? 'bg-amber-400 text-black font-bold'
                : 'aura-deck-key border text-white/75 hover:text-white'
            }`}
            title={t.sleepTimer}
            aria-label={t.sleepTimer}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            {sleepTimerActive && sleepTimerRemaining && (
              <span className="text-[10px] tabular-nums">{sleepTimerRemaining}</span>
            )}
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            className={`h-9 rounded-xl transition-all flex items-center justify-center cursor-pointer ${
              repeatMode !== 'off'
                ? 'aura-deck-key border text-amber-400 ring-1 ring-amber-400/40'
                : 'aura-deck-key border text-white/60 hover:text-white'
            }`}
            title={`${t.repeat}: ${
              repeatMode === 'one' ? t.repeatOne : repeatMode === 'all' ? t.repeatAll : t.repeatOff
            }`}
            aria-label={t.repeat}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Repeat className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleShuffle}
            className={`h-9 rounded-xl transition-all flex items-center justify-center cursor-pointer ${
              isShuffle
                ? 'aura-deck-key border text-amber-400 ring-1 ring-amber-400/40'
                : 'aura-deck-key border text-white/60 hover:text-white'
            }`}
            title={t.shuffle}
            aria-label={t.shuffle}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div className="w-full flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode((prev) => (prev === 'analyzer' ? 'cover' : 'analyzer'))}
            className={`w-9 h-9 sm:w-10 sm:h-10 ${keyShape} transition-all flex items-center justify-center cursor-pointer ${
              viewMode === 'analyzer'
                ? 'bg-amber-400 text-black font-bold'
                : `${keyBg} text-amber-400`
            }`}
            title={t.vuSpectrumToggle}
            aria-label={t.vuSpectrumToggle}
          >
            <Activity className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings && onOpenSettings('sleeptimer')}
            className={`h-9 sm:h-10 transition-all flex items-center justify-center gap-1.5 px-2.5 ${keyShape} cursor-pointer ${
              sleepTimerActive
                ? 'bg-amber-400 text-black font-mono text-xs font-bold'
                : `w-9 sm:w-10 ${keyBg} text-white/75 hover:text-white`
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
            className={`w-9 h-9 sm:w-10 sm:h-10 ${keyShape} transition-all flex items-center justify-center cursor-pointer ${
              repeatMode !== 'off'
                ? `${keyBg} text-amber-400 border border-amber-400/45`
                : `${keyBg} text-white/60 hover:text-white`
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
            className={`w-9 h-9 sm:w-10 sm:h-10 ${keyShape} transition-all flex items-center justify-center cursor-pointer ${
              isShuffle
                ? `${keyBg} text-amber-400 border border-amber-400/45`
                : `${keyBg} text-white/60 hover:text-white`
            }`}
            title={t.shuffle}
            aria-label={t.shuffle}
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  // Transport Row tailored per Design Skin
  const renderTransportRow = () => {
    const seekClass = isPureOled
      ? 'w-10 h-10 rounded-full text-white/70 hover:text-white hover:bg-white/10'
      : isVinyl
        ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl aura-deck-key border text-white/75 hover:text-white'
        : isPrism
          ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-lg aura-deck-key border text-white/75 hover:text-white'
          : isWalkman
            ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-full aura-deck-key border text-amber-200/80 hover:text-amber-300'
            : isLiquidGlass
              ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/12 backdrop-blur-md border border-white/20 text-white/80 hover:text-white'
              : isBento
                ? 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10'
                : 'w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white';

    const skipClass = isPureOled
      ? 'w-12 h-12 rounded-full text-white hover:bg-white/10'
      : isVinyl
        ? 'w-12 h-12 sm:w-13 sm:h-13 rounded-xl aura-deck-key border text-white shadow-md'
        : isPrism
          ? 'w-11 h-11 sm:w-13 sm:h-13 rounded-xl aura-deck-key border text-white shadow-md'
          : isWalkman
            ? 'w-12 h-12 sm:w-13 sm:h-13 rounded-full aura-deck-key border text-white shadow-lg'
            : isLiquidGlass
              ? 'w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-white/14 backdrop-blur-xl border border-white/25 text-white shadow-lg'
              : isBento
                ? 'w-11 h-11 rounded-xl aura-deck-key border text-white'
                : 'w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 shadow-lg';

    const playClass = isBento
      ? 'w-20 sm:w-24 h-12 rounded-2xl shadow-xl hover:scale-[1.03] active:scale-95'
      : isVinyl
        ? 'w-15 h-15 sm:w-16 sm:h-16 rounded-2xl shadow-2xl ring-2 ring-amber-300/35 hover:scale-105 active:scale-95'
        : isPrism
          ? 'w-15 h-15 sm:w-16 sm:h-16 rounded-2xl shadow-2xl hover:scale-105 active:scale-95'
          : isWalkman
            ? 'w-16 h-16 sm:w-[68px] sm:h-[68px] rounded-full shadow-2xl ring-2 ring-amber-400/55 hover:scale-105 active:scale-95'
            : isPureOled
              ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-xl hover:scale-105 active:scale-95'
              : 'w-15 h-15 sm:w-[68px] sm:h-[68px] rounded-full shadow-2xl hover:scale-105 active:scale-95';

    return (
      <div
        className={`w-full flex items-center ${
          isBento ? 'justify-between gap-1.5' : 'justify-center gap-2.5 sm:gap-4'
        }`}
      >
        <button
          type="button"
          onClick={() => onSeek(Math.max(0, effectiveCurrentTime - 10))}
          className={`${seekClass} flex items-center justify-center transition-transform active:scale-90 cursor-pointer`}
          title={t.seekBack10}
          aria-label={t.seekBack10}
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPrevious}
          className={`${skipClass} flex items-center justify-center transition-transform active:scale-95 cursor-pointer`}
          title={t.prevTrack}
          aria-label={t.prevTrack}
        >
          <SkipBack className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        <button
          type="button"
          data-play-btn="true"
          onClick={onPlayPause}
          className={`${playClass} flex items-center justify-center transition-all cursor-pointer`}
          title={isPlaying ? t.pause : t.play}
          aria-label={isPlaying ? t.pause : t.play}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
          ) : (
            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          className={`${skipClass} flex items-center justify-center transition-transform active:scale-95 cursor-pointer`}
          title={t.nextTrack}
          aria-label={t.nextTrack}
        >
          <SkipForward className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        <button
          type="button"
          onClick={() => onSeek(Math.min(effectiveDuration, effectiveCurrentTime + 10))}
          className={`${seekClass} flex items-center justify-center transition-transform active:scale-90 cursor-pointer`}
          title={t.seekForward10}
          aria-label={t.seekForward10}
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>
    );
  };

  // Real Audio Quality & Route Readout tailored per Design Skin
  const renderAudioTelemetry = () => {
    // Pure OLED & Bento use a crisp unboxed 1-line typographic telemetry button (Zero-Pill discipline)
    if (isPureOled || isBento) {
      return (
        <button
          type="button"
          onClick={() => onOpenSettings && onOpenSettings('output')}
          className="w-full py-1 px-2 text-[10.5px] font-mono-numbers tabular-nums text-white/70 hover:text-amber-400 flex items-center justify-center gap-1.5 truncate transition-colors cursor-pointer"
          title={t.realOutputQualityTitle}
        >
          <span className="font-bold text-white">
            {rateConverted
              ? `${realQuality.sourceSampleRateLabel.replace(' kHz', '')}→${displayRate}`
              : displayRate}
          </span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className="text-cyan-300 font-bold">{displayBits}</span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className="font-bold text-amber-400">{formatCodecText}</span>
          <span className="text-white/30" aria-hidden="true">·</span>
          <RouteIcon className={`w-3 h-3 shrink-0 ${routeAccentClass}`} />
          <span className="truncate max-w-[130px] text-white/75">
            {routeKind === 'bluetooth'
              ? `${realQuality?.codecBadge || 'BT'} · ${realQuality?.deviceName || ''}`
              : realQuality?.deviceName || displayDriver}
          </span>
        </button>
      );
    }

    const plateClass = isVinyl
      ? 'rounded-xl border border-amber-300/20 bg-black/30'
      : isLiquidGlass
        ? 'rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md'
        : isPrism
          ? 'rounded-lg border border-sky-400/20 bg-black/35'
          : isWalkman
            ? 'rounded-xl border border-amber-400/25 bg-black/45'
            : 'rounded-xl border border-white/10 bg-black/40';

    return (
      <button
        type="button"
        onClick={() => onOpenSettings && onOpenSettings('output')}
        className={`w-full max-w-[390px] mx-auto px-2.5 py-1 ${plateClass} hover:border-amber-400/45 text-[10.5px] font-mono-numbers tabular-nums text-white/75 flex flex-col items-center gap-0.5 transition-colors cursor-pointer`}
        title={t.realOutputQualityTitle}
      >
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
  };

  return (
    <div className="relative w-full max-w-md lg:max-w-lg h-full mx-auto flex flex-col items-center justify-evenly px-3 sm:px-5 py-1 sm:py-3 text-white select-none">
      {/* Dynamic Album Cover Ambient Glow Radial Halo (above dotted bg, behind vinyl) */}
      {coverAuraSync && designSkin !== 'pure_oled' && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 -top-6 -z-10 h-[440px] pointer-events-none flex items-center justify-center transition-opacity duration-[600ms] ease-out"
          style={{
            opacity: isPlaying ? (isLiquidGlass ? 0.85 : 0.72) : 0.32,
          }}
        >
          {/* Previous track halo fading out cleanly over 600ms */}
          {glowCrossfading && (
            <div
              className="absolute w-[min(120vw,520px)] h-[min(120vw,520px)] rounded-full transition-opacity duration-[600ms] ease-in-out"
              style={{
                opacity: glowFadeActive ? 0 : 1,
                background: `radial-gradient(circle at 50% 50%, ${prevGlowHex}75 0%, ${prevGlowHex}36 32%, ${prevGlowHex}12 56%, transparent 74%)`,
                filter: 'blur(18px)',
              }}
            />
          )}
          {/* Active dominant vibrant color halo fading smoothly to 0% */}
          <div
            className="w-[min(120vw,520px)] h-[min(120vw,520px)] rounded-full transition-opacity duration-[600ms] ease-in-out"
            style={{
              opacity: glowCrossfading ? (glowFadeActive ? 1 : 0) : 1,
              background: `radial-gradient(circle at 50% 50%, ${rgbInfo.hex}75 0%, ${rgbInfo.hex}36 32%, ${rgbInfo.hex}12 56%, transparent 74%)`,
              filter: 'blur(18px)',
            }}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. PROPORTIONAL ARTWORK / LYRICS / LIVE ANALYZER STAGE            */}
      {/* ================================================================= */}
      <div className="w-full flex flex-col items-center justify-center relative shrink-0">
        {viewMode === 'cover' ? (
          cdSpinEnabled ? (
            <div className="relative flex flex-col items-center w-[min(70vw,33dvh,295px)] lg:w-[min(325px,41dvh)] mx-auto">
              {/* Vinyl Turntable Tonearm Accent on vinyl_hi_fi */}
              {isVinyl && (
                <div
                  aria-hidden="true"
                  className={`hidden xs:block sm:block absolute -top-2 -right-5 z-20 pointer-events-none origin-[24px_12px] transition-transform duration-700 ease-out ${
                    isPlaying ? 'rotate-[16deg]' : '-rotate-[12deg]'
                  }`}
                >
                  <svg width="56" height="118" viewBox="0 0 56 118" fill="none">
                    <circle cx="30" cy="14" r="10" fill="#2a2219" stroke="#f5c451" strokeWidth="2" />
                    <circle cx="30" cy="14" r="3.5" fill="#f5c451" />
                    <path
                      d="M30 22 L28 74 L14 102"
                      stroke="#e5cfa0"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <rect
                      x="7"
                      y="98"
                      width="11"
                      height="16"
                      rx="2.5"
                      transform="rotate(24 12 104)"
                      fill="#18130f"
                      stroke="#f5c451"
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>
              )}

              <div
                data-album-overlay="true"
                role="button"
                tabIndex={0}
                onClick={() => setShowVinylLyrics((v) => !v)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShowVinylLyrics((v) => !v);
                  }
                }}
                title={showVinylLyrics ? 'Plağa dön' : 'Senkronize şarkı sözleri'}
                className="relative w-full aspect-square rounded-full flex items-center justify-center transition-shadow duration-500 cursor-pointer"
                style={{
                  boxShadow:
                    isPlaying && coverAuraSync
                      ? rgbInfo.ambientGlow
                      : '0 20px 50px rgba(0,0,0,0.55)',
                }}
              >
                <div
                  ref={cdDiscRef}
                  className={`relative w-full h-full rounded-full overflow-hidden border-2 bg-[#141418] will-change-transform ${
                    isWalkman || isVinyl ? 'border-amber-300/40' : 'border-white/25'
                  }`}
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

                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full pointer-events-none opacity-20 mix-blend-screen"
                  style={{
                    background:
                      'conic-gradient(from 35deg at 50% 50%, transparent 0deg, rgba(255,255,255,0.35) 26deg, transparent 60deg, transparent 180deg, rgba(255,255,255,0.25) 206deg, transparent 240deg, transparent 360deg)',
                  }}
                />

                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
                >
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-black/25 backdrop-blur-[1px] border border-white/40 flex items-center justify-center shadow-md">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#111113]/90 border border-white/35" />
                  </div>
                </div>

                {showVinylLyrics && (
                  <div
                    className="absolute inset-0 z-25 rounded-full bg-black/70 backdrop-blur-[2px] border border-amber-400/25 flex flex-col items-center justify-between px-6 py-7 text-center overflow-hidden"
                    aria-label="Senkronize şarkı sözleri"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300/90 shrink-0">
                      <Mic2 className="w-3 h-3" />
                      <span>{hasSyncedLyrics ? 'Senkronize LRC' : 'Şarkı Sözü'}</span>
                    </div>

                    <div
                      ref={vinylScrollRef}
                      className="w-full flex-1 overflow-y-auto my-2 flex flex-col items-center justify-start gap-2 px-1 [scrollbar-width:none]"
                    >
                      {hasSyncedLyrics ? (
                        <div className="w-full py-10 flex flex-col gap-2.5">
                          {syncedLines.map((line, idx) => {
                            const isActive = idx === activeLineIndex;
                            const isNear = Math.abs(idx - activeLineIndex) === 1;
                            return (
                              <div
                                key={idx}
                                ref={isActive ? vinylActiveLineRef : null}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSeek(line.time);
                                }}
                                className={`px-2 py-0.5 rounded-lg transition-all duration-300 leading-snug ${
                                  isActive
                                    ? 'text-amber-300 font-extrabold text-[13px] sm:text-sm scale-[1.04] drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                                    : isNear
                                      ? 'text-white/75 font-medium text-xs'
                                      : 'text-white/40 text-[11px]'
                                }`}
                              >
                                {line.text || '♪'}
                              </div>
                            );
                          })}
                        </div>
                      ) : currentTrack?.lyrics ? (
                        <div className="whitespace-pre-line text-xs text-white/85 leading-relaxed py-6">
                          {currentTrack.lyrics}
                        </div>
                      ) : (
                        <div className="flex-1 h-full flex flex-col items-center justify-center gap-1.5 text-white/60">
                          <FileText className="w-6 h-6 opacity-50" />
                          <span className="text-xs font-medium">{t.noLyricsShort}</span>
                        </div>
                      )}
                    </div>

                    <span className="text-[9px] font-mono text-white/50 shrink-0">
                      Plağa dönmek için dokun
                    </span>
                  </div>
                )}

                {showRgbDetails && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRgbDetails(false);
                    }}
                    className="absolute top-6 right-5 left-5 z-30 p-2.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/15 flex flex-col gap-1 text-[10px] font-mono cursor-pointer text-white"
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

              {!isIntegratedHeaderSkin && renderActionRow(false)}
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              {isVinyl && (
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
                className="aura-cover-frame relative z-10 group w-[min(70vw,34dvh,295px)] lg:w-[min(325px,41dvh)] aspect-square mx-auto overflow-hidden border border-white/15 bg-black/80 shadow-2xl transition-all duration-500"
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

                {!isIntegratedHeaderSkin && (
                  <>
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />
                    <div className="absolute inset-x-0 bottom-2 px-3 z-20">
                      {renderActionRow(false)}
                    </div>
                  </>
                )}

                {showRgbDetails && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowRgbDetails(false);
                    }}
                    className="absolute top-3 right-3 left-3 z-30 p-2.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/15 flex flex-col gap-1 text-[10px] font-mono cursor-pointer text-white"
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
          <div
            data-album-overlay="true"
            className="w-[min(70vw,34dvh,295px)] lg:w-[min(325px,41dvh)] aspect-square mx-auto rounded-[26px] overflow-hidden border border-white/15 bg-black/90 backdrop-blur-xl flex flex-col p-3.5 shadow-2xl relative text-white"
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
          <div className="w-[min(86vw,36dvh,350px)] aspect-square mx-auto rounded-[26px] overflow-y-auto border border-white/15 bg-neutral-900/90 backdrop-blur-xl flex flex-col gap-2.5 p-2.5 shadow-2xl">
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
      {/* 2. ADAPTIVE MAIN PLAYER CONTROL DECK (RESTYLED PER DESIGN SKIN)   */}
      {/* ================================================================= */}
      {isBento ? (
        /* LAYOUT A: BENTO SPATIAL MODULAR 3-TILE CONSOLE */
        <div className="w-full flex flex-col gap-2 mt-1.5">
          {/* Tile 1: Editorial Left-Aligned Title + Compact Utility Actions */}
          <div className="w-full aura-deck-surface border rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-tight truncate">
                  {currentTrack?.title || `${t.brandShort} ${t.brandSuffix}`}
                </h1>
                {(trackBpm || currentTrack?.bpm || isAnalyzingBpm) && (
                  <button
                    type="button"
                    onClick={() => onOpenSettings && onOpenSettings('transitions')}
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      smartDjEnabled
                        ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 hover:bg-amber-400/25'
                        : 'bg-white/8 border-white/15 text-white/80 hover:text-white'
                    }`}
                    title="Akıllı DJ & BPM Ayarları"
                  >
                    <Activity className="w-2.5 h-2.5 shrink-0" />
                    <span>
                      {trackBpm || currentTrack?.bpm
                        ? `${trackBpm || currentTrack?.bpm} BPM`
                        : 'BPM...'}
                    </span>
                  </button>
                )}
                {onOpenAutoEqSheet && (
                  <button
                    type="button"
                    onClick={onOpenAutoEqSheet}
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold max-w-[115px] whitespace-nowrap transition-colors cursor-pointer ${
                      activeAutoEqEnabled
                        ? 'bg-amber-400/15 border-amber-400/45 text-amber-300 hover:bg-amber-400/25'
                        : 'bg-white/8 border-white/15 text-white/75 hover:text-white'
                    }`}
                    title="Hızlı Kulaklık Profili (AutoEQ)"
                  >
                    <Headphones className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{activeAutoEqLabel || 'AutoEQ'}</span>
                  </button>
                )}
              </div>
              <p className="text-xs font-medium text-white/70 truncate mt-0.5">
                {currentTrack?.artist || t.emptyNoMatchesHint}
                {currentTrack?.album ? ` · ${currentTrack.album}` : ''}
              </p>
            </div>
            {renderActionRow(true)}
          </div>

          {/* Tile 2: Scrubber + 4-Button Utility Bar */}
          <div className="w-full aura-deck-surface border rounded-2xl px-3 py-2 flex flex-col gap-2">
            {renderScrubber()}
            {renderSecondaryRow()}
          </div>

          {/* Tile 3: Full-Width Transport Capsule + Unboxed Audio Readout */}
          <div className="w-full aura-deck-surface border rounded-2xl px-2.5 py-2 flex flex-col gap-1">
            {renderTransportRow()}
            {renderAudioTelemetry()}
          </div>
        </div>
      ) : isPureOled ? (
        /* LAYOUT B: PURE OLED MINIMAL SWISS TYPOGRAPHY */
        <div className="w-full flex flex-col gap-2.5 px-1 mt-1.5">
          <div className="w-full flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight truncate">
                  {currentTrack?.title || `${t.brandShort} ${t.brandSuffix}`}
                </h1>
                {(trackBpm || currentTrack?.bpm || isAnalyzingBpm) && (
                  <button
                    type="button"
                    onClick={() => onOpenSettings && onOpenSettings('transitions')}
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      smartDjEnabled
                        ? 'border-amber-400/45 text-amber-300 bg-amber-400/10'
                        : 'border-white/20 text-white/75'
                    }`}
                    title="Akıllı DJ & BPM Ayarları"
                  >
                    <Activity className="w-2.5 h-2.5 shrink-0" />
                    <span>
                      {trackBpm || currentTrack?.bpm
                        ? `${trackBpm || currentTrack?.bpm} BPM`
                        : 'BPM...'}
                    </span>
                  </button>
                )}
                {onOpenAutoEqSheet && (
                  <button
                    type="button"
                    onClick={onOpenAutoEqSheet}
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold max-w-[115px] whitespace-nowrap transition-colors cursor-pointer ${
                      activeAutoEqEnabled
                        ? 'border-amber-400/45 text-amber-300 bg-amber-400/10'
                        : 'border-white/20 text-white/75 hover:text-white'
                    }`}
                    title="Hızlı Kulaklık Profili (AutoEQ)"
                  >
                    <Headphones className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{activeAutoEqLabel || 'AutoEQ'}</span>
                  </button>
                )}
              </div>
              <p className="text-xs sm:text-sm font-medium text-white/65 truncate mt-0.5">
                {currentTrack?.artist || t.emptyNoMatchesHint}
                {currentTrack?.album ? ` · ${currentTrack.album}` : ''}
              </p>
            </div>
            {renderActionRow(true)}
          </div>

          {renderScrubber()}
          {renderSecondaryRow()}
          {renderTransportRow()}
          {renderAudioTelemetry()}
        </div>
      ) : (
        /* LAYOUT C: UNIFIED DECK CONSOLES (OBSIDIAN / LIQUID GLASS / VINYL / PRISM / WALKMAN) */
        <div
          className={`w-full flex flex-col gap-2 mt-1.5 transition-all ${
            isLiquidGlass
              ? 'aura-deck-surface border backdrop-blur-2xl rounded-[30px] px-3.5 py-2.5 sm:p-4'
              : isVinyl
                ? 'aura-deck-surface border rounded-2xl px-3.5 py-2.5 sm:p-3.5'
                : isPrism
                  ? 'aura-deck-surface border rounded-xl px-3 py-2.5 sm:p-3.5'
                  : isWalkman
                    ? 'aura-deck-surface border rounded-[22px] px-3.5 py-2.5 sm:p-3.5'
                    : 'px-1'
          }`}
        >
          {/* Walkman Gold Reference Integrated Top Audio Crest */}
          {isWalkman && (
            <div className="w-full flex items-center justify-between text-[10px] font-mono tabular-nums uppercase tracking-wider text-amber-300/90 border-b border-amber-400/20 pb-1.5">
              <span className="font-bold">HI-RES REFERENCE</span>
              <span>
                {displayRate} · {displayBits} · {formatCodecText}
              </span>
            </div>
          )}

          {/* Track Title, Artist & Live BPM Tempo Badge */}
          <div className="w-full flex flex-col items-center text-center px-1">
            <h1
              className={`text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight truncate max-w-full ${
                isVinyl ? 'tracking-wide' : ''
              }`}
            >
              {currentTrack?.title || `${t.brandShort} ${t.brandSuffix}`}
            </h1>
            <div className="flex items-center justify-center gap-2 mt-0.5 max-w-full flex-wrap">
              <p className="text-xs sm:text-sm font-medium text-white/70 truncate max-w-[240px] sm:max-w-xs">
                {currentTrack?.artist || t.emptyNoMatchesHint}
                {currentTrack?.album ? ` · ${currentTrack.album}` : ''}
              </p>
              {(trackBpm || currentTrack?.bpm || isAnalyzingBpm) && (
                <button
                  type="button"
                  onClick={() => onOpenSettings && onOpenSettings('transitions')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono tabular-nums font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    smartDjEnabled
                      ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 hover:bg-amber-400/25'
                      : 'bg-black/40 border-white/15 text-white/80 hover:border-white/30'
                  }`}
                  title="Akıllı DJ & BPM Ayarları"
                >
                  <Activity className="w-2.5 h-2.5 shrink-0" />
                  <span>
                    {trackBpm || currentTrack?.bpm
                      ? `${trackBpm || currentTrack?.bpm} BPM`
                      : 'BPM analiz...'}
                  </span>
                  {activeTempoSyncRatio && Math.abs(activeTempoSyncRatio - 1) > 0.002 && (
                    <span className="text-emerald-300">
                      {activeTempoSyncRatio > 1 ? '+' : ''}
                      {((activeTempoSyncRatio - 1) * 100).toFixed(1)}%
                    </span>
                  )}
                </button>
              )}
              {onOpenAutoEqSheet && (
                <button
                  type="button"
                  onClick={onOpenAutoEqSheet}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold max-w-[140px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeAutoEqEnabled
                      ? 'bg-amber-400/15 border-amber-400/45 text-amber-300 hover:bg-amber-400/25'
                      : 'bg-black/40 border-white/15 text-white/80 hover:border-white/30'
                  }`}
                  title="Hızlı Kulaklık Profili (AutoEQ)"
                >
                  <Headphones className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{activeAutoEqLabel || 'AutoEQ'}</span>
                </button>
              )}
            </div>
          </div>

          {renderSecondaryRow()}
          {renderScrubber()}
          {renderTransportRow()}
          {renderAudioTelemetry()}
        </div>
      )}
    </div>
  );
};
