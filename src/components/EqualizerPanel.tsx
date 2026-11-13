import React from 'react';
import { RotateCcw, Shield, Sliders } from 'lucide-react';
import { EQ_PRESETS } from '../audio/audioEngine';
import { EqualizerBand } from '../types/audio';

interface EqualizerPanelProps {
  eqBands: EqualizerBand[];
  onBandChange: (index: number, gain: number) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
  preAmpDb: number;
  onPreAmpChange: (gain: number) => void;
  limiterEnabled: boolean;
  onLimiterToggle: () => void;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  eqBands,
  onBandChange,
  onApplyPreset,
  onReset,
  preAmpDb,
  onPreAmpChange,
  limiterEnabled,
  onLimiterToggle,
}) => {
  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-6 shadow-xl flex flex-col gap-4 sm:gap-6 w-full max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider">
              10-Bant Stüdyo Ekolayzeri
            </h2>
            <p className="text-xs text-neutral-400">
              ±12 dB Hassas Frekans Eğrisi & Faz Doğrusal Filtreleme
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={onLimiterToggle}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              limiterEnabled
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
                : 'bg-neutral-800 border-neutral-700 text-neutral-400'
            }`}
            title="Kırpılmayı önleyen tuğla duvar tepe sınırlayıcısı"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{limiterEnabled ? 'Limiter Aktif' : 'Limiter Kapalı'}</span>
          </button>

          <button
            onClick={onReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sıfırla</span>
          </button>
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mr-1">
          Hazır Ayarlar:
        </span>
        {EQ_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => onApplyPreset(preset.id)}
            className="px-3 py-1 text-xs font-medium rounded-lg bg-neutral-950 border border-neutral-800 hover:border-amber-500/50 hover:text-amber-400 text-neutral-300 transition-colors"
          >
            {preset.name}
          </button>
        ))}
      </div>

      {/* Sliders Grid: PreAmp + 10 Bands */}
      <div className="bg-neutral-950/70 p-5 rounded-xl border border-neutral-800/80 overflow-x-auto">
        <div className="min-w-[700px] flex items-center justify-between gap-4">
          {/* Pre-Amp Slider */}
          <div className="flex flex-col items-center gap-2 pr-6 border-r border-neutral-800">
            <span className="text-[10px] uppercase font-mono-numbers text-amber-400 font-bold">
              Ön Kazanç
            </span>
            <span className="text-xs font-bold font-mono-numbers text-neutral-200">
              {preAmpDb > 0 ? `+${preAmpDb}` : preAmpDb} dB
            </span>
            <div className="h-40 flex items-center justify-center relative">
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={preAmpDb}
                onChange={(e) => onPreAmpChange(Number(e.target.value))}
                className="vertical-slider"
                title="Ön Kazanç (Pre-Amp)"
              />
            </div>
            <span className="text-[11px] font-semibold text-neutral-400">Pre-Amp</span>
          </div>

          {/* 10 EQ Bands */}
          <div className="flex-1 flex justify-between gap-2">
            {eqBands.map((band, idx) => (
              <div key={band.frequency} className="flex flex-col items-center gap-2">
                <span className="text-[10px] font-mono-numbers text-neutral-400">
                  {band.gain > 0 ? `+${band.gain}` : band.gain}
                </span>

                <div className="h-40 flex items-center justify-center relative">
                  {/* Zero dB guide tick */}
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-neutral-700/60 pointer-events-none" />

                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={band.gain}
                    onChange={(e) => onBandChange(idx, Number(e.target.value))}
                    onDoubleClick={() => onBandChange(idx, 0)}
                    className="vertical-slider"
                    title={`${band.frequency} Hz (${band.gain} dB) - Sıfırlamak için çift tıklayın`}
                  />
                </div>

                <span className="text-xs font-semibold font-mono-numbers text-neutral-200">
                  {band.label}
                </span>
                <span className="text-[9px] text-neutral-500 uppercase">Hz</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer info note */}
        <div className="mt-4 pt-3 border-t border-neutral-800/60 flex items-center justify-between text-[11px] text-neutral-500 font-mono-numbers">
          <span>Aralık: -12 dB ... +12 dB (Çift tıklama ile bandı sıfırlayabilirsiniz)</span>
          <span>Ultra-Düşük Faz Bozulması</span>
        </div>
      </div>
    </div>
  );
};
