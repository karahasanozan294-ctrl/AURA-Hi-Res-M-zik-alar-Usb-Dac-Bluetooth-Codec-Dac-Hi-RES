import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Repeat,
  Repeat1,
  Shuffle,
  ThumbsUp,
  ThumbsDown,
  ListMusic,
  Sliders,
  Clock,
  Mic2,
  Disc3,
  Maximize2,
  FileText,
  Activity,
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
  onOpenLyricsModal: () => void;
  isShuffle?: boolean;
  onToggleShuffle?: () => void;
  repeatMode?: 'off' | 'all' | 'one';
  onCycleRepeat?: () => void;
  onOpenSettings?: (tab?: string) => void;
  onOpenPlaylist?: () => void;
  sleepTimerActive?: boolean;
  sleepTimerRemaining?: string;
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
  onOpenLyricsModal,
  isShuffle = false,
  onToggleShuffle,
  repeatMode = 'all',
  onCycleRepeat,
  onOpenSettings,
  onOpenPlaylist,
  sleepTimerActive = false,
  sleepTimerRemaining,
}) => {
  // Toggle between Album Cover and Live Lyrics view
  const [viewMode, setViewMode] = useState<'cover' | 'lyrics'>('cover');
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [rating, setRating] = useState<'liked' | 'disliked' | null>(null);
  const [showRgbDetails, setShowRgbDetails] = useState(false);
  const [coverLoadError, setCoverLoadError] = useState(false);

  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  // 24-Bit RGB TrueColor state
  const [rgbInfo, setRgbInfo] = useState<RgbColorInfo>({
    r: 126,
    g: 34,
    b: 206,
    hex: '#7E22CE',
    rgbString: 'rgb(126, 34, 206)',
    bpc: 8,
    bpp: 24,
    totalColors: '16.777.216 (24-Bit)',
    colorGamut: 'Display-P3 (Geniş Renk Gamutu)',
    luminance: 0.45,
    ambientGlow: '0 0 50px rgba(126, 34, 206, 0.45), 0 0 100px rgba(126, 34, 206, 0.25)',
  });

  // Reset image error state & extract 24-bit TrueColor RGB when cover changes
  useEffect(() => {
    setCoverLoadError(false);
    let isCancelled = false;
    extract24BitRgbFromImage(currentTrack?.coverUrl, currentTrack?.coverColor || '#7e22ce').then((info) => {
      if (!isCancelled) {
        setRgbInfo(info);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [currentTrack?.coverUrl, currentTrack?.coverColor]);

  const syncedLines: LyricLine[] = currentTrack?.syncedLyrics || [];
  const hasSyncedLyrics = syncedLines.length > 0 && syncedLines[0].time >= 0;

  // Format time mm:ss
  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Find active synchronized lyric line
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

  // Generate deterministic dynamic waveform bars for current track
  const waveformBars = useMemo(() => {
    const barCount = 52;
    const bars: number[] = [];
    const seed = (currentTrack?.title || 'demo').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);

    for (let i = 0; i < barCount; i++) {
      // Harmonic audio envelope curve (rising intro, fluctuating body, fading outro)
      const progress = i / barCount;
      const envelope = Math.sin(progress * Math.PI);
      const pseudoNoise = Math.sin(i * 1.7 + seed) * 0.35 + Math.cos(i * 3.1 + seed * 0.5) * 0.25;
      const height = Math.min(100, Math.max(18, Math.round((envelope * 0.75 + pseudoNoise * 0.35 + 0.3) * 95)));
      bars.push(height);
    }
    return bars;
  }, [currentTrack?.id, currentTrack?.title]);

  // Handle click on waveform scrubber
  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!waveformRef.current || duration <= 0) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    onSeek(percentage * duration);
  };

  // Calculate playback percentage for scrubber
  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const currentBarIndex = Math.floor(progressRatio * waveformBars.length);

  // Audio format telemetry pill text
  const formatRateText = currentTrack?.sampleRate
    ? `${(currentTrack.sampleRate / 1000).toFixed(1)} KHZ`
    : '44.1 KHZ';
  const formatBitrateText = currentTrack?.bitrateKbps ? `${currentTrack.bitrateKbps} KBPS` : '1045 KBPS';
  const formatCodecText = currentTrack?.format || 'FLAC';

  const hasRenderableCover =
    !!currentTrack?.coverUrl &&
    !coverLoadError &&
    !currentTrack.coverUrl.startsWith('content://media/external/audio/albumart');

  return (
    <div className="relative w-full max-w-md mx-auto flex flex-col items-center justify-between p-3 sm:p-5 text-white select-none">
      {/* Dynamic Ambient 24-Bit RGB Backdrop Blur Glow */}
      <div
        className="absolute inset-0 -z-10 pointer-events-none transition-all duration-1000 blur-3xl opacity-40 scale-110"
        style={{
          background: `radial-gradient(circle at 50% 30%, ${rgbInfo.hex} 0%, transparent 70%)`,
        }}
      />

      {/* ============================================================== */}
      {/* 1. UPPER STAGE: ALBUM COVER (POWERAMP STYLE WITH 24-BIT RGB)  */}
      {/* ============================================================== */}
      <div className="w-full flex flex-col items-center justify-center relative my-1">
        {viewMode === 'cover' ? (
          /* Album Cover View */
          <div
            className="relative group w-[min(70vw,280px)] sm:w-[min(74vw,320px)] md:w-[340px] aspect-square mx-auto rounded-[24px] overflow-hidden border border-white/15 bg-black/80 shadow-2xl transition-all duration-500"
            style={{
              boxShadow: isPlaying
                ? rgbInfo.ambientGlow
                : '0 25px 60px rgba(0,0,0,0.85), 0 0 35px rgba(0,0,0,0.5)',
            }}
          >
            {/* 24-Bit RGB TrueColor Quality Badge */}
            <div
              onClick={() => setShowRgbDetails(!showRgbDetails)}
              className="absolute top-3 right-3 z-20 flex items-center gap-1.5 px-2.5 py-1 bg-black/75 backdrop-blur-md rounded-full border border-white/20 shadow-lg text-[9px] font-mono cursor-pointer hover:border-amber-400 transition-all"
              title="24-Bit TrueColor RGB Spektrum Detayı"
            >
              <span className="flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ff2a5f]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#0099ff]" />
              </span>
              <span className="font-bold text-white tracking-wider">24-BIT RGB</span>
              <span className="text-amber-400 font-mono text-[8px]">P3</span>
            </div>

            {/* Album Cover Image / Fallback Art */}
            {hasRenderableCover ? (
              <img
                src={currentTrack!.coverUrl}
                alt={currentTrack?.title || ''}
                onError={() => setCoverLoadError(true)}
                style={{
                  imageRendering: 'auto',
                }}
                className={`w-full h-full object-cover object-center transition-transform duration-700 ${
                  isPlaying ? 'scale-[1.02]' : 'scale-100'
                }`}
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center gap-2.5 px-6 text-center"
                style={{
                  background: `radial-gradient(circle at 35% 25%, ${
                    currentTrack?.coverColor || '#7e22ce'
                  }cc 0%, #141418 78%)`,
                  color: '#ffffff',
                }}
              >
                <Disc3 className={`w-16 h-16 opacity-60 text-white ${isPlaying ? 'animate-spin-slow' : ''}`} />
                <div className="flex flex-col items-center gap-0.5 max-w-full">
                  <span className="font-bold text-sm text-white/95 line-clamp-1">
                    {currentTrack?.title || 'AuraSub'}
                  </span>
                  <span className="text-[11px] font-mono tracking-wider uppercase text-amber-300/80">
                    {currentTrack?.format || 'FLAC'} · HI-RES
                  </span>
                </div>
              </div>
            )}

            {/* Poweramp-Style In-Cover Controls: Thumbs & Menu Buttons */}
            <div className="absolute inset-x-0 bottom-3 px-4 flex items-center justify-between z-20 pointer-events-auto">
              {/* Thumbs Rating Pill */}
              <div className="flex items-center gap-1 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/15">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setRating(rating === 'liked' ? null : 'liked');
                  }}
                  className={`p-1 rounded-full transition-colors ${
                    rating === 'liked' ? 'text-emerald-400' : 'text-white/70 hover:text-white'
                  }`}
                  title="Beğen"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <div className="w-[1px] h-3 bg-white/20" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setRating(rating === 'disliked' ? null : 'disliked');
                  }}
                  className={`p-1 rounded-full transition-colors ${
                    rating === 'disliked' ? 'text-red-400' : 'text-white/70 hover:text-white'
                  }`}
                  title="Beğenme"
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Cover Action Pills: Lyrics / Queue */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewMode('lyrics');
                  }}
                  className="bg-black/60 backdrop-blur-md p-1.5 rounded-full border border-white/15 text-white/80 hover:text-amber-400 hover:border-amber-400/50 transition-colors"
                  title="Şarkı Sözlerini Göster"
                >
                  <Mic2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onOpenPlaylist) onOpenPlaylist();
                  }}
                  className="bg-black/60 backdrop-blur-md p-1.5 rounded-full border border-white/15 text-white/80 hover:text-white transition-colors"
                  title="Çalma Listesini Aç"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Lyrics Mode Flip View */
          <div className="w-[min(70vw,280px)] sm:w-[min(74vw,320px)] md:w-[340px] aspect-square mx-auto rounded-[24px] overflow-hidden border border-white/15 bg-black/90 backdrop-blur-xl flex flex-col p-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
              <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                <Mic2 className="w-3.5 h-3.5" />
                ŞARKI SÖZLERİ
              </span>
              <button
                onClick={() => setViewMode('cover')}
                className="text-[11px] text-white/60 hover:text-white transition-colors flex items-center gap-1"
              >
                <Disc3 className="w-3.5 h-3.5" />
                <span>Kapağa Dön</span>
              </button>
            </div>

            <div
              ref={scrollContainerRef}
              className="flex-1 overflow-y-auto flex flex-col gap-2 p-2 scroll-smooth"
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
                          ? 'bg-amber-400/20 text-amber-300 font-bold scale-[1.02]'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <span className="text-[10px] opacity-40 font-mono mr-2">
                        {formatTime(line.time)}
                      </span>
                      <span className="text-sm">{line.text}</span>
                    </div>
                  );
                })
              ) : currentTrack?.lyrics ? (
                <div className="whitespace-pre-line text-sm text-white/80 font-mono leading-relaxed">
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

        {/* 24-Bit RGB Color Channel Dropdown */}
        {showRgbDetails && (
          <div className="w-full max-w-[340px] mt-2 p-2.5 rounded-2xl bg-black/85 backdrop-blur-md border border-white/15 flex flex-col gap-1.5 text-[10px] font-mono animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <span className="text-white/70">24-Bit TrueColor RGB</span>
              <span className="text-amber-400 font-bold">{rgbInfo.hex}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <div className="flex items-center gap-1">
                <span className="text-[#ff4d6d] font-bold">R:</span>
                <span className="text-white">{rgbInfo.r}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[#2ec4b6] font-bold">G:</span>
                <span className="text-white">{rgbInfo.g}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[#3a86ff] font-bold">B:</span>
                <span className="text-white">{rgbInfo.b}</span>
              </div>
            </div>
            <div className="text-[9px] text-white/50 border-t border-white/10 pt-1 flex justify-between">
              <span>{rgbInfo.colorGamut}</span>
              <span>16.7M Renk</span>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 2. TRACK TITLE & ARTIST (POWERAMP TYPOGRAPHY)                 */}
      {/* ============================================================== */}
      <div className="w-full flex flex-col items-start px-2 mt-3">
        <div className="flex items-center gap-2 w-full justify-between">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight truncate drop-shadow-md">
            {currentTrack?.title || 'İki Deli'}
          </h1>
          {currentTrack?.hasSeparateLrc && (
            <span
              className="shrink-0 text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-medium"
              title={`Ayrı LRC Dosyası: ${currentTrack?.lrcFileName || 'Şarkı.lrc'}`}
            >
              .LRC Eşleşti
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base font-medium text-white/75 mt-0.5 truncate w-full">
          {currentTrack?.artist || 'Hande Yener - İki Deli'}
        </p>
      </div>

      {/* ============================================================== */}
      {/* 3. SECONDARY CONTROLS PILL ROW                                */}
      {/* ============================================================== */}
      <div className="w-full flex items-center justify-between px-2 mt-4">
        {/* Left Pills: Visualizer / EQ and Sleep Timer */}
        <div className="flex items-center gap-2">
          {/* Audio FX / Settings Pill */}
          <button
            onClick={() => onOpenSettings && onOpenSettings('subwoofer')}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 transition-all flex items-center justify-center text-white/80 hover:text-white"
            title="Subwoofer & Ekolayzer Ayarları"
          >
            <Activity className="w-4 h-4 text-amber-400" />
          </button>

          {/* Sleep Timer Pill */}
          <button
            onClick={() => onOpenSettings && onOpenSettings('sleeptimer')}
            className={`h-10 transition-all flex items-center justify-center gap-1.5 px-3 rounded-full ${
              sleepTimerActive
                ? 'bg-amber-400 text-black shadow-md font-mono text-xs font-bold ring-2 ring-amber-400/50'
                : 'w-10 bg-white/10 hover:bg-white/20 text-white/80 hover:text-white'
            }`}
            title={
              sleepTimerActive
                ? `Uyku Zamanlayıcısı Aktif: ${sleepTimerRemaining || ''} - Ayarları Aç`
                : 'Uyku Zamanlayıcısı & Güç Tasarrufu Ayarla'
            }
          >
            <Clock className="w-4 h-4 shrink-0" />
            {sleepTimerActive && sleepTimerRemaining && (
              <span className="text-[11px] tracking-tight">{sleepTimerRemaining}</span>
            )}
          </button>
        </div>

        {/* Right Pills: Repeat & Shuffle */}
        <div className="flex items-center gap-2">
          {/* Repeat Mode Pill */}
          <button
            onClick={onCycleRepeat}
            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center ${
              repeatMode !== 'off'
                ? 'bg-white/20 text-amber-400 border border-amber-400/40 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={`Tekrar: ${repeatMode === 'one' ? 'Tek Parça' : repeatMode === 'all' ? 'Tümü' : 'Kapalı'}`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4 text-amber-400" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>

          {/* Shuffle Mode Pill */}
          <button
            onClick={onToggleShuffle}
            className={`w-10 h-10 rounded-full transition-all flex items-center justify-center ${
              isShuffle
                ? 'bg-white/20 text-amber-400 border border-amber-400/40 shadow-sm'
                : 'bg-white/10 hover:bg-white/20 text-white/60 hover:text-white'
            }`}
            title={`Karışık Çalma: ${isShuffle ? 'Açık' : 'Kapalı'}`}
          >
            <Shuffle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. DYNAMIC AUDIO WAVEFORM SCRUBBER (POWERAMP WAVEFORM)         */}
      {/* ============================================================== */}
      <div className="w-full flex flex-col gap-1.5 px-1 mt-4">
        {/* Interactive Waveform Container */}
        <div
          ref={waveformRef}
          onClick={handleWaveformClick}
          className="w-full h-14 sm:h-16 flex items-end justify-between gap-[2px] sm:gap-[3px] py-1 cursor-pointer group"
          title="Parça içinde atlamak için dalgaya dokunun"
        >
          {waveformBars.map((heightPercent, idx) => {
            const isPlayed = idx <= currentBarIndex;
            return (
              <div
                key={idx}
                className="flex-1 flex flex-col justify-end h-full items-center"
              >
                <div
                  className={`w-full rounded-full transition-all duration-100 ${
                    isPlayed
                      ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.7)]'
                      : 'bg-white/25 group-hover:bg-white/35'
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

        {/* Time Elapsed & Total Duration Pills */}
        <div className="w-full flex items-center justify-between text-xs font-mono px-0.5">
          <span className="px-2.5 py-0.5 rounded-full bg-black/60 border border-white/10 text-white/90 font-bold text-[11px]">
            {formatTime(currentTime)}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-black/60 border border-white/10 text-white/70 font-medium text-[11px]">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 5. MASTER PLAYBACK TRANSPORT CONTROLS (CIRCULAR POWERAMP BUTTONS) */}
      {/* ============================================================== */}
      <div className="w-full flex items-center justify-center gap-3 sm:gap-4 mt-3">
        {/* Fast Rewind (-10s) */}
        <button
          onClick={() => onSeek(Math.max(0, currentTime - 10))}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/50 hover:bg-white/15 text-white/50 hover:text-white flex items-center justify-center transition-transform active:scale-90"
          title="10 sn Geri Sar"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        {/* Previous Track */}
        <button
          onClick={onPrevious}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 hover:bg-black/95 text-white flex items-center justify-center border border-white/20 shadow-lg transition-transform active:scale-95"
          title="Önceki Parça"
        >
          <SkipBack className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        {/* Master Play / Pause Circular Button */}
        <button
          onClick={onPlayPause}
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white text-black flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all"
          title={isPlaying ? 'Durdur' : 'Oynat'}
        >
          {isPlaying ? (
            <Pause className="w-7 h-7 sm:w-8 sm:h-8 fill-current text-black" />
          ) : (
            <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current text-black ml-1" />
          )}
        </button>

        {/* Next Track */}
        <button
          onClick={onNext}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 hover:bg-black/95 text-white flex items-center justify-center border border-white/20 shadow-lg transition-transform active:scale-95"
          title="Sonraki Parça"
        >
          <SkipForward className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
        </button>

        {/* Fast Forward (+10s) */}
        <button
          onClick={() => onSeek(Math.min(duration, currentTime + 10))}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/50 hover:bg-white/15 text-white/50 hover:text-white flex items-center justify-center transition-transform active:scale-90"
          title="10 sn İleri Sar"
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      {/* ============================================================== */}
      {/* 6. HI-RES AUDIO SPECS PILL (EXACTLY AS IN SCREENSHOT)         */}
      {/* ============================================================== */}
      <div className="w-full flex items-center justify-center mt-3">
        <button
          onClick={() => onOpenSettings && onOpenSettings('output')}
          className="px-3.5 py-1 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-[10px] font-mono text-white/80 hover:text-amber-400 flex items-center gap-1.5 transition-colors cursor-pointer"
          title="Ses Çıkışı ve DAC Detayları"
        >
          <span>{formatRateText}</span>
          <span>{formatBitrateText}</span>
          <span className="font-bold text-amber-400">{formatCodecText}</span>
          <span className="text-white/40">·</span>
          <span className="text-emerald-400">24-BIT RGB</span>
        </button>
      </div>
    </div>
  );
};
