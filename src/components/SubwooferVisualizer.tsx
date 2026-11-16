import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Zap } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { SubwooferConfig } from '../types/audio';

interface SubwooferVisualizerProps {
  subConfig: SubwooferConfig;
  onToggleEnabled: () => void;
}

export const SubwooferVisualizer: React.FC<SubwooferVisualizerProps> = ({
  subConfig,
  onToggleEnabled,
}) => {
  const [excursionMm, setExcursionMm] = useState(0);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    let currentVal = 0;
    const updateLoop = () => {
      const targetVal = audioEngine.getSubExcursion();
      // Smooth ballistic filter for excursion
      currentVal += (targetVal - currentVal) * 0.35;
      setExcursionMm(currentVal);
      animFrameRef.current = requestAnimationFrame(updateLoop);
    };

    animFrameRef.current = requestAnimationFrame(updateLoop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // Compute visual scale and displacement
  const scale = 1 + (excursionMm / 16) * 0.12;
  const glowOpacity = Math.min(1, excursionMm / 8);
  const shadowSpread = Math.round(excursionMm * 2.5);

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 flex flex-col items-center justify-between relative overflow-hidden shadow-xl">
      {/* Subtle ambient sub glow */}
      <div
        className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-transparent pointer-events-none transition-opacity duration-75"
        style={{ opacity: subConfig.enabled ? glowOpacity * 0.7 : 0 }}
      />

      {/* Header Info */}
      <div className="w-full flex items-center justify-between z-10 mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${subConfig.enabled ? 'bg-amber-400' : 'bg-neutral-600'}`} />
          <span className="text-xs font-semibold text-neutral-200 uppercase tracking-wider">
            Subwoofer Sürücüsü
          </span>
          <span className="text-neutral-500 text-xs">· 15" Aktif Bas</span>
        </div>

        <button
          onClick={onToggleEnabled}
          className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-all ${
            subConfig.enabled
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
              : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:text-neutral-200'
          }`}
        >
          {subConfig.enabled ? 'Açık' : 'Bypass (Kapalı)'}
        </button>
      </div>

      {/* Subwoofer Driver Cone (Tactile Realistic Visualizer) */}
      <div className="relative my-3 flex items-center justify-center">
        {/* Outer Basket Ring */}
        <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-neutral-950 p-3 shadow-2xl border border-neutral-700/80 flex items-center justify-center relative">
          
          {/* Hex Screws around rim */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <div
              key={deg}
              className="absolute w-2 h-2 rounded-full bg-neutral-600 border border-neutral-800 shadow-inner"
              style={{
                transform: `rotate(${deg}deg) translate(0, -108px)`,
              }}
            />
          ))}

          {/* High-Roll Rubber Surround */}
          <div
            className="w-full h-full rounded-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900 p-3.5 shadow-inner border border-neutral-800 flex items-center justify-center transition-transform duration-75"
            style={{
              transform: `scale(${1 + (excursionMm / 16) * 0.04})`,
            }}
          >
            {/* Cone Body */}
            <div
              className="w-full h-full rounded-full bg-gradient-to-tr from-neutral-950 via-neutral-900 to-neutral-800 p-6 flex items-center justify-center relative transition-transform duration-75 ease-out"
              style={{
                transform: `scale(${scale})`,
                boxShadow: subConfig.enabled
                  ? `0 0 ${shadowSpread}px rgba(245, 158, 11, ${0.15 + glowOpacity * 0.35})`
                  : 'none',
              }}
            >
              {/* Concentric Cone Ribs */}
              <div className="absolute inset-4 rounded-full border border-neutral-800/60 pointer-events-none" />
              <div className="absolute inset-8 rounded-full border border-neutral-800/40 pointer-events-none" />

              {/* Inverted Dust Cap with tactile metallic finish */}
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900 border border-neutral-700/60 shadow-2xl flex flex-col items-center justify-center text-center p-2">
                <span className="text-[10px] font-bold tracking-widest text-neutral-400 uppercase">
                  AURA Hi RES
                </span>
                <span className="text-[8px] font-mono-numbers text-amber-500/80 tracking-tight">
                  {subConfig.cutoffHz}Hz·LR24
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Real-time Excursion & Telemetry Readout */}
      <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-neutral-800/80 text-center font-mono-numbers z-10">
        <div className="bg-neutral-950/60 rounded-lg p-2 border border-neutral-800/60">
          <div className="text-[10px] text-neutral-500 uppercase">Salınım (Xmax)</div>
          <div className="text-sm font-bold text-amber-400">
            ±{excursionMm.toFixed(1)} <span className="text-[10px] text-neutral-400 font-normal">mm</span>
          </div>
        </div>

        <div className="bg-neutral-950/60 rounded-lg p-2 border border-neutral-800/60">
          <div className="text-[10px] text-neutral-500 uppercase">Crossover</div>
          <div className="text-sm font-bold text-neutral-200">
            {subConfig.cutoffHz} <span className="text-[10px] text-neutral-400 font-normal">Hz</span>
          </div>
        </div>

        <div className="bg-neutral-950/60 rounded-lg p-2 border border-neutral-800/60">
          <div className="text-[10px] text-neutral-500 uppercase">Sub Kazancı</div>
          <div className="text-sm font-bold text-neutral-200">
            +{subConfig.gainDb} <span className="text-[10px] text-neutral-400 font-normal">dB</span>
          </div>
        </div>
      </div>
    </div>
  );
};
