import React, { useEffect, useState } from 'react';
import {
  Moon,
  Zap,
  Play,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Disc3,
  BatteryCharging,
} from 'lucide-react';
import { AudioTrack } from '../types/audio';

interface PowerSavingOverlayProps {
  isOpen: boolean;
  onWake: () => void;
  onResumePlayback: () => void;
  lastTrack: AudioTrack | null;
  stoppedReason?: string;
}

export const PowerSavingOverlay: React.FC<PowerSavingOverlayProps> = ({
  isOpen,
  onWake,
  onResumePlayback,
  lastTrack,
  stoppedReason = 'Uyku Zamanlayıcısı Tamamlandı',
}) => {
  const [currentTimeStr, setCurrentTimeStr] = useState('');
  const [currentDateStr, setCurrentDateStr] = useState('');

  // Real-time OLED clock
  useEffect(() => {
    if (!isOpen) return;

    const updateClock = () => {
      const now = new Date();
      setCurrentTimeStr(
        now.toLocaleTimeString('tr-TR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setCurrentDateStr(
        now.toLocaleDateString('tr-TR', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Keydown to wake
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.code === 'Space') {
        onResumePlayback();
      } else {
        onWake();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onWake, onResumePlayback]);

  if (!isOpen) return null;

  return (
    <div
      data-oled-dark="true"
      onClick={onWake}
      className="fixed inset-0 z-[9999] bg-black text-neutral-300 flex flex-col justify-between items-center p-6 sm:p-10 select-none cursor-pointer animate-in fade-in duration-700"
      title="Uyanmak için herhangi bir yere dokunun"
    >
      {/* Top Status Ribbon */}
      <div className="w-full flex items-center justify-between max-w-xl text-xs font-mono text-neutral-500 pt-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-emerald-400 font-semibold uppercase tracking-wider">
            OLED GÜÇ TASARRUFU AKTİF
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-neutral-400">
          <Moon className="w-3.5 h-3.5 text-amber-400" />
          <span>Uyku Modu</span>
        </div>
      </div>

      {/* Center Stage: Ambient High-Contrast OLED Clock & Sleep Banner */}
      <div className="flex flex-col items-center justify-center text-center gap-6 my-auto max-w-md w-full">
        {/* Breathing Moon Icon */}
        <div className="w-20 h-20 rounded-full bg-neutral-950 border border-neutral-800 flex items-center justify-center shadow-2xl relative">
          <div className="absolute inset-0 rounded-full bg-amber-400/5 animate-ping opacity-25" />
          <Moon className="w-10 h-10 text-amber-400" />
        </div>

        {/* Digital OLED Clock */}
        <div className="flex flex-col items-center">
          <span className="text-6xl sm:text-7xl font-mono font-extrabold tracking-tight text-neutral-100 drop-shadow-md">
            {currentTimeStr || '00:00:00'}
          </span>
          <span className="text-xs sm:text-sm text-neutral-400 font-medium mt-1 uppercase tracking-wider">
            {currentDateStr}
          </span>
        </div>

        {/* Reason Card */}
        <div className="bg-neutral-950/80 border border-neutral-800/80 rounded-2xl px-5 py-3 flex flex-col items-center gap-1">
          <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            {stoppedReason}
          </span>
          <span className="text-[11px] text-neutral-500 max-w-xs">
            Ses oynatması durduruldu. 60 FPS görsel işlemcisi ve ekran aydınlatması uykuya alındı.
          </span>
        </div>

        {/* Last Track Info */}
        {lastTrack && (
          <div className="flex items-center gap-3 bg-neutral-950/60 border border-neutral-900 rounded-xl px-4 py-2.5 max-w-xs w-full">
            {lastTrack.coverUrl ? (
              <img
                src={lastTrack.coverUrl}
                alt={lastTrack.title}
                className="w-10 h-10 rounded-lg object-cover border border-neutral-800 opacity-60"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-neutral-900 flex items-center justify-center text-amber-400 text-xs font-bold">
                <Disc3 className="w-5 h-5 opacity-60" />
              </div>
            )}
            <div className="flex flex-col text-left overflow-hidden">
              <span className="text-xs font-semibold text-neutral-300 truncate">
                {lastTrack.title}
              </span>
              <span className="text-[10px] text-neutral-500 truncate">
                {lastTrack.artist}
              </span>
            </div>
          </div>
        )}

        {/* Wake Up Hint */}
        <div className="flex items-center gap-2 text-xs text-neutral-400 bg-neutral-900/60 px-4 py-2 rounded-full border border-neutral-800 animate-pulse">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          <span>Uyanmak için ekrana dokunun veya herhangi bir tuşa basın</span>
        </div>
      </div>

      {/* Bottom Wake Actions */}
      <div
        className="w-full max-w-sm flex items-center justify-center gap-3 pb-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onWake}
          className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs font-semibold text-neutral-300 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Oynatıcıya Dön</span>
        </button>

        <button
          onClick={onResumePlayback}
          className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold transition-colors shadow-lg shadow-amber-500/20"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Müziği Başlat</span>
        </button>
      </div>
    </div>
  );
};
