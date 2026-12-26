import React, { useRef, useEffect, useState } from 'react';
import { Sliders, Upload, Plus, Trash2, Check, RefreshCw, Headphones, Activity } from 'lucide-react';
import { ParametricEqBand, ParametricEqConfig, PequeFilterType } from '../types/audio';
import { HEADPHONE_PROFILES, parseAutoEqTxt } from '../audio/audioEngine';

interface ParametricEqPanelProps {
  config: ParametricEqConfig;
  onConfigChange: (config: ParametricEqConfig) => void;
  onApplyProfile: (profileId: string) => void;
  onImportTxt: (text: string) => boolean;
  onUpdateBand: (index: number, patch: Partial<ParametricEqBand>) => void;
  onAddBand: () => void;
  onRemoveBand: (index: number) => void;
}

export const ParametricEqPanel: React.FC<ParametricEqPanelProps> = ({
  config,
  onConfigChange,
  onApplyProfile,
  onImportTxt,
  onUpdateBand,
  onAddBand,
  onRemoveBand,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Draw Live Frequency Response Curve on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Background Grid
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1;

    // Horizontal dB lines (-18, -12, -6, 0, +6, +12, +18)
    const dbLevels = [-18, -12, -6, 0, 6, 12, 18];
    const minDb = -18;
    const maxDb = 18;

    dbLevels.forEach((db) => {
      const y = height - ((db - minDb) / (maxDb - minDb)) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.strokeStyle = db === 0 ? 'rgba(245, 158, 11, 0.4)' : 'rgba(39, 39, 42, 0.8)';
      ctx.setLineDash(db === 0 ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Label
      ctx.fillStyle = db === 0 ? '#f59e0b' : '#71717a';
      ctx.font = '10px monospace';
      ctx.fillText(`${db > 0 ? `+${db}` : db}dB`, 6, y - 4);
    });

    // Vertical Frequency lines (20Hz, 100Hz, 1kHz, 10kHz, 20kHz)
    const freqMarkers = [20, 100, 1000, 10000, 20000];
    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);

    freqMarkers.forEach((f) => {
      const logF = Math.log10(f);
      const x = ((logF - minLog) / (maxLog - minLog)) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.strokeStyle = 'rgba(39, 39, 42, 0.5)';
      ctx.stroke();

      ctx.fillStyle = '#71717a';
      ctx.font = '9px monospace';
      ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}Hz`, x + 4, height - 6);
    });

    if (!config.enabled) {
      // Draw flat line if PEQ disabled
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }

    // Compute frequency response curve across 300 points (logarithmic scale)
    const pointsCount = 300;
    const curvePoints: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= pointsCount; i++) {
      const logFreq = minLog + (i / pointsCount) * (maxLog - minLog);
      const f = 10 ** logFreq;
      const x = (i / pointsCount) * width;

      // Cumulative gain calculation
      let totalGainDb = config.preAmpDb;
      for (const b of config.bands) {
        if (!b.enabled) continue;
        const fc = b.frequency;
        const g = b.gain;
        const q = Math.max(0.05, b.q);

        if (b.type === 'lowshelf') {
          const ratio = f / fc;
          const h = 10 ** (g / 20);
          const resp = (1 + ratio * ratio * h * h) / (1 + ratio * ratio);
          totalGainDb += 10 * Math.log10(Math.max(1e-5, resp));
        } else if (b.type === 'highshelf') {
          const ratio = fc / f;
          const h = 10 ** (g / 20);
          const resp = (1 + ratio * ratio * h * h) / (1 + ratio * ratio);
          totalGainDb += 10 * Math.log10(Math.max(1e-5, resp));
        } else {
          // Peaking filter approx
          const delta = Math.abs(Math.log2(f / fc));
          const contribution = g / (1 + (2 * delta * q) ** 2);
          totalGainDb += contribution;
        }
      }

      const clampedDb = Math.max(minDb, Math.min(maxDb, totalGainDb));
      const y = height - ((clampedDb - minDb) / (maxDb - minDb)) * height;
      curvePoints.push({ x, y });
    }

    // Draw gradient fill under curve
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
    gradient.addColorStop(1, 'rgba(245, 158, 11, 0.0)');

    ctx.beginPath();
    ctx.moveTo(curvePoints[0].x, height);
    curvePoints.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(curvePoints[curvePoints.length - 1].x, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Draw curve line
    ctx.beginPath();
    curvePoints.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Draw active filter band markers on curve
    config.bands.forEach((b) => {
      if (!b.enabled) return;
      const logF = Math.log10(Math.max(20, Math.min(20000, b.frequency)));
      const x = ((logF - minLog) / (maxLog - minLog)) * width;

      let totalGainDb = config.preAmpDb;
      const fc = b.frequency;
      const g = b.gain;
      if (b.type === 'lowshelf') {
        const ratio = fc / fc;
        const h = 10 ** (g / 20);
        totalGainDb += 10 * Math.log10((1 + ratio * ratio * h * h) / (1 + ratio * ratio));
      } else {
        totalGainDb += g;
      }

      const y = height - ((Math.max(minDb, Math.min(maxDb, totalGainDb)) - minDb) / (maxDb - minDb)) * height;

      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    });
  }, [config]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const success = onImportTxt(text);
        if (success) {
          setImportStatus(`"${file.name}" başarıyla yüklendi!`);
          setTimeout(() => setImportStatus(null), 3500);
        } else {
          setImportStatus('Dosya AutoEQ formatında değil veya filtrelenemedi.');
          setTimeout(() => setImportStatus(null), 3500);
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 sm:p-6 shadow-xl flex flex-col gap-5 w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-100 uppercase tracking-wider">
              Parametrik Ekolayzer (PEQ) & Kulaklık Profilleri (AutoEQ)
            </h3>
            <p className="text-xs text-neutral-400">
              AutoEQ Harman target profilleri, Biquad filtreler & Harici .txt desteği
            </p>
          </div>
        </div>

        {/* Global Toggle & Import */}
        <div className="flex items-center gap-3">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".txt,.csv,.eq"
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-amber-400 border border-amber-500/30 transition-colors shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Harici AutoEQ .txt Yükle</span>
          </button>

          <button
            onClick={() => onConfigChange({ ...config, enabled: !config.enabled })}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              config.enabled
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 shadow-sm shadow-amber-500/20'
                : 'bg-neutral-800 border-neutral-700 text-neutral-400'
            }`}
          >
            {config.enabled ? 'PEQ Aktif' : 'PEQ Kapalı'}
          </button>
        </div>
      </div>

      {importStatus && (
        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs px-3.5 py-2 rounded-lg font-medium animate-fade-in flex items-center gap-2">
          <Check className="w-4 h-4 text-amber-400" />
          <span>{importStatus}</span>
        </div>
      )}

      {/* Headphone Profile Dropdown & Preamp */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-neutral-950/60 p-4 rounded-xl border border-neutral-800">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
            Kulaklık / Hedef Eğri Profili (AutoEQ)
          </label>
          <select
            value={config.selectedProfileId}
            onChange={(e) => onApplyProfile(e.target.value)}
            className="bg-neutral-900 border border-neutral-700 text-neutral-100 text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500 transition-colors"
          >
            {HEADPHONE_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {config.selectedProfileId === 'custom_imported' && (
              <option value="custom_imported">Harici Yüklenen AutoEQ (.txt)</option>
            )}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center text-xs">
            <span className="font-semibold text-neutral-300 uppercase tracking-wider">
              PEQ Ön Kazanç (Pre-Amp)
            </span>
            <span className="font-mono-numbers font-bold text-amber-400">
              {config.preAmpDb > 0 ? `+${config.preAmpDb}` : config.preAmpDb} dB
            </span>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <input
              type="range"
              min={-18}
              max={6}
              step={0.5}
              value={config.preAmpDb}
              onChange={(e) => onConfigChange({ ...config, preAmpDb: Number(e.target.value) })}
              className="w-full accent-amber-500 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
            />
            <button
              onClick={() => onConfigChange({ ...config, preAmpDb: 0 })}
              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
              title="Ön Kazancı Sıfırla"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Frequency Response Curve Canvas */}
      <div className="bg-neutral-950 p-4 rounded-xl border border-neutral-800 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-neutral-400 px-1">
          <span className="flex items-center gap-1.5 font-semibold text-neutral-300">
            <Activity className="w-3.5 h-3.5 text-amber-400" />
            Canlı Frekans Tepki Eğrisi (Frequency Response Curve)
          </span>
          <span className="font-mono-numbers text-[11px]">20 Hz - 20 kHz (Biquad Sum)</span>
        </div>
        <div className="relative w-full h-[170px] bg-neutral-900/80 rounded-lg overflow-hidden border border-neutral-800">
          <canvas ref={canvasRef} width={680} height={170} className="w-full h-full object-fill" />
        </div>
      </div>

      {/* Compact Control Rows for Each Band */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
            Parametrik Filtre Bantları ({config.bands.length})
          </span>
          <button
            onClick={onAddBand}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Bant Ekle</span>
          </button>
        </div>

        <div className="flex flex-col gap-2.5 max-h-[320px] overflow-y-auto pr-1">
          {config.bands.map((band, idx) => (
            <div
              key={band.id || idx}
              className={`grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3 rounded-xl border transition-all ${
                band.enabled
                  ? 'bg-neutral-950/80 border-neutral-800 shadow-sm'
                  : 'bg-neutral-950/30 border-neutral-900 opacity-60'
              }`}
            >
              {/* Band Number & Enable Toggle */}
              <div className="sm:col-span-2 flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={band.enabled}
                  onChange={(e) => onUpdateBand(idx, { enabled: e.target.checked })}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
                <span className="text-xs font-bold font-mono-numbers text-neutral-300">
                  Bant #{idx + 1}
                </span>
              </div>

              {/* Filter Type */}
              <div className="sm:col-span-2">
                <select
                  value={band.type}
                  onChange={(e) => onUpdateBand(idx, { type: e.target.value as PequeFilterType })}
                  className="w-full bg-neutral-900 border border-neutral-700 text-neutral-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
                >
                  <option value="lowshelf">LowShelf</option>
                  <option value="peaking">Peaking</option>
                  <option value="highshelf">HighShelf</option>
                </select>
              </div>

              {/* Frequency (Hz) */}
              <div className="sm:col-span-3 flex flex-col gap-1">
                <div className="flex justify-between text-[11px] text-neutral-400 font-mono-numbers">
                  <span>Frekans</span>
                  <span className="text-neutral-200 font-semibold">{band.frequency} Hz</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={20000}
                  step={10}
                  value={band.frequency}
                  onChange={(e) => onUpdateBand(idx, { frequency: Number(e.target.value) })}
                  className="w-full accent-amber-500 h-1 bg-neutral-800 rounded cursor-pointer"
                />
              </div>

              {/* Gain (dB) */}
              <div className="sm:col-span-3 flex flex-col gap-1">
                <div className="flex justify-between text-[11px] text-neutral-400 font-mono-numbers">
                  <span>Kazanç</span>
                  <span className="text-amber-400 font-semibold">
                    {band.gain > 0 ? `+${band.gain}` : band.gain} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={0.5}
                  value={band.gain}
                  onChange={(e) => onUpdateBand(idx, { gain: Number(e.target.value) })}
                  className="w-full accent-amber-500 h-1 bg-neutral-800 rounded cursor-pointer"
                />
              </div>

              {/* Q-Factor & Delete */}
              <div className="sm:col-span-2 flex items-center justify-between gap-2">
                <div className="flex flex-col gap-1 flex-1">
                  <div className="flex justify-between text-[11px] text-neutral-400 font-mono-numbers">
                    <span>Q</span>
                    <span className="text-neutral-200 font-semibold">{band.q.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={10.0}
                    step={0.05}
                    value={band.q}
                    onChange={(e) => onUpdateBand(idx, { q: Number(e.target.value) })}
                    className="w-full accent-amber-500 h-1 bg-neutral-800 rounded cursor-pointer"
                  />
                </div>

                <button
                  onClick={() => onRemoveBand(idx)}
                  className="p-2 rounded-lg bg-neutral-900 hover:bg-rose-500/20 text-neutral-400 hover:text-rose-400 transition-colors border border-neutral-800"
                  title="Bantı Sil"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
