import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../audio/audioEngine';

interface AnalogVuMetersProps {
  isPowerSaving?: boolean;
}

export const AnalogVuMeters: React.FC<AnalogVuMetersProps> = ({ isPowerSaving = false }) => {
  const [leftAngle, setLeftAngle] = useState(-45);
  const [rightAngle, setRightAngle] = useState(-45);
  const [leftBar, setLeftBar] = useState(0);
  const [rightBar, setRightBar] = useState(0);
  const [leftPeak, setLeftPeak] = useState(false);
  const [rightPeak, setRightPeak] = useState(false);

  const animRef = useRef<number | null>(null);

  useEffect(() => {
    if (isPowerSaving) {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      setLeftAngle(-45);
      setRightAngle(-45);
      setLeftBar(0);
      setRightBar(0);
      setLeftPeak(false);
      setRightPeak(false);
      return;
    }

    let currentLeft = 0;
    let currentRight = 0;
    let lastDegL = -45;
    let lastDegR = -45;
    let lastBarL = 0;
    let lastBarR = 0;
    let lastPeakL = false;
    let lastPeakR = false;

    const renderMeters = () => {
      const { leftRms, rightRms, leftPeak: lp, rightPeak: rp } = audioEngine.getStereoLevels();

      // Ballistic smoothing (VU standard integration)
      currentLeft += (leftRms - currentLeft) * 0.22;
      currentRight += (rightRms - currentRight) * 0.22;

      if (currentLeft < 0.0005 && leftRms === 0) currentLeft = 0;
      if (currentRight < 0.0005 && rightRms === 0) currentRight = 0;

      // Needle sweep from -45 deg to +45 deg
      const degL = Math.round((-45 + Math.min(90, Math.pow(currentLeft, 0.65) * 90)) * 10) / 10;
      const degR = Math.round((-45 + Math.min(90, Math.pow(currentRight, 0.65) * 90)) * 10) / 10;
      const barL = Math.min(100, Math.round(currentLeft * 120));
      const barR = Math.min(100, Math.round(currentRight * 120));
      const pkL = lp >= 0.98;
      const pkR = rp >= 0.98;

      if (degL !== lastDegL) {
        lastDegL = degL;
        setLeftAngle(degL);
      }
      if (degR !== lastDegR) {
        lastDegR = degR;
        setRightAngle(degR);
      }
      if (barL !== lastBarL) {
        lastBarL = barL;
        setLeftBar(barL);
      }
      if (barR !== lastBarR) {
        lastBarR = barR;
        setRightBar(barR);
      }
      if (pkL !== lastPeakL) {
        lastPeakL = pkL;
        setLeftPeak(pkL);
      }
      if (pkR !== lastPeakR) {
        lastPeakR = pkR;
        setRightPeak(pkR);
      }

      animRef.current = requestAnimationFrame(renderMeters);
    };

    animRef.current = requestAnimationFrame(renderMeters);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPowerSaving]);

  const renderMeterFace = (channelLabel: string, angle: number, barPct: number, isPeak: boolean) => (
    <div data-album-overlay="true" className="flex-1 bg-black border border-[#f2efeb]/15 p-2.5 relative overflow-hidden flex flex-col justify-between h-28 sm:h-32">
      {/* Industrial VU dynamic level bar behind */}
      <div
        className="absolute bottom-0 inset-x-0 bg-amber-400/20 border-t border-amber-400/40 transition-all duration-75 pointer-events-none"
        style={{ height: `${barPct}%` }}
      />

      {/* Top Space Mono Label & Peak Marker */}
      <div className="w-full flex items-center justify-between z-10">
        <span className="label-industrial font-bold !text-[#f2efeb]">{channelLabel}</span>
        <div className="flex items-center gap-1.5">
          <span className="label-industrial !text-[8px] text-neutral-500">PEAK</span>
          <div
            className={`w-2 h-2 border transition-all ${
              isPeak ? 'bg-rose-500 border-rose-400 shadow-sm' : 'bg-neutral-900 border-neutral-700'
            }`}
          />
        </div>
      </div>

      {/* Dial SVG with needle sweep */}
      <div className="w-full relative h-16 sm:h-20 flex items-center justify-center z-10">
        <svg viewBox="0 0 200 110" className="w-full h-full">
          {/* Meter Scale Arc */}
          <path d="M 25 95 A 90 90 0 0 1 175 95" fill="none" stroke="#333" strokeWidth="2" />
          {/* 0dB to +3dB red warning arc */}
          <path d="M 135 40 A 90 90 0 0 1 175 95" fill="none" stroke="#ef4444" strokeWidth="3" />

          {/* Scale Labels */}
          <text x="32" y="90" fontSize="8" fill="#777" fontFamily="monospace">-20</text>
          <text x="55" y="66" fontSize="8" fill="#777" fontFamily="monospace">-10</text>
          <text x="85" y="50" fontSize="8" fill="#777" fontFamily="monospace">-5</text>
          <text x="115" y="44" fontSize="8" fill="#aaa" fontFamily="monospace">0</text>
          <text x="145" y="52" fontSize="8" fill="#ef4444" fontFamily="monospace">+2</text>
          <text x="168" y="74" fontSize="8" fill="#ef4444" fontFamily="monospace">+3</text>

          {/* VU text */}
          <text x="100" y="80" textAnchor="middle" fontSize="10" fontWeight="bold" fill="var(--accent-color, #f59e0b)" fontFamily="Syne, sans-serif">
            VU METER
          </text>

          {/* Needle pivot */}
          <circle cx="100" cy="105" r="6" fill="#111" stroke="#555" strokeWidth="1.5" />

          {/* Needle */}
          <line
            x1="100"
            y1="105"
            x2="100"
            y2="18"
            stroke="var(--accent-color, #f59e0b)"
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{
              transformOrigin: '100px 105px',
              transform: `rotate(${angle}deg)`,
              transition: 'transform 0.04s cubic-bezier(0.1, 0.9, 0.2, 1)',
            }}
          />
        </svg>
      </div>
    </div>
  );

  return (
    <div className="industrial-card border border-[#f2efeb]/15 p-3 sm:p-4 flex flex-col justify-between w-full max-w-full overflow-hidden">
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#f2efeb]/10">
        <span className="label-industrial !text-[#f2efeb] font-bold text-[9px] sm:text-[10px]">
          ANALOG STEREO VU METERS
        </span>
        <span className="label-industrial text-[8px] sm:text-[9px] !text-amber-400 font-mono">
          0 VU = +4 dBu
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
        {renderMeterFace('L-CH', leftAngle, leftBar, leftPeak)}
        {renderMeterFace('R-CH', rightAngle, rightBar, rightPeak)}
      </div>
    </div>
  );
};
