import React from 'react';
import { Power, Sliders, Sparkles, Waves } from 'lucide-react';
import { SubwooferConfig } from '../types/audio';

interface SubwooferControlsProps {
  subConfig: SubwooferConfig;
  onChange: (updates: Partial<SubwooferConfig>) => void;
}

export const SubwooferControls: React.FC<SubwooferControlsProps> = ({
  subConfig,
  onChange,
}) => {
  const cutoffPresets = [40, 60, 80, 100, 120, 140];

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-6 shadow-xl flex flex-col gap-4 sm:gap-6 w-full max-w-full overflow-hidden">
      {/* Panel Header */}
      <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Waves className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider">
              Subwoofer & Dinamik Bas Motoru
            </h2>
            <p className="text-xs text-neutral-400">
              Linkwitz-Riley 24dB/Oktav Crossover ve Harmonik Bas Şekillendirici
            </p>
          </div>
        </div>

        {/* Master Subwoofer Power Toggle */}
        <button
          onClick={() => onChange({ enabled: !subConfig.enabled })}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            subConfig.enabled
              ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md shadow-amber-500/20'
              : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-neutral-200'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>{subConfig.enabled ? 'Subwoofer Aktif' : 'Subwoofer Kapalı'}</span>
        </button>
      </div>

      {/* Main Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Subwoofer Crossover Cutoff Frequency */}
        <div className="bg-neutral-950/70 p-4 rounded-xl border border-neutral-800/80 flex flex-col gap-3">
          <div className="flex items-center justify-between font-mono-numbers">
            <span className="text-xs font-semibold text-neutral-300">
              Kesim Frekansı (Crossover Cutoff)
            </span>
            <span className="text-sm font-bold text-amber-400">
              {subConfig.cutoffHz} <span className="text-xs text-neutral-400 font-normal">Hz</span>
            </span>
          </div>

          <input
            type="range"
            min={20}
            max={160}
            step={1}
            value={subConfig.cutoffHz}
            onChange={(e) => onChange({ cutoffHz: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />

          {/* Quick preset buttons */}
          <div className="flex items-center justify-between gap-1 pt-1">
            {cutoffPresets.map((hz) => (
              <button
                key={hz}
                onClick={() => onChange({ cutoffHz: hz })}
                className={`px-2 py-1 text-[10px] font-mono-numbers rounded transition-colors ${
                  subConfig.cutoffHz === hz
                    ? 'bg-amber-500 text-neutral-950 font-bold'
                    : 'bg-neutral-900 text-neutral-400 hover:text-neutral-200 border border-neutral-800'
                }`}
              >
                {hz}Hz
              </button>
            ))}
          </div>
          <span className="text-[11px] text-neutral-500">
            {subConfig.cutoffHz} Hz altındaki tüm düşük frekanslar subwoofer sürücüsüne yönlendirilir.
          </span>
        </div>

        {/* 2. Subwoofer Dedicated Gain Boost */}
        <div className="bg-neutral-950/70 p-4 rounded-xl border border-neutral-800/80 flex flex-col gap-3">
          <div className="flex items-center justify-between font-mono-numbers">
            <span className="text-xs font-semibold text-neutral-300">
              Subwoofer Güç Kazancı (Sub Gain)
            </span>
            <span className="text-sm font-bold text-amber-400">
              +{subConfig.gainDb} <span className="text-xs text-neutral-400 font-normal">dB</span>
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={24}
            step={0.5}
            value={subConfig.gainDb}
            onChange={(e) => onChange({ gainDb: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />

          <div className="flex justify-between text-[10px] font-mono-numbers text-neutral-500">
            <span>0 dB (Doğal)</span>
            <span>+8 dB (Tavsiye)</span>
            <span>+16 dB (Güçlü)</span>
            <span>+24 dB (Maksimum)</span>
          </div>
          <span className="text-[11px] text-neutral-500">
            Subwoofer kanalına bağımsız lineer bas boost uygular (+24 dB'ye kadar).
          </span>
        </div>
      </div>

      {/* Dynamic Bass & Resonance Section */}
      <div className="bg-neutral-950/70 p-5 rounded-xl border border-neutral-800/80 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-800/80">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-neutral-200 uppercase tracking-wide">
              Dinamik Bas İşlemcisi & Akustik Rezonans
            </span>
          </div>

          <button
            onClick={() =>
              onChange({ dynamicBassEnabled: !subConfig.dynamicBassEnabled })
            }
            className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
              subConfig.dynamicBassEnabled
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                : 'bg-neutral-900 border-neutral-800 text-neutral-500 hover:text-neutral-300'
            }`}
          >
            {subConfig.dynamicBassEnabled ? 'Dinamik Bas: Aktif' : 'Dinamik Bas: Kapalı'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Punch / Saturation */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between font-mono-numbers text-xs">
              <span className="text-neutral-400">Dinamik Bas Gücü (Punch)</span>
              <span className="font-bold text-amber-400">%{subConfig.dynamicBassPunch}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              disabled={!subConfig.dynamicBassEnabled}
              value={subConfig.dynamicBassPunch}
              onChange={(e) => onChange({ dynamicBassPunch: Number(e.target.value) })}
              className={`w-full accent-amber-500 ${!subConfig.dynamicBassEnabled ? 'opacity-40' : ''}`}
            />
            <span className="text-[10px] text-neutral-500">
              Harmonik dalga şekillendirici ile zengin alt frekans vuruşu sağlar.
            </span>
          </div>

          {/* Dynamic Bass Level Boost */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between font-mono-numbers text-xs">
              <span className="text-neutral-400">Dinamik Bas Seviyesi</span>
              <span className="font-bold text-purple-400">+{subConfig.dynamicBassLevel} dB</span>
            </div>
            <input
              type="range"
              min={0}
              max={18}
              step={0.5}
              disabled={!subConfig.dynamicBassEnabled}
              value={subConfig.dynamicBassLevel}
              onChange={(e) => onChange({ dynamicBassLevel: Number(e.target.value) })}
              className={`w-full accent-purple-500 ${!subConfig.dynamicBassEnabled ? 'opacity-40' : ''}`}
            />
            <span className="text-[10px] text-neutral-500">
              Dinamik sub-bas kazancı (+18 dB'ye kadar esnek tavan seviyesi).
            </span>
          </div>

          {/* Resonance Q */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between font-mono-numbers text-xs">
              <span className="text-neutral-400">Rezonans (Q-Faktörü)</span>
              <span className="font-bold text-neutral-200">{subConfig.resonanceQ.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.05}
              value={subConfig.resonanceQ}
              onChange={(e) => onChange({ resonanceQ: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
            <span className="text-[10px] text-neutral-500">
              0.71 (Butterworth Düz) - 2.5 (Sıkı Rezonant Vuruş)
            </span>
          </div>

          {/* Phase Invert Toggle */}
          <div className="flex flex-col justify-between p-3 rounded-lg bg-neutral-900/60 border border-neutral-800/80">
            <div>
              <div className="text-xs font-semibold text-neutral-300">Akustik Faz (Phase)</div>
              <div className="text-[10px] text-neutral-500 mt-0.5">
                Oda akustik iptallerini önlemek için fazı 180° ters çevirin.
              </div>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <button
                onClick={() => onChange({ phaseInvert: false })}
                className={`flex-1 py-1 text-xs font-mono-numbers rounded transition-colors ${
                  !subConfig.phaseInvert
                    ? 'bg-amber-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                0° Normal
              </button>
              <button
                onClick={() => onChange({ phaseInvert: true })}
                className={`flex-1 py-1 text-xs font-mono-numbers rounded transition-colors ${
                  subConfig.phaseInvert
                    ? 'bg-amber-500 text-neutral-950 font-bold'
                    : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                180° Ters
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
