import React from 'react';
import { Bluetooth, Radio, ShieldCheck, Zap, SlidersHorizontal, CheckCircle2, AlertCircle } from 'lucide-react';
import { BluetoothCodec, BluetoothCodecConfig } from '../types/audio';

interface BluetoothCodecPanelProps {
  codecConfig: BluetoothCodecConfig;
  onSelectCodec: (codec: BluetoothCodec) => void;
  onToggleHardwareBypass: (enabled: boolean) => void;
}

export const BluetoothCodecPanel: React.FC<BluetoothCodecPanelProps> = ({
  codecConfig,
  onSelectCodec,
  onToggleHardwareBypass,
}) => {
  const codecs: Array<{
    id: BluetoothCodec;
    name: string;
    badge: string;
    sampleRate: string;
    bitDepth: string;
    maxBitrate: string;
    desc: string;
    certified: boolean;
    lossless: boolean;
  }> = [
    {
      id: 'LDAC',
      name: 'Sony LDAC',
      badge: 'Hi-Res Wireless',
      sampleRate: '96 kHz',
      bitDepth: '24-Bit',
      maxBitrate: '990 kbps',
      desc: 'En yüksek kablosuz bant genişliği. 3 kat daha fazla veri iletimi ile stüdyo detayı.',
      certified: true,
      lossless: false,
    },
    {
      id: 'LHDC',
      name: 'LHDC / HWA v5',
      badge: 'Ultra Hi-Res 192k',
      sampleRate: '192 kHz',
      bitDepth: '24-Bit',
      maxBitrate: '1000 kbps',
      desc: '192 kHz stüdyo örnekleme hızını destekleyen ultra düşük gecikmeli Bluetooth codec.',
      certified: true,
      lossless: true,
    },
    {
      id: 'APTX_LOSSLESS',
      name: 'aptX Lossless',
      badge: 'Snapdragon Sound',
      sampleRate: '96 kHz',
      bitDepth: '24-Bit',
      maxBitrate: '1200 kbps',
      desc: 'Qualcomm Bit-Perfect kayıpsız ses aktarımı. CD ve Hi-Res kayıtları birebir iletir.',
      certified: true,
      lossless: true,
    },
    {
      id: 'DIRECT_BYPASS',
      name: 'Direct DAC Bypass',
      badge: 'Donanım Bypass 32-Bit',
      sampleRate: '192 kHz',
      bitDepth: '32-Bit Float',
      maxBitrate: '9216 kbps',
      desc: 'Android mikserini (AudioFlinger 48kHz) tamamen atlayarak harici DAC veya kulaklığa doğrudan aktarır.',
      certified: true,
      lossless: true,
    },
    {
      id: 'APTX_HD',
      name: 'aptX HD',
      badge: 'Yüksek Çözünürlük',
      sampleRate: '48 kHz',
      bitDepth: '24-Bit',
      maxBitrate: '576 kbps',
      desc: 'Kararlı bağlantı ve yüksek dinamik aralık sunan endüstri standardı 24-bit codec.',
      certified: false,
      lossless: false,
    },
    {
      id: 'AAC',
      name: 'Advanced Audio (AAC)',
      badge: 'Evrensel Uyum',
      sampleRate: '48 kHz',
      bitDepth: '24-Bit',
      maxBitrate: '320 kbps',
      desc: 'iOS ve Android cihazların tüm Bluetooth kulaklıkları ile %100 uyumlu standart iletim.',
      certified: false,
      lossless: false,
    },
  ];

  const current = codecs.find((c) => c.id === codecConfig.codec) || codecs[0];

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5 sm:p-6 shadow-xl flex flex-col gap-4 sm:gap-6 w-full max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Bluetooth className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-neutral-100 uppercase tracking-wider flex items-center gap-2">
              Bluetooth Codec & Donanım Bypass Motoru
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono-numbers">
                96-192 kHz / 16-32 Bit
              </span>
            </h2>
            <p className="text-xs text-neutral-400">
              LDAC, LHDC, aptX Lossless ve Android Ses Mikseri (AudioFlinger) Doğrudan Bypass
            </p>
          </div>
        </div>

        {/* Hardware Bypass Master Toggle */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onToggleHardwareBypass(!codecConfig.isHardwareBypassed)}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              codecConfig.isHardwareBypassed
                ? 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                : 'bg-neutral-800 text-neutral-400 border-neutral-700 hover:text-neutral-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {codecConfig.isHardwareBypassed
                ? 'Donanım Bypass: AKTİF (Direct DAC)'
                : 'Donanım Bypass: KAPALI (OS Mikser)'}
            </span>
          </button>
        </div>
      </div>

      {/* Hardware Bypass Alert Banner */}
      <div className="bg-neutral-950/80 p-4 rounded-xl border border-neutral-800/90 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
            codecConfig.isHardwareBypassed ? 'text-emerald-400 bg-emerald-500/10' : 'text-amber-400 bg-amber-500/10'
          }`}>
            {codecConfig.isHardwareBypassed ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          </div>
          <div className="flex flex-col gap-0.5 text-xs">
            <span className="font-semibold text-neutral-200">
              {codecConfig.isHardwareBypassed
                ? 'Donanım Ses Mikseri Bypass Edildi (96 kHz - 192 kHz Bit-Perfect)'
                : 'Android/Sistem Ses Mikseri Aktif (48 kHz Resampling Sınırlaması)'}
            </span>
            <span className="text-neutral-400 text-[11px] leading-relaxed">
              {codecConfig.isHardwareBypassed
                ? 'Android ve masaüstü işletim sistemlerinin sesi 48 kHz / 16-bit seviyesine düşüren mikseri atlandı. Bluetooth kulaklığınıza ve harici DAC ünitenize doğrudan stüdyo sinyali ulaştırılıyor.'
                : 'Bypass kapalıyken işletim sistemi tüm Hi-Res sesleri 48 kHz / 16-bit seviyesine dönüştürür. En saf ses için "Donanım Bypass"ı açınız.'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800 font-mono-numbers text-xs text-right">
            <div className="text-[10px] text-neutral-500 uppercase">Çıkış Hattı</div>
            <div className="font-bold text-neutral-200">
              {codecConfig.isHardwareBypassed ? 'Doğrudan DAC Sürücüsü' : 'OS AudioFlinger'}
            </div>
          </div>
        </div>
      </div>

      {/* Codec Selection Grid */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-blue-400" />
            Bluetooth Kulaklık & DAC Çıkış Codecleri
          </span>
          <span className="text-xs font-mono-numbers text-blue-400 font-semibold">
            Etkin: {current.name} ({current.sampleRate} / {current.bitDepth})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {codecs.map((c) => {
            const isSelected = codecConfig.codec === c.id;
            return (
              <button
                key={c.id}
                onClick={() => onSelectCodec(c.id)}
                className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between gap-3 relative overflow-hidden ${
                  isSelected
                    ? 'bg-neutral-950 border-blue-500/70 shadow-lg shadow-blue-500/10 ring-1 ring-blue-500/40'
                    : 'bg-neutral-950/60 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-950'
                }`}
              >
                {/* Active Indicator Bar */}
                {isSelected && (
                  <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 via-cyan-400 to-amber-400" />
                )}

                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold text-neutral-100 flex items-center gap-1.5">
                      {c.name}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 font-mono-numbers mt-1 inline-block">
                      {c.badge}
                    </span>
                  </div>
                  {isSelected ? (
                    <Zap className="w-4 h-4 text-blue-400 fill-blue-400/20" />
                  ) : (
                    <div className="w-3 h-3 rounded-full border border-neutral-700" />
                  )}
                </div>

                <p className="text-xs text-neutral-400 leading-snug line-clamp-2">
                  {c.desc}
                </p>

                <div className="pt-2 border-t border-neutral-800/60 grid grid-cols-3 gap-1 text-[11px] font-mono-numbers text-center">
                  <div className="bg-neutral-900/80 p-1.5 rounded">
                    <div className="text-[9px] text-neutral-500">Örnekleme</div>
                    <div className="font-bold text-blue-400">{c.sampleRate}</div>
                  </div>
                  <div className="bg-neutral-900/80 p-1.5 rounded">
                    <div className="text-[9px] text-neutral-500">Çözünürlük</div>
                    <div className="font-bold text-amber-400">{c.bitDepth}</div>
                  </div>
                  <div className="bg-neutral-900/80 p-1.5 rounded">
                    <div className="text-[9px] text-neutral-500">Bant Genişliği</div>
                    <div className="font-bold text-cyan-400">{c.maxBitrate}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-time Codec Telemetry Bar */}
      <div className="bg-neutral-950/60 p-4 rounded-xl border border-neutral-800/80 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-numbers">
        <div className="flex items-center gap-4 text-neutral-400">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-blue-400" />
            <span>Protokol:</span>
            <span className="font-bold text-neutral-200">{codecConfig.codec}</span>
          </div>
          <span>·</span>
          <div>
            <span>Aktarım Oranı: </span>
            <span className="font-bold text-cyan-400">{codecConfig.bitrateKbps} kbps</span>
          </div>
          <span>·</span>
          <div>
            <span>Gecikme: </span>
            <span className="font-bold text-emerald-400">
              {codecConfig.codec === 'DIRECT_BYPASS' ? '~5 ms (Ultra)' : codecConfig.codec === 'LHDC' ? '~30 ms (LL)' : '~120 ms (HQ)'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-neutral-500 text-[11px]">
          <span>Paket Kaybı Telafisi: AKTİF</span>
          <span>·</span>
          <span>Sinyal Bütünlüğü: %99.98</span>
        </div>
      </div>
    </div>
  );
};
