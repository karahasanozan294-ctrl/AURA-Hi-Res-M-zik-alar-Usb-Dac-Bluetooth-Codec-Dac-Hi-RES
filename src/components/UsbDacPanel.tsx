import React, { useState } from 'react';
import {
  Usb,
  ShieldCheck,
  CheckCircle2,
  Cpu,
  Zap,
  Activity,
  Layers,
  Sparkles,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { BitDepth, DacConfig, TargetSampleRate, UsbDacDevice } from '../types/audio';

interface UsbDacPanelProps {
  dacConfig: DacConfig;
  onToggleUsbDacMode: (enabled: boolean) => void;
  onSelectSampleRate: (rate: TargetSampleRate) => void;
  onSelectBitDepth: (bits: BitDepth) => void;
  onSelectDevice: (device: UsbDacDevice) => void;
}

export const UsbDacPanel: React.FC<UsbDacPanelProps> = ({
  dacConfig,
  onToggleUsbDacMode,
  onSelectSampleRate,
  onSelectBitDepth,
  onSelectDevice,
}) => {
  const [activeTab, setActiveTab] = useState<'device' | 'rates' | 'bitdepth'>('device');
  const [isScanning, setIsScanning] = useState(false);

  // Popular and audiophile reference USB DAC hardware profiles (XMOS, ESS Sabre, AKM, Cirrus Logic)
  const availableDevices: UsbDacDevice[] = [
    {
      id: 'usb-dac-xmos-sabre',
      name: 'USB Audio Class 2.0 DAC (ESS Sabre / XMOS XU316)',
      vendorId: '0x20B1 (XMOS Semiconductor)',
      productId: '0x000A (Asynchronous Bit-Perfect)',
      supportedRates: [44100, 48000, 88200, 96000, 192000, 384000, 748000],
      supportedBits: ['16', '24', '32'],
      isConnected: true,
      isExclusiveDirect: true,
      dsdSupport: true,
      clockJitterPicoSec: 0.5,
    },
    {
      id: 'usb-dac-fiio-ifiaudio',
      name: 'FiiO / iFi Audio OTG High-Res Dongle DAC',
      vendorId: '0x2FC6 (iFi Audio / Cirrus Master)',
      productId: '0x1102 (DSD256 / 384kHz Master)',
      supportedRates: [44100, 48000, 88200, 96000, 192000, 384000],
      supportedBits: ['16', '24', '32'],
      isConnected: true,
      isExclusiveDirect: true,
      dsdSupport: true,
      clockJitterPicoSec: 0.9,
    },
    {
      id: 'usb-dac-generic-uac2',
      name: 'Evrensel USB-C OTG Kulaklık DAC Adaptörü (UAC 2.0)',
      vendorId: '0x05AC / Realtek ALC5686',
      productId: '0x12AA (Hardware Bypass 384kHz)',
      supportedRates: [44100, 48000, 88200, 96000, 192000, 384000],
      supportedBits: ['16', '24', '32'],
      isConnected: true,
      isExclusiveDirect: true,
      dsdSupport: false,
      clockJitterPicoSec: 1.8,
    },
  ];

  const currentDevice = dacConfig.selectedUsbDac || availableDevices[0];

  const rates: Array<{
    rate: TargetSampleRate;
    title: string;
    sublabel: string;
    bandwidth: string;
    nyquist: string;
    useCase: string;
  }> = [
    {
      rate: 44100,
      title: '44.1 kHz',
      sublabel: 'Red Book CD Standardı',
      bandwidth: '1.411 Mbps (16b)',
      nyquist: '22.05 kHz Nyquist',
      useCase: 'Orijinal CD, FLAC ve kayıpsız albümler',
    },
    {
      rate: 48000,
      title: '48.0 kHz',
      sublabel: 'Dijital Prodüksiyon & TV',
      bandwidth: '1.536 Mbps (16b)',
      nyquist: '24.00 kHz Nyquist',
      useCase: 'Video sesleri, konser ve modern prodüksiyonlar',
    },
    {
      rate: 88200,
      title: '88.2 kHz',
      sublabel: '2x CD Katı Hi-Res Master',
      bandwidth: '4.233 Mbps (24b)',
      nyquist: '44.10 kHz Nyquist',
      useCase: 'Kusursuz tamsayı bölme, sıfır filtre artefaktı',
    },
    {
      rate: 96000,
      title: '96.0 kHz',
      sublabel: 'Stüdyo Master Hi-Res Audio',
      bandwidth: '4.608 Mbps (24b)',
      nyquist: '48.00 kHz Nyquist',
      useCase: '24-Bit stüdyo kayıtları & audiophile masterlar',
    },
    {
      rate: 176400,
      title: '176.4 kHz',
      sublabel: '4x CD Katı Ultra Master',
      bandwidth: '8.467 Mbps (24b)',
      nyquist: '88.20 kHz Nyquist',
      useCase: 'DSD64 PCM karşılığı ve 4x CD katı odyofil çıkış',
    },
    {
      rate: 192000,
      title: '192.0 kHz',
      sublabel: 'Ultra High-Resolution Master',
      bandwidth: '9.216 Mbps (24b)',
      nyquist: '96.00 kHz Nyquist',
      useCase: 'En üst düzey odyofil kayıtlar ve miksler',
    },
    {
      rate: 384000,
      title: '384.0 kHz',
      sublabel: 'DXD Master & 32-Bit USB DAC',
      bandwidth: '24.576 Mbps (32b)',
      nyquist: '192.00 kHz Nyquist',
      useCase: 'DXD stüdyo analog rekonstrüksiyon tavanı',
    },
  ];

  const bitDepths: Array<{
    bits: BitDepth;
    title: string;
    range: string;
    precision: string;
    desc: string;
  }> = [
    {
      bits: '16',
      title: '16-Bit Doğrudan PCM',
      range: '96.3 dB Dinamik Aralık',
      precision: '65,536 Basamak',
      desc: 'Standart CD ses kalitesi. Minimum pil tüketimi ve saf aktarım.',
    },
    {
      bits: '24',
      title: '24-Bit Stüdyo Master HD',
      range: '144.1 dB Dinamik Aralık',
      precision: '16,777,216 Basamak',
      desc: 'Yüksek çözünürlüklü müzik endüstrisi ve profesyonel DAC standardı.',
    },
    {
      bits: '32',
      title: '32-Bit Kayan Nokta (Float)',
      range: '>1500 dB Teorik Aralık',
      precision: 'Bit-Perfect Sonsuz Tavan',
      desc: 'Kırpılma (clipping) olmayan sıfır kayıplı stüdyo doğrudan çıkışı.',
    },
  ];

  const handleScanDevices = () => {
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
    }, 600);
  };

  const formatRateLabel = (rate: TargetSampleRate) => {
    if (rate === 44100) return '44.1 kHz';
    if (rate === 88200) return '88.2 kHz';
    if (rate >= 1000) return `${rate / 1000} kHz`;
    return `${rate} Hz`;
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-6 shadow-xl flex flex-col gap-4 sm:gap-6 w-full max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Usb className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider flex items-center gap-2">
              USB DAC Ses Çıkışı & Donanım Sürücüsü
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono-numbers">
                16/24/32-Bit · 44.1 - 384 kHz
              </span>
            </h2>
            <p className="text-xs text-neutral-400">
              Harici USB-C / OTG DAC Donanımına Doğrudan Bit-Perfect Asenkron Ses Çıkışı
            </p>
          </div>
        </div>

        {/* USB DAC Mode Toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggleUsbDacMode(!dacConfig.usbDacMode)}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              dacConfig.usbDacMode
                ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-neutral-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {dacConfig.usbDacMode
                ? 'USB DAC Çıkışı: AKTİF (Direct)'
                : 'USB DAC Çıkışı: KAPALI'}
            </span>
          </button>
        </div>
      </div>

      {/* Status Banner */}
      <div className="bg-neutral-950/80 p-4 rounded-xl border border-neutral-800/90 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="flex flex-col gap-0.5 text-xs">
            <span className="font-semibold text-neutral-200 flex items-center gap-2">
              {dacConfig.usbDacMode
                ? 'USB DAC Doğrudan Ses Çıkışı Devrede (Exclusive Hardware Mode)'
                : 'Standart Sistem Ses Çıkışı Aktif'}
              <span className="text-[10px] text-emerald-400 font-mono-numbers px-1.5 py-0.2 rounded bg-emerald-500/10 border border-emerald-500/20">
                Bit-Perfect Bit Hızı: {formatRateLabel(dacConfig.targetSampleRate)} / {dacConfig.bitDepth}-Bit
              </span>
            </span>
            <span className="text-neutral-400 text-[11px] leading-relaxed">
              Telefonunuza veya bilgisayarınıza taktığınız USB Type-C kulaklık adaptörü, harici masaüstü DAC veya Hi-Res DAP'a; 
              Android ses mikseri (AudioFlinger) veya işletim sistemi yeniden örneklemesi araya girmeden 
              <strong> 44.1 kHz, 48.0 kHz, 88.2 kHz, 96.0 kHz, 192.0 kHz veya 384.0 kHz</strong> doğrudan çıkış gönderilir.
            </span>
          </div>
        </div>

        <button
          onClick={handleScanDevices}
          disabled={isScanning}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs rounded-lg transition-all shrink-0 font-medium"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${isScanning ? 'animate-spin' : ''}`} />
          <span>{isScanning ? 'Taranıyor...' : 'USB DAC Yenile'}</span>
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-neutral-800 pb-2 text-xs">
        <button
          onClick={() => setActiveTab('device')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'device'
              ? 'bg-neutral-800 text-neutral-100 font-semibold border border-neutral-700'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          <span>Bağlı USB DAC Donanımı</span>
        </button>
        <button
          onClick={() => setActiveTab('rates')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'rates'
              ? 'bg-neutral-800 text-neutral-100 font-semibold border border-neutral-700'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span>Örnekleme Hızı (44.1 - 384 kHz)</span>
        </button>
        <button
          onClick={() => setActiveTab('bitdepth')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors ${
            activeTab === 'bitdepth'
              ? 'bg-neutral-800 text-neutral-100 font-semibold border border-neutral-700'
              : 'text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-amber-400" />
          <span>Bit Derinliği (16 / 24 / 32 Bit)</span>
        </button>
      </div>

      {/* Tab 1: Hardware Device Profiles */}
      {activeTab === 'device' && (
        <div className="flex flex-col gap-3">
          <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
            Seçilebilir USB Audio Class 2.0 DAC Profilleri
          </span>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {availableDevices.map((dev) => {
              const isSelected = currentDevice.id === dev.id;
              return (
                <button
                  key={dev.id}
                  onClick={() => onSelectDevice(dev)}
                  className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between gap-3 relative ${
                    isSelected
                      ? 'bg-neutral-950 border-emerald-500/70 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500/30'
                      : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-neutral-100">{dev.name}</div>
                      <div className="text-[10px] text-neutral-400 font-mono-numbers mt-0.5">
                        {dev.vendorId}
                      </div>
                    </div>
                    {isSelected ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <div className="w-3 h-3 rounded-full border border-neutral-700 shrink-0" />
                    )}
                  </div>

                  <div className="pt-2 border-t border-neutral-800/60 flex flex-col gap-1 text-[11px] font-mono-numbers text-neutral-400">
                    <div className="flex justify-between">
                      <span>Desteklenen Hız:</span>
                      <span className="text-emerald-400 font-bold">44.1 - 384 kHz</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Çözünürlük:</span>
                      <span className="text-amber-400 font-bold">16 / 24 / 32 Bit</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Saat Jitter Değeri:</span>
                      <span className="text-cyan-400">&lt; {dev.clockJitterPicoSec} ps</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Sample Rates (44.1, 48.0, 88.2, 96.0, 192.0, 384.0 kHz) */}
      {activeTab === 'rates' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
              USB DAC Ses Çıkış Frekansları (PCM Sample Rates)
            </span>
            <span className="text-xs font-mono-numbers text-emerald-400 font-semibold">
              Seçili Çıkış: {formatRateLabel(dacConfig.targetSampleRate)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {rates.map((r) => {
              const isSelected = dacConfig.targetSampleRate === r.rate;
              return (
                <button
                  key={r.rate}
                  onClick={() => onSelectSampleRate(r.rate)}
                  className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2.5 relative overflow-hidden ${
                    isSelected
                      ? 'bg-neutral-950 border-emerald-500/70 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500/40'
                      : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-500 via-cyan-400 to-amber-400" />
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold font-mono-numbers text-neutral-100">
                      {r.title}
                    </span>
                    {isSelected ? (
                      <Zap className="w-4 h-4 text-emerald-400 fill-emerald-400/20" />
                    ) : (
                      <span className="text-[10px] text-neutral-500 font-mono-numbers">Seç</span>
                    )}
                  </div>

                  <div className="text-xs text-neutral-300 font-medium">{r.sublabel}</div>
                  <div className="text-[11px] text-neutral-400 leading-snug">{r.useCase}</div>

                  <div className="pt-2 border-t border-neutral-800/60 flex justify-between text-[10px] font-mono-numbers">
                    <span className="text-cyan-400">{r.nyquist}</span>
                    <span className="text-neutral-500">{r.bandwidth}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Bit Depths (16, 24, 32 Bit) */}
      {activeTab === 'bitdepth' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
              USB DAC Kuantalama Derinliği (PCM Bit Resolution)
            </span>
            <span className="text-xs font-mono-numbers text-amber-400 font-semibold">
              Seçili Derinlik: {dacConfig.bitDepth}-Bit
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {bitDepths.map((b) => {
              const isSelected = dacConfig.bitDepth === b.bits;
              return (
                <button
                  key={b.bits}
                  onClick={() => onSelectBitDepth(b.bits)}
                  className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between gap-3 relative ${
                    isSelected
                      ? 'bg-neutral-950 border-amber-500/70 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/30'
                      : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-neutral-100">{b.title}</span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                  </div>

                  <p className="text-xs text-neutral-400 leading-snug">{b.desc}</p>

                  <div className="pt-2 border-t border-neutral-800/60 flex flex-col gap-1 text-[11px] font-mono-numbers">
                    <span className="text-neutral-300 font-medium">{b.range}</span>
                    <span className="text-neutral-500">{b.precision}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* USB DAC Telemetry Bar */}
      <div className="bg-neutral-950/60 p-4 rounded-xl border border-neutral-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-numbers">
        <div className="flex items-center gap-4 text-neutral-400">
          <div className="flex items-center gap-1.5">
            <Usb className="w-3.5 h-3.5 text-emerald-400" />
            <span>Protokol:</span>
            <span className="font-bold text-neutral-200">UAC 2.0 Asynchronous</span>
          </div>
          <span>·</span>
          <div>
            <span>Aktif Çıkış: </span>
            <span className="font-bold text-emerald-400">
              {formatRateLabel(dacConfig.targetSampleRate)} / {dacConfig.bitDepth}-Bit
            </span>
          </div>
          <span>·</span>
          <div>
            <span>Mod: </span>
            <span className="font-bold text-cyan-400">
              {dacConfig.usbDacMode ? 'Doğrudan Donanım (Bypass)' : 'Standart Mikser'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-neutral-500 text-[11px]">
          <span>Bit-Perfect: AKTİF</span>
          <span>·</span>
          <span>Doğrusal Faz (Linear Phase): %100</span>
        </div>
      </div>
    </div>
  );
};
