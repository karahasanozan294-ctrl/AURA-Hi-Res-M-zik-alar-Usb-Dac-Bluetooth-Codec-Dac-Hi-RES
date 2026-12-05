import React, { useEffect, useRef, useState } from 'react';
import { Activity, BarChart2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';

interface SpectrumVisualizerProps {
  cutoffHz: number;
  subwooferEnabled: boolean;
  isPowerSaving?: boolean;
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
    if (isPowerSaving) {
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fftSize = 1024;
    const freqData = new Uint8Array(fftSize / 2);
    const timeData = new Uint8Array(fftSize);

    // Peak hold memory
    const peakHold = new Float32Array(fftSize / 2);

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      if (width <= 0 || height <= 0) {
        animRef.current = requestAnimationFrame(render);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Background grid
      ctx.strokeStyle = '#262626';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = height / 4; y < height; y += height / 4) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      const activeAccent =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--accent-color')
          .trim() || '#f59e0b';

      if (mode === 'spectrum') {
        audioEngine.getFrequencyData(freqData);

        const barCount = 64;
        const barWidth = (width / barCount) - 1.5;

        // Subwoofer cutoff x position
        // Log mapping for frequency
        // 20Hz to 20,000Hz
        const minLog = Math.log10(20);
        const maxLog = Math.log10(20000);
        const cutoffLog = Math.log10(Math.max(20, Math.min(20000, cutoffHz)));
        const cutoffX = ((cutoffLog - minLog) / (maxLog - minLog)) * width;

        // Subwoofer zone background shading
        if (subwooferEnabled) {
          ctx.fillStyle = `${activeAccent}16`;
          ctx.fillRect(0, 0, cutoffX, height);

          // Cutoff vertical divider
          ctx.strokeStyle = activeAccent;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cutoffX, 0);
          ctx.lineTo(cutoffX, height);
          ctx.stroke();
          ctx.setLineDash([]);

          // Cutoff label
          ctx.fillStyle = activeAccent;
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText(`SUB ${cutoffHz}Hz`, Math.max(8, cutoffX - 35), 14);
        }

        // Draw frequency bars
        for (let i = 0; i < barCount; i++) {
          const index = Math.floor(Math.pow(i / barCount, 2.2) * (freqData.length - 1));
          const val = freqData[index] || 0;
          const barHeight = (val / 255) * (height - 20);
          const x = i * (barWidth + 1.5);
          const y = height - barHeight;

          // Peak hold decay
          if (val >= peakHold[i]) {
            peakHold[i] = val;
          } else {
            peakHold[i] = Math.max(0, peakHold[i] - 1.8);
          }

          // In subwoofer zone?
          const isSub = x < cutoffX && subwooferEnabled;

          // Gradient color
          const gradient = ctx.createLinearGradient(0, height, 0, y);
          if (isSub) {
            gradient.addColorStop(0, `${activeAccent}55`);
            gradient.addColorStop(0.55, `${activeAccent}cc`);
            gradient.addColorStop(1, activeAccent);
          } else {
            gradient.addColorStop(0, '#0e7490');
            gradient.addColorStop(0.5, '#06b6d4');
            gradient.addColorStop(1, '#38bdf8');
          }

          ctx.fillStyle = gradient;
          ctx.fillRect(x, y, barWidth, barHeight);

          // Peak cap line
          const peakY = height - (peakHold[i] / 255) * (height - 20);
          ctx.fillStyle = isSub ? activeAccent : '#e0f2fe';
          ctx.fillRect(x, Math.max(2, peakY - 1.5), barWidth, 2);
        }
      } else {
        // Oscilloscope Mode
        audioEngine.getTimeDomainData(timeData);

        ctx.lineWidth = 2;
        ctx.strokeStyle = activeAccent;
        ctx.beginPath();

        const sliceWidth = width / timeData.length;
        let x = 0;

        for (let i = 0; i < timeData.length; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * height) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }

        ctx.lineTo(width, height / 2);
        ctx.stroke();
      }

      animRef.current = requestAnimationFrame(render);
    };

    animRef.current = requestAnimationFrame(render);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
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
