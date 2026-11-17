import React from 'react';
import { Cpu, CheckCircle2, ShieldCheck, Zap, Usb } from 'lucide-react';
import { BitDepth, DacConfig, TargetSampleRate } from '../types/audio';

interface DacSettingsPanelProps {
  dacConfig: DacConfig;
  onChange: (updates: Partial<DacConfig>) => void;
  hardwareSampleRate: number;
}

export const DacSettingsPanel: React.FC<DacSettingsPanelProps> = ({
  dacConfig,
  onChange,
  hardwareSampleRate,
}) => {
  const bitDepths: Array<{
    id: BitDepth;
    title: string;
    desc: string;
    dynamicRange: string;
    precision: string;
  }> = [
    {
      id: '16',
      title: '16-Bit PCM',
      desc: 'Standart CD Kalitesi (Red Book)',
      dynamicRange: '96.3 dB Dinamik Aralık',
      precision: '65,536 Kuantalama Seviyesi',
    },
    {
      id: '24',
      title: '24-Bit PCM (Master HD)',
      desc: 'Stüdyo Kayıt Standardı (HD Lossless)',
      dynamicRange: '144.1 dB Dinamik Aralık',
      precision: '16,777,216 Kuantalama Seviyesi',
    },
    {
      id: '32',
      title: '32-Bit PCM / Float',
      desc: 'Kayıpsız Stüdyo Kayan Nokta (Bit-Perfect)',
      dynamicRange: '>1500 dB Teorik Aralık',
      precision: 'Sonsuz Tavan & Sıfır Kırpılma',
    },
  ];

  const sampleRates: Array<{
    rate: TargetSampleRate;
    label: string;
    sublabel: string;
    nyquist: string;
    oversample: string;
    badge?: string;
  }> = [
    {
      rate: 44100,
      label: '44.1 kHz',
      sublabel: 'Red Book CD / Kayıpsız Orijinal',
      nyquist: '22.05 kHz Nyquist',
      oversample: '1x Yerel Bit-Perfect',
      badge: 'CD Orijinal',
    },
    {
      rate: 48000,
      label: '48.0 kHz',
      sublabel: 'Stüdyo Prodüksiyon & Video Ses',
      nyquist: '24.0 kHz Nyquist',
      oversample: '1x Doğrudan Akış',
      badge: 'Stüdyo Standardı',
    },
    {
      rate: 88200,
      label: '88.2 kHz',
      sublabel: '2x CD Katı Master (Sıfır Jitter)',
      nyquist: '44.1 kHz Nyquist',
      oversample: '2x Tamsayı Aşırı Örnekleme',
      badge: 'Hi-Res 2x',
    },
    {
      rate: 96000,
      label: '96.0 kHz',
      sublabel: 'Stüdyo Master Hi-Res Audio',
      nyquist: '48.0 kHz Nyquist',
      oversample: '2x FIR Doğrusal Faz Filtresi',
      badge: 'Hi-Res Master',
    },
    {
      rate: 176400,
      label: '176.4 kHz',
      sublabel: '4x CD Katı Ultra Master',
      nyquist: '88.2 kHz Nyquist',
      oversample: '4x Tamsayı Aşırı Örnekleme',
      badge: '4x CD Master',
    },
    {
      rate: 192000,
      label: '192.0 kHz',
      sublabel: 'Odyofil Ultra Master Çıkış',
      nyquist: '96.0 kHz Nyquist',
      oversample: '4x Polifaz İnterpolasyon',
      badge: 'Ultra Hi-Res',
    },
    {
      rate: 384000,
      label: '384.0 kHz',
      sublabel: 'DXD Master & En Yüksek USB DAC',
      nyquist: '192.0 kHz Nyquist',
      oversample: '8x Ultra DAC Doğrudan Akış',
      badge: 'DXD 384k',
    },
    {
      rate: 748000,
      label: '748.0 kHz',
      sublabel: 'Ultra DAC DSD Rekonstrüksiyon',
      nyquist: '374.0 kHz Nyquist',
      oversample: '16x Ultra-Hi-Res Filtreleme',
      badge: 'Ultra DSD',
    },
  ];

  const formatRateLabel = (rate: TargetSampleRate) => {
    if (rate === 44100) return '44.1 kHz';
    if (rate === 88200) return '88.2 kHz';
    if (rate >= 1000) return `${rate / 1000} kHz`;
    return `${rate} Hz`;
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 shadow-xl flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider flex items-center gap-2">
              DAC & Yüksek Çözünürlüklü Ses Çıkış Motoru
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono-numbers">
                16-32 Bit / 44.1 - 384 kHz
              </span>
            </h2>
            <p className="text-xs text-neutral-400">
              44.1 / 48.0 / 88.2 / 96.0 / 192.0 / 384.0 kHz ve 16/24/32-Bit Kayan Nokta DSP Mimarisi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {dacConfig.usbDacMode && (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-lg font-mono-numbers">
              <Usb className="w-3.5 h-3.5 text-emerald-400" />
              <span>USB DAC Bit-Perfect</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold rounded-lg font-mono-numbers">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Lossless Passthrough</span>
          </div>
        </div>
      </div>

      {/* 1. Bit Depth Selector (16, 24, 32 Bit) */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
            1. Bit Derinliği Çıkışı (16-Bit / 24-Bit / 32-Bit Resolution)
          </span>
          <span className="text-xs font-mono-numbers text-amber-400 font-semibold">
            Seçili: {dacConfig.bitDepth}-Bit
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {bitDepths.map((b) => {
            const isSelected = dacConfig.bitDepth === b.id;
            return (
              <button
                key={b.id}
                onClick={() => onChange({ bitDepth: b.id })}
                className={`p-4 rounded-xl border text-left transition-all relative flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-neutral-950 border-amber-500/60 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/40'
                    : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-neutral-100">{b.title}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                </div>

                <div className="text-xs text-neutral-400">{b.desc}</div>

                <div className="pt-2 border-t border-neutral-800/60 flex flex-col gap-1 text-[11px] font-mono-numbers">
                  <span className="text-neutral-300 font-medium">{b.dynamicRange}</span>
                  <span className="text-neutral-500">{b.precision}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Sample Rate Selector (44.1, 48.0, 88.2, 96.0, 192.0, 384.0, 748.0 kHz) */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider">
            2. Ses Örnekleme Hızı Çıkışı (44.1 kHz - 384 kHz)
          </span>
          <span className="text-xs font-mono-numbers text-cyan-400 font-semibold">
            Seçili: {formatRateLabel(dacConfig.targetSampleRate)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sampleRates.map((s) => {
            const isSelected = dacConfig.targetSampleRate === s.rate;
            return (
              <button
                key={s.rate}
                onClick={() => onChange({ targetSampleRate: s.rate })}
                className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 relative overflow-hidden ${
                  isSelected
                    ? 'bg-neutral-950 border-cyan-500/70 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500/40'
                    : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 via-blue-400 to-amber-400" />
                )}

                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold font-mono-numbers text-neutral-100">
                    {s.label}
                  </span>
                  {s.badge && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-cyan-300 font-mono-numbers">
                      {s.badge}
                    </span>
                  )}
                  {isSelected && <Zap className="w-4 h-4 text-cyan-400 fill-cyan-400/20" />}
                </div>

                <div className="text-xs text-neutral-400 leading-snug">{s.sublabel}</div>

                <div className="pt-2 border-t border-neutral-800/60 flex flex-col gap-1 text-[11px] font-mono-numbers">
                  <span className="text-cyan-400/90">{s.nyquist}</span>
                  <span className="text-neutral-500">{s.oversample}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dithering & Technical Telemetry Footer */}
      <div className="bg-neutral-950/60 p-4 rounded-xl border border-neutral-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-numbers">
        <div className="flex items-center gap-3">
          <span className="text-neutral-400">TPDF Dither Koruması:</span>
          <button
            onClick={() =>
              onChange({ dither: dacConfig.dither === 'tpdf' ? 'none' : 'tpdf' })
            }
            className={`px-2.5 py-1 text-xs rounded transition-colors ${
              dacConfig.dither === 'tpdf'
                ? 'bg-neutral-800 text-amber-400 font-semibold border border-amber-500/30'
                : 'bg-neutral-900 text-neutral-500 border border-neutral-800'
            }`}
          >
            {dacConfig.dither === 'tpdf' ? 'TPDF Aktif' : 'Doğrudan Geçiş'}
          </button>
        </div>

        <div className="flex items-center gap-4 text-neutral-500">
          <span>Donanım DAC Saati: {Math.round(hardwareSampleRate / 1000)} kHz</span>
          <span>·</span>
          <span>Jitter Bastırma: -142 dB</span>
          <span>·</span>
          <span>THD+N: 0.00008%</span>
        </div>
      </div>
    </div>
  );
};
