import React, { useEffect, useState } from 'react';
import { Activity, Flame, Gauge, Sparkles, Volume2, Zap } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { DynamicBassAnalysis, DynamicBassMode, SubwooferConfig } from '../types/audio';

interface DynamicBassAnalyzerProps {
  subConfig: SubwooferConfig;
  onChange: (updates: Partial<SubwooferConfig>) => void;
}

export const DynamicBassAnalyzer: React.FC<DynamicBassAnalyzerProps> = ({
  subConfig,
  onChange,
}) => {
  const [analysis, setAnalysis] = useState<DynamicBassAnalysis>({
    subBassEnergy: 0,
    midBassEnergy: 0,
    upperBassEnergy: 0,
    bassCrestFactorDb: 0,
    dynamicCompressionDb: 0,
    harmonicSaturation: 0,
  });

  // 60fps real-time polling of dynamic bass spectrum & DSP compression
  useEffect(() => {
    let animId: number;
    const update = () => {
      const data = audioEngine.getDynamicBassAnalysis();
      setAnalysis(data);
      animId = requestAnimationFrame(update);
    };
    animId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animId);
  }, []);

  const modes: Array<{
    id: DynamicBassMode;
    label: string;
    gain: string;
    desc: string;
    punch: number;
    cutoff: number;
    color: string;
  }> = [
    {
      id: 'subtle',
      label: 'Hafif (Subtle)',
      gain: '+3 dB',
      desc: 'Şeffaf ve doğal bas tonları. Akustik ve caz kayıtları için ideal.',
      punch: 40,
      cutoff: 60,
      color: 'text-neutral-300',
    },
    {
      id: 'punch',
      label: 'Vurucu (Punch)',
      gain: '+6 dB',
      desc: 'Hızlı geçişler ve göğse vuran kick bas. Rock ve pop için mükemmel vuruş.',
      punch: 65,
      cutoff: 80,
      color: 'text-amber-400',
    },
    {
      id: 'club',
      label: 'Kulüp (Club)',
      gain: '+11 dB',
      desc: 'Geniş, sıcak ve dolgun bas alanı. EDM ve elektronik müzik için tasarlanmış.',
      punch: 80,
      cutoff: 95,
      color: 'text-cyan-400',
    },
    {
      id: 'seismic',
      label: 'Sismik (Seismic)',
      gain: '+16 dB',
      desc: 'Odanızı ve kulaklığınızı titreten derin sarsıntı. Aşırı alt frekans etkisi.',
      punch: 95,
      cutoff: 110,
      color: 'text-purple-400',
    },
  ];

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-6 shadow-xl flex flex-col gap-4 sm:gap-6 w-full max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider flex items-center gap-2">
              Dinamik Bas Analizi & Seviye Yönetimi
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono-numbers">
                20 - 250 Hz Spektrum
              </span>
            </h2>
            <p className="text-xs text-neutral-400">
              Gerçek Zamanlı Alt-Bas Enerjisi, Dinamik Crest Factor ve Harmonik Doygunluk
            </p>
          </div>
        </div>

        {/* Dynamic Bass Master Toggle */}
        <button
          onClick={() => onChange({ dynamicBassEnabled: !subConfig.dynamicBassEnabled })}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
            subConfig.dynamicBassEnabled
              ? 'bg-purple-500 text-neutral-950 border-purple-400 shadow-md shadow-purple-500/20'
              : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-neutral-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{subConfig.dynamicBassEnabled ? 'Dinamik Bas: Açık' : 'Dinamik Bas: Kapalı'}</span>
        </button>
      </div>

      {/* Real-time Dynamic Energy Bars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Sub-Bass (20 - 60 Hz) */}
        <div className="bg-neutral-950/80 p-4 rounded-xl border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
              Derin Sub-Bas (20-60 Hz)
            </span>
            <span className="font-mono-numbers font-bold text-purple-400">
              %{analysis.subBassEnergy}
            </span>
          </div>

          {/* Energy Progress Meter */}
          <div className="w-full h-3 bg-neutral-900 rounded-full overflow-hidden p-0.5 border border-neutral-800">
            <div
              className="h-full bg-gradient-to-r from-purple-600 to-purple-400 rounded-full transition-all duration-75"
              style={{ width: `${Math.min(100, Math.max(0, analysis.subBassEnergy))}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-neutral-500 font-mono-numbers">
            <span>Sarsıntı & Titreşim</span>
            <span>Sub-Woofer Xmax</span>
          </div>
        </div>

        {/* Mid-Bass Punch (60 - 120 Hz) */}
        <div className="bg-neutral-950/80 p-4 rounded-xl border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Vurucu Bas (60-120 Hz)
            </span>
            <span className="font-mono-numbers font-bold text-amber-400">
              %{analysis.midBassEnergy}
            </span>
          </div>

          {/* Energy Progress Meter */}
          <div className="w-full h-3 bg-neutral-900 rounded-full overflow-hidden p-0.5 border border-neutral-800">
            <div
              className="h-full bg-gradient-to-r from-amber-600 to-amber-400 rounded-full transition-all duration-75"
              style={{ width: `${Math.min(100, Math.max(0, analysis.midBassEnergy))}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-neutral-500 font-mono-numbers">
            <span>Göğse Vuran Kick</span>
            <span>Geçiş Hızı (Attack)</span>
          </div>
        </div>

        {/* Upper-Bass (120 - 250 Hz) */}
        <div className="bg-neutral-950/80 p-4 rounded-xl border border-neutral-800/80 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
              Üst Bas Gövdesi (120-250 Hz)
            </span>
            <span className="font-mono-numbers font-bold text-cyan-400">
              %{analysis.upperBassEnergy}
            </span>
          </div>

          {/* Energy Progress Meter */}
          <div className="w-full h-3 bg-neutral-900 rounded-full overflow-hidden p-0.5 border border-neutral-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 rounded-full transition-all duration-75"
              style={{ width: `${Math.min(100, Math.max(0, analysis.upperBassEnergy))}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-neutral-500 font-mono-numbers">
            <span>Akustik Dolgunluk</span>
            <span>Bas Gitar & Vokal Altı</span>
          </div>
        </div>
      </div>

      {/* Dynamic Bass Level (Dinamik Bas Seviyesi Slider: 0 to +18 dB) */}
      <div className="bg-neutral-950/70 p-5 rounded-xl border border-neutral-800/80 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-purple-400" />
            <span className="text-xs font-bold text-neutral-200 uppercase tracking-wide">
              Dinamik Bas Seviyesi (Dynamic Bass Level Boost)
            </span>
          </div>
          <span className="text-sm font-bold font-mono-numbers text-purple-400">
            +{subConfig.dynamicBassLevel} <span className="text-xs text-neutral-400 font-normal">dB</span>
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={18}
          step={0.5}
          value={subConfig.dynamicBassLevel}
          onChange={(e) => onChange({ dynamicBassLevel: Number(e.target.value) })}
          className="w-full accent-purple-500"
        />

        <div className="flex justify-between text-[10px] font-mono-numbers text-neutral-500">
          <span>0 dB (Referans)</span>
          <span>+6 dB (Vurucu)</span>
          <span>+12 dB (Yoğun Kulüp)</span>
          <span>+18 dB (Ekstrem Titreşim)</span>
        </div>
      </div>

      {/* Dynamic Bass Presets */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          Dinamik Bas Karakter Modları
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {modes.map((m) => {
            const isSelected = subConfig.dynamicBassMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  onChange({
                    dynamicBassMode: m.id,
                    dynamicBassLevel: Number(m.gain.replace('+', '').replace(' dB', '')),
                    dynamicBassPunch: m.punch,
                    cutoffHz: m.cutoff,
                  });
                }}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-neutral-950 border-purple-500/70 shadow-lg shadow-purple-500/10 ring-1 ring-purple-500/30'
                    : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${m.color}`}>{m.label}</span>
                  <span className="text-xs font-mono-numbers font-bold text-purple-400">{m.gain}</span>
                </div>

                <p className="text-[11px] text-neutral-400 leading-snug">{m.desc}</p>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-800/60 text-[10px] font-mono-numbers text-neutral-500">
                  <span>Güç: %{m.punch}</span>
                  <span>Kesim: {m.cutoff} Hz</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* DSP Telemetry: Crest Factor & Dynamic Compression */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono-numbers">
        {/* Crest Factor */}
        <div className="bg-neutral-950/60 p-3 rounded-lg border border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <span className="text-neutral-400">Crest Factor:</span>
          </div>
          <span className="font-bold text-neutral-100">
            {analysis.bassCrestFactorDb} dB
          </span>
        </div>

        {/* Dynamic Compression Reduction */}
        <div className="bg-neutral-950/60 p-3 rounded-lg border border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-neutral-400">Kompresyon Düşüşü:</span>
          </div>
          <span className="font-bold text-amber-400">
            -{analysis.dynamicCompressionDb} dB
          </span>
        </div>

        {/* Harmonic Saturation */}
        <div className="bg-neutral-950/60 p-3 rounded-lg border border-neutral-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-purple-400" />
            <span className="text-neutral-400">Harmonik Doygunluk:</span>
          </div>
          <span className="font-bold text-purple-400">
            %{analysis.harmonicSaturation}
          </span>
        </div>
      </div>
    </div>
  );
};
