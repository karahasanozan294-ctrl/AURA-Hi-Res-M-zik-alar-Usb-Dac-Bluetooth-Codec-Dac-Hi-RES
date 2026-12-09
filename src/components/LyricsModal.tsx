import React, { useEffect, useRef, useState } from 'react';
import {
  Mic2,
  X,
  Disc3,
  Sparkles,
  Maximize2,
  Minimize2,
  FileText,
  Upload,
  Check,
} from 'lucide-react';
import { AudioTrack, LyricLine } from '../types/audio';
import { parseLrcLyrics } from '../utils/lyricsParser';
import { searchOnlineMetadata } from '../utils/metadataFetcher';
import { Globe, Loader2, Music } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useAudioProgress } from '../hooks/useAudioProgress';

interface LyricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTrack: AudioTrack | null;
  currentTime?: number;
  isPlaying: boolean;
  onSeek: (seconds: number) => void;
  onUpdateLyrics?: (trackId: string, lyrics: string, lrcFileName?: string) => void;
  onUpdateCover?: (trackId: string, coverUrl: string) => void;
}

export const LyricsModal: React.FC<LyricsModalProps> = ({
  isOpen,
  onClose,
  currentTrack,
  currentTime: currentTimeProp,
  isPlaying,
  onSeek,
  onUpdateLyrics,
  onUpdateCover,
}) => {
  const { t } = useLanguage();
  const [isEditing, setIsEditing] = useState(false);
  const [customLyricsText, setCustomLyricsText] = useState('');
  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const [isSearchingCover, setIsSearchingCover] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const { currentTime: liveCurrentTime } = useAudioProgress(isOpen);
  const effectiveCurrentTime =
    typeof currentTimeProp === 'number' ? currentTimeProp : liveCurrentTime;

  // Sync active lyric line with currentTime
  const syncedLines: LyricLine[] = currentTrack?.syncedLyrics || [];
  const hasSyncedLyrics = syncedLines.length > 0 && syncedLines[0].time >= 0;

  useEffect(() => {
    if (!isOpen || !hasSyncedLyrics) {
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
    }
  }, [isOpen, effectiveCurrentTime, syncedLines, hasSyncedLyrics, activeLineIndex]);

  // Smooth scroll active line into center of modal
  useEffect(() => {
    if (activeLineRef.current && scrollContainerRef.current && isOpen) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeLineIndex, isOpen]);

  if (!isOpen || !currentTrack) return null;

  const handleSaveLyrics = () => {
    if (onUpdateLyrics && currentTrack) {
      onUpdateLyrics(currentTrack.id, customLyricsText);
      setIsEditing(false);
    }
  };

  const handleFetchOnlineCover = async () => {
    if (!currentTrack || isSearchingCover) return;
    setIsSearchingCover(true);
    setSearchFeedback(null);
    try {
      const meta = await searchOnlineMetadata(currentTrack.title, currentTrack.artist);
      if (meta && meta.coverUrl) {
        if (onUpdateCover) {
          onUpdateCover(currentTrack.id, meta.coverUrl);
        }
        setSearchFeedback(`✓ ${t.singleCoverFoundMsg}`);
      } else {
        setSearchFeedback(t.coverNotFoundMsg);
      }
    } catch {
      setSearchFeedback(t.coverSearchErrMsg);
    } finally {
      setIsSearchingCover(false);
    }
  };

  const handleLrcFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text && onUpdateLyrics && currentTrack) {
          onUpdateLyrics(currentTrack.id, text, file.name);
          setCustomLyricsText(text);
          setIsEditing(false);
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/90 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-4xl w-full h-[88vh] max-h-[850px] shadow-2xl relative flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800 bg-neutral-950/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Mic2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                {t.lyricsModalTitle}
                {hasSyncedLyrics && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-mono-numbers font-semibold">
                    {t.syncedLrcBadge}
                  </span>
                )}
              </h2>
              <p className="text-xs text-neutral-400 font-mono-numbers">
                {currentTrack.title} · {currentTrack.artist}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setCustomLyricsText(currentTrack.lyrics || '');
                setIsEditing(!isEditing);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>{isEditing ? t.preview : t.addEditLyrics}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Area: Left Big Vinyl / Cover Art, Right Synchronized Lyrics */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Column: Big Album Cover Art + Track Specs */}
          <div className="hidden md:flex md:col-span-5 flex-col items-center justify-center p-8 bg-neutral-950/60 border-r border-neutral-800/80 gap-6">
            <div className="relative group w-64 h-64 rounded-2xl overflow-hidden shadow-2xl border border-neutral-800 bg-neutral-900">
              {currentTrack.coverUrl ? (
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  className={`w-full h-full object-cover transition-transform duration-700 ${
                    isPlaying ? 'scale-105' : 'scale-100'
                  }`}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center font-bold text-4xl"
                  style={{ backgroundColor: currentTrack.coverColor || '#f59e0b', color: '#171717' }}
                >
                  {currentTrack.format}
                </div>
              )}

              {/* Vinyl center overlay badge */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-4">
                <span className="text-sm font-bold text-white truncate drop-shadow">
                  {currentTrack.title}
                </span>
                <span className="text-xs text-neutral-300 truncate drop-shadow">
                  {currentTrack.artist}
                </span>
              </div>
            </div>

            {/* Audio Specs Badges */}
            <div className="flex flex-wrap items-center justify-center gap-2 font-mono-numbers text-[11px]">
              <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-amber-400 font-bold">
                {currentTrack.format} Lossless
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-cyan-400 font-bold">
                {currentTrack.bitDepth}-Bit / {Math.round(currentTrack.sampleRate / 1000)} kHz
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-400">
                {currentTrack.bitrateKbps} kbps
              </span>
            </div>

            {/* Separate LRC File Info Badge */}
            {currentTrack.hasSeparateLrc && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-medium">
                <FileText className="w-3.5 h-3.5" />
                <span className="truncate max-w-[220px]">
                  LRC: {currentTrack.lrcFileName || t.separateFileLabel}
                </span>
              </div>
            )}

            {/* Online 24-Bit Album Art Fetcher Button */}
            <div className="flex flex-col items-center gap-2 w-full max-w-[240px]">
              <button
                onClick={handleFetchOnlineCover}
                disabled={isSearchingCover}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700/80 text-xs font-semibold text-neutral-200 transition-colors shadow-sm disabled:opacity-50"
              >
                {isSearchingCover ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                    <span>{t.searchingCover}</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t.fetchOnlineCover}</span>
                  </>
                )}
              </button>
              {searchFeedback && (
                <span className="text-[11px] text-amber-300 font-medium text-center">
                  {searchFeedback}
                </span>
              )}
            </div>
          </div>

          {/* Right Column: Scrolling Lyrics Stream or Editor */}
          <div
            ref={scrollContainerRef}
            className="col-span-12 md:col-span-7 flex flex-col p-6 sm:p-8 overflow-y-auto relative"
          >
            {isEditing ? (
              /* Lyrics Editor & .lrc File Loader */
              <div className="flex flex-col gap-4 h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    {t.pasteLyricsTitle}
                  </span>
                  <label className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg text-xs font-semibold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t.uploadLrcBtn}</span>
                    <input
                      type="file"
                      accept=".lrc,.txt"
                      onChange={handleLrcFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  value={customLyricsText}
                  onChange={(e) => setCustomLyricsText(e.target.value)}
                  placeholder={t.lyricsTextareaPlaceholder}
                  className="flex-1 w-full bg-neutral-950 border border-neutral-800 rounded-2xl p-4 text-xs font-mono text-neutral-200 placeholder:text-neutral-600 focus:outline-none focus:border-amber-500/60 resize-none min-h-[300px]"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-400 hover:text-neutral-200 bg-neutral-800"
                  >
                    {t.cancel}
                  </button>
                  <button
                    onClick={handleSaveLyrics}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-neutral-950 bg-amber-400 hover:bg-amber-300 transition-colors shadow-md shadow-amber-500/20"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t.saveLyrics}</span>
                  </button>
                </div>
              </div>
            ) : hasSyncedLyrics ? (
              /* Real-time Synchronized Lyrics Feed */
              <div className="flex flex-col gap-6 py-12">
                {syncedLines.map((line, idx) => {
                  const isActive = idx === activeLineIndex;
                  const isPast = idx < activeLineIndex;

                  return (
                    <div
                      key={idx}
                      ref={isActive ? activeLineRef : null}
                      onClick={() => line.time >= 0 && onSeek(line.time)}
                      className={`cursor-pointer transition-all duration-300 text-left select-none group ${
                        isActive
                          ? 'text-amber-400 font-extrabold text-2xl sm:text-3xl scale-105 origin-left'
                          : isPast
                          ? 'text-neutral-500 text-base sm:text-lg hover:text-neutral-300'
                          : 'text-neutral-400 text-base sm:text-lg hover:text-neutral-200'
                      }`}
                    >
                      <span className="inline-block relative">
                        {line.text}
                        {isActive && (
                          <span className="inline-block ml-3 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : currentTrack.lyrics ? (
              /* Plain Text Lyrics */
              <div className="flex flex-col gap-3 py-6 whitespace-pre-wrap text-sm leading-relaxed text-neutral-200">
                {currentTrack.lyrics}
              </div>
            ) : (
              /* No Lyrics Empty State */
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-16">
                <div className="w-16 h-16 rounded-full bg-neutral-800/80 border border-neutral-700/80 flex items-center justify-center text-neutral-400">
                  <Mic2 className="w-8 h-8 text-neutral-500" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-200">
                    {t.noLyricsTitle}
                  </h3>
                  <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                    {t.noLyricsShort}
                  </p>
                </div>
                <button
                  onClick={() => setIsEditing(true)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-neutral-950 transition-colors shadow-sm shadow-amber-500/20"
                >
                  {t.addLyricsBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
