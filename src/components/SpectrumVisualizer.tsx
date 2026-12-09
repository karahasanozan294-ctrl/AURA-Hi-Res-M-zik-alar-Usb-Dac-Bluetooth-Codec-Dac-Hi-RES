import React, { useEffect, useRef, useState } from 'react';
import { Activity, BarChart2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';

interface SpectrumVisualizerProps {
  cutoffHz: number;
  subwooferEnabled: boolean;
  isPowerSaving?: boolean;
}

const FFT_SIZE = 1024;
const BAR_COUNT = 64;
const SPECTRUM_BAR_INDICES = new Uint16Array(BAR_COUNT);
for (let i = 0; i < BAR_COUNT; i++) {
  SPECTRUM_BAR_INDICES[i] = Math.floor(Math.pow(i / BAR_COUNT, 2.2) * (FFT_SIZE / 2 - 1));
}

export const SpectrumVisualizer: React.FC<SpectrumVisualizerProps> = ({
  cutoffHz,
  subwooferEnabled,
  isPowerSaving = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'spectrum' | 'oscilloscope'>('spectrum');
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stopLoop = () => {
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };

    if (isPowerSaving) {
      stopLoop();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const freqData = new Uint8Array(FFT_SIZE / 2);
    const timeData = new Uint8Array(FFT_SIZE);
    const peakHold = new Float32Array(BAR_COUNT);

    // Cache accent color and gradient objects instead of calling getComputedStyle & creating 64 gradients per frame
    let cachedAccent = '#f59e0b';
    let cachedWidth = 0;
    let cachedHeight = 0;
    let subGradient: CanvasGradient | null = null;
    let mainGradient: CanvasGradient | null = null;

    const refreshAccentColor = () => {
      cachedAccent =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--accent-color')
          .trim() || '#f59e0b';
      subGradient = null;
    };

    refreshAccentColor();
    const themeObserver = new MutationObserver(refreshAccentColor);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    const ensureGradients = (width: number, height: number) => {
      if (!subGradient || cachedHeight !== height || cachedWidth !== width) {
        cachedWidth = width;
        cachedHeight = height;

        const sg = ctx.createLinearGradient(0, height, 0, 0);
        sg.addColorStop(0, `${cachedAccent}55`);
        sg.addColorStop(0.55, `${cachedAccent}cc`);
        sg.addColorStop(1, cachedAccent);
        subGradient = sg;

        const mg = ctx.createLinearGradient(0, height, 0, 0);
        mg.addColorStop(0, '#0e7490');
        mg.addColorStop(0.5, '#06b6d4');
        mg.addColorStop(1, '#38bdf8');
        mainGradient = mg;
      }
    };

    const isVisible = (): boolean => !document.hidden && canvas.offsetParent !== null;

    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    const cutoffLog = Math.log10(Math.max(20, Math.min(20000, cutoffHz)));
    const cutoffNorm = (cutoffLog - minLog) / (maxLog - minLog);

    const drawStaticGrid = (width: number, height: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = height / 4; y < height; y += height / 4) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    };

    const render = () => {
      animRef.current = null;
      if (!isVisible()) return;

      const width = canvas.width;
      const height = canvas.height;
      if (width <= 0 || height <= 0) {
        animRef.current = requestAnimationFrame(render);
        return;
      }

      drawStaticGrid(width, height);
      ensureGradients(width, height);

      const playing = audioEngine.isPlaying;
      let hasActiveEnergy = false;

      if (mode === 'spectrum') {
        if (playing) {
          audioEngine.getFrequencyData(freqData);
        } else {
          freqData.fill(0);
        }

        const barWidth = width / BAR_COUNT - 1.5;
        const cutoffX = cutoffNorm * width;

        if (subwooferEnabled) {
          ctx.fillStyle = `${cachedAccent}16`;
          ctx.fillRect(0, 0, cutoffX, height);

          ctx.strokeStyle = cachedAccent;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cutoffX, 0);
          ctx.lineTo(cutoffX, height);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = cachedAccent;
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText(`SUB ${cutoffHz}Hz`, Math.max(8, cutoffX - 35), 14);
        }

        for (let i = 0; i < BAR_COUNT; i++) {
          const val = playing ? freqData[SPECTRUM_BAR_INDICES[i]] || 0 : 0;
          const barHeight = (val / 255) * (height - 20);
          const x = i * (barWidth + 1.5);
          const y = height - barHeight;

          if (val >= peakHold[i]) {
            peakHold[i] = val;
          } else {
            peakHold[i] = Math.max(0, peakHold[i] - 2.2);
          }

          if (peakHold[i] > 0.5) {
            hasActiveEnergy = true;
          }

          const isSub = x < cutoffX && subwooferEnabled;

          if (barHeight > 0.5) {
            ctx.fillStyle = (isSub ? subGradient : mainGradient) || cachedAccent;
            ctx.fillRect(x, y, barWidth, barHeight);
          }

          if (peakHold[i] > 0.5) {
            const peakY = height - (peakHold[i] / 255) * (height - 20);
            ctx.fillStyle = isSub ? cachedAccent : '#e0f2fe';
            ctx.fillRect(x, Math.max(2, peakY - 1.5), barWidth, 2);
          }
        }
      } else {
        if (playing) {
          audioEngine.getTimeDomainData(timeData);
        } else {
          timeData.fill(128);
        }

        ctx.lineWidth = 2;
        ctx.strokeStyle = cachedAccent;
        ctx.beginPath();

        const sliceWidth = width / timeData.length;
        let x = 0;

        for (let i = 0; i < timeData.length; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * height) / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
      }

      if (playing || hasActiveEnergy) {
        animRef.current = requestAnimationFrame(render);
      }
    };

    const ensureRunning = () => {
      if (!isVisible()) {
        stopLoop();
        return;
      }
      if (animRef.current === null) {
        animRef.current = requestAnimationFrame(render);
      }
    };

    ensureRunning();
    const unsubscribe = audioEngine.subscribe(ensureRunning);
    document.addEventListener('visibilitychange', ensureRunning);
    window.addEventListener('resize', ensureRunning);

    return () => {
      stopLoop();
      themeObserver.disconnect();
      unsubscribe();
      document.removeEventListener('visibilitychange', ensureRunning);
      window.removeEventListener('resize', ensureRunning);
    };
  }, [mode, cutoffHz, subwooferEnabled, isPowerSaving]);

  return (
    <div className="industrial-card border border-[#f2efeb]/15 p-3 sm:p-4 flex flex-col justify-between w-full max-w-full overflow-hidden">
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#f2efeb]/10">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-2 h-2 bg-amber-400 animate-pulse" />
          <span className="label-industrial !text-[#f2efeb] text-[9px] sm:text-[10px]">
            {mode === 'spectrum' ? 'SPECTRUM' : 'OSCILLOSCOPE'}
          </span>
          <span className="label-industrial text-[8px] sm:text-[9px]">· 60 FPS</span>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-black/60 p-0.5 border border-[#f2efeb]/15">
          <button
            onClick={() => setMode('spectrum')}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-mono uppercase transition-colors cursor-pointer ${
              mode === 'spectrum'
                ? 'bg-[#f2efeb] text-[#111113] font-bold'
                : 'text-[#f2efeb]/60 hover:text-[#f2efeb]'
            }`}
          >
            <BarChart2 className="w-3 h-3" />
            <span>FFT</span>
          </button>
          <button
            onClick={() => setMode('oscilloscope')}
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-mono uppercase transition-colors cursor-pointer ${
              mode === 'oscilloscope'
                ? 'bg-[#f2efeb] text-[#111113] font-bold'
                : 'text-[#f2efeb]/60 hover:text-[#f2efeb]'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>WAVE</span>
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div data-album-overlay="true" className="relative w-full h-28 sm:h-36 bg-black border border-[#f2efeb]/15 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={640}
          height={144}
          className="w-full h-full block"
        />

        {/* Frequency scale bottom labels */}
        {mode === 'spectrum' && (
          <div className="absolute bottom-1 inset-x-2 flex justify-between text-[8px] font-mono uppercase text-[#f2efeb]/40 pointer-events-none">
            <span>20Hz</span>
            <span>60Hz</span>
            <span>250Hz</span>
            <span>1kHz</span>
            <span>4kHz</span>
            <span>10kHz</span>
            <span>20kHz</span>
          </div>
        )}
      </div>
    </div>
  );
};
