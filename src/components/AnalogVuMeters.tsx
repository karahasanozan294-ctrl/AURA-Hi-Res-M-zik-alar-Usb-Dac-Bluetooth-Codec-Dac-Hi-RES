import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/audioEngine';

interface AnalogVuMetersProps {
  isPowerSaving?: boolean;
}

export const AnalogVuMeters: React.FC<AnalogVuMetersProps> = ({ isPowerSaving = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leftNeedleRef = useRef<SVGLineElement | null>(null);
  const rightNeedleRef = useRef<SVGLineElement | null>(null);
  const leftBarRef = useRef<HTMLDivElement | null>(null);
  const rightBarRef = useRef<HTMLDivElement | null>(null);
  const leftPeakRef = useRef<HTMLDivElement | null>(null);
  const rightPeakRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    let currentLeft = 0;
    let currentRight = 0;
    let lastDegL = -45;
    let lastDegR = -45;
    let lastBarL = 0;
    let lastBarR = 0;
    let lastPeakL = false;
    let lastPeakR = false;

    const applyDomValues = (
      degL: number,
      degR: number,
      barL: number,
      barR: number,
      pkL: boolean,
      pkR: boolean,
      force = false
    ) => {
      if ((force || degL !== lastDegL) && leftNeedleRef.current) {
        lastDegL = degL;
        leftNeedleRef.current.style.transform = `rotate(${degL}deg)`;
      }
      if ((force || degR !== lastDegR) && rightNeedleRef.current) {
        lastDegR = degR;
        rightNeedleRef.current.style.transform = `rotate(${degR}deg)`;
      }
      if ((force || barL !== lastBarL) && leftBarRef.current) {
        lastBarL = barL;
        leftBarRef.current.style.transform = `scaleY(${barL / 100})`;
      }
      if ((force || barR !== lastBarR) && rightBarRef.current) {
        lastBarR = barR;
        rightBarRef.current.style.transform = `scaleY(${barR / 100})`;
      }
      if ((force || pkL !== lastPeakL) && leftPeakRef.current) {
        lastPeakL = pkL;
        leftPeakRef.current.className = `w-2 h-2 border ${
          pkL ? 'bg-rose-500 border-rose-400 shadow-sm' : 'bg-neutral-900 border-neutral-700'
        }`;
      }
      if ((force || pkR !== lastPeakR) && rightPeakRef.current) {
        lastPeakR = pkR;
        rightPeakRef.current.className = `w-2 h-2 border ${
          pkR ? 'bg-rose-500 border-rose-400 shadow-sm' : 'bg-neutral-900 border-neutral-700'
        }`;
      }
    };

    const stopLoop = () => {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };

    const resetMeters = () => {
      currentLeft = 0;
      currentRight = 0;
      applyDomValues(-45, -45, 0, 0, false, false, true);
    };

    if (isPowerSaving) {
      stopLoop();
      resetMeters();
      return;
    }

    const isContainerVisible = (): boolean => {
      const el = containerRef.current;
      return !!el && !document.hidden && el.offsetParent !== null;
    };

    const renderMeters = () => {
      animRef.current = null;
      if (!isContainerVisible()) return;

      const playing = audioEngine.isPlaying;
      const { leftRms, rightRms, leftPeak: lp, rightPeak: rp } = playing
        ? audioEngine.getStereoLevels()
        : { leftRms: 0, rightRms: 0, leftPeak: 0, rightPeak: 0 };

      // Ballistic smoothing (VU standard integration)
      currentLeft += (leftRms - currentLeft) * 0.22;
      currentRight += (rightRms - currentRight) * 0.22;

      if (currentLeft < 0.001 && leftRms === 0) currentLeft = 0;
      if (currentRight < 0.001 && rightRms === 0) currentRight = 0;

      // Needle sweep from -45 deg to +45 deg
      const degL = Math.round((-45 + Math.min(90, Math.pow(currentLeft, 0.65) * 90)) * 10) / 10;
      const degR = Math.round((-45 + Math.min(90, Math.pow(currentRight, 0.65) * 90)) * 10) / 10;
      const barL = Math.min(100, Math.round(currentLeft * 120));
      const barR = Math.min(100, Math.round(currentRight * 120));

      applyDomValues(degL, degR, barL, barR, lp >= 0.98, rp >= 0.98);

      // Pause RAF loop cleanly once meters settle to zero when paused
      if (playing || currentLeft > 0 || currentRight > 0) {
        animRef.current = requestAnimationFrame(renderMeters);
      }
    };

    const ensureRunning = () => {
      if (!isContainerVisible()) {
        stopLoop();
        return;
      }
      if ((audioEngine.isPlaying || currentLeft > 0 || currentRight > 0) && animRef.current === null) {
        animRef.current = requestAnimationFrame(renderMeters);
      }
    };

    resetMeters();
    ensureRunning();

    const unsubscribe = audioEngine.subscribe(ensureRunning);
    document.addEventListener('visibilitychange', ensureRunning);
    window.addEventListener('resize', ensureRunning);

    return () => {
      stopLoop();
      unsubscribe();
      document.removeEventListener('visibilitychange', ensureRunning);
      window.removeEventListener('resize', ensureRunning);
    };
  }, [isPowerSaving]);

  const renderMeterFace = (
    channelLabel: string,
    needleRef: React.RefObject<SVGLineElement | null>,
    barRef: React.RefObject<HTMLDivElement | null>,
    peakRef: React.RefObject<HTMLDivElement | null>
  ) => (
    <div data-album-overlay="true" className="flex-1 bg-black border border-[#f2efeb]/15 p-2.5 relative overflow-hidden flex flex-col justify-between h-28 sm:h-32">
      {/* GPU-composited VU dynamic level bar */}
      <div
        ref={barRef}
        className="absolute inset-0 bg-amber-400/20 border-t border-amber-400/40 pointer-events-none origin-bottom will-change-transform"
        style={{ transform: 'scaleY(0)' }}
      />

      {/* Top Space Mono Label & Peak Marker */}
      <div className="w-full flex items-center justify-between z-10">
        <span className="label-industrial font-bold !text-[#f2efeb]">{channelLabel}</span>
        <div className="flex items-center gap-1.5">
          <span className="label-industrial !text-[8px] text-neutral-500">PEAK</span>
          <div
            ref={peakRef}
            className="w-2 h-2 border bg-neutral-900 border-neutral-700"
          />
        </div>
      </div>

      {/* Dial SVG with direct-DOM needle sweep */}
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
            ref={needleRef}
            x1="100"
            y1="105"
            x2="100"
            y2="18"
            stroke="var(--accent-color, #f59e0b)"
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{
              transformOrigin: '100px 105px',
              transform: 'rotate(-45deg)',
              willChange: 'transform',
            }}
          />
        </svg>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="industrial-card border border-[#f2efeb]/15 p-3 sm:p-4 flex flex-col justify-between w-full max-w-full overflow-hidden">
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#f2efeb]/10">
        <span className="label-industrial !text-[#f2efeb] font-bold text-[9px] sm:text-[10px]">
          ANALOG STEREO VU METERS
        </span>
        <span className="label-industrial text-[8px] sm:text-[9px] !text-amber-400 font-mono">
          0 VU = +4 dBu
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full">
        {renderMeterFace('L-CH', leftNeedleRef, leftBarRef, leftPeakRef)}
        {renderMeterFace('R-CH', rightNeedleRef, rightBarRef, rightPeakRef)}
      </div>
    </div>
  );
};
