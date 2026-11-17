import React from 'react';
import { Bluetooth, Layers, ShieldCheck, Usb } from 'lucide-react';
import {
  AudioTrack,
  BluetoothCodecConfig,
  DacConfig,
  PlaybackTransitionConfig,
  SubwooferConfig,
  TargetSampleRate,
} from '../types/audio';

interface StreamTelemetryProps {
  currentTrack: AudioTrack | null;
  dacConfig: DacConfig;
  subConfig: SubwooferConfig;
  bluetoothConfig?: BluetoothCodecConfig;
  transitionConfig?: PlaybackTransitionConfig;
  hardwareSampleRate: number;
  limiterEnabled: boolean;
  onOpenSettings?: () => void;
}

export const StreamTelemetry: React.FC<StreamTelemetryProps> = ({
  currentTrack,
  dacConfig,
  subConfig,
  bluetoothConfig,
  transitionConfig,
  hardwareSampleRate,
  limiterEnabled,
  onOpenSettings,
}) => {
  const formatLabel = currentTrack ? currentTrack.format : 'FLAC';

  const formatRateLabel = (rate: TargetSampleRate) => {
    if (rate === 44100) return '44.1 kHz';
    if (rate === 88200) return '88.2 kHz';
    if (rate >= 1000) return `${rate / 1000} kHz`;
    return `${rate} Hz`;
  };

  const driverBadgeLabel =
    dacConfig.outputDriver === 'aaudio'
      ? 'AAudio'
      : dacConfig.outputDriver === 'opensles'
        ? 'OpenSL ES'
        : dacConfig.outputDriver === 'hires'
          ? 'Hi-Res'
          : 'AudioTrack';

  const formatBadgeLabel =
    dacConfig.sampleFormatMode === 'float32'
      ? 'Float32'
      : dacConfig.sampleFormatMode === '32_8_24'
        ? '32(8.24)'
        : `${dacConfig.bitDepth}-Bit PCM`;

  return (
    <div className="w-full max-w-full overflow-hidden bg-neutral-900/90 border border-neutral-800 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-y-1.5 gap-x-3 sm:gap-x-6 text-[10px] sm:text-xs font-mono-numbers">
      {/* Format & Source */}
      <div className="flex items-center gap-2">
        <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Kayıt</span>
        <span className="font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
          {formatLabel}
        </span>
        <span className="text-neutral-600">·</span>
        <span className="text-neutral-300">
          {currentTrack ? `${currentTrack.bitrateKbps} kbps` : 'Master FLAC'}
        </span>
      </div>

      {/* 24-Bit RGB TrueColor Display Badge */}
      <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/60 border border-neutral-700/70 text-[10px]">
        <span className="flex items-center gap-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ff2a5f]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#00ff66]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#0099ff]" />
        </span>
        <span className="text-neutral-200 font-bold">24-BIT RGB</span>
        <span className="text-emerald-400 font-medium hidden sm:inline">16.7M RENK</span>
      </div>

      {/* DAC Output Engine */}
      <div className="flex items-center gap-2">
        <span className="text-neutral-500 uppercase tracking-wider text-[10px]">{driverBadgeLabel}</span>
        <span className="text-neutral-200 font-medium">
          {formatBadgeLabel}
        </span>
        <span className="text-neutral-600">/</span>
        <span className="text-cyan-400 font-semibold">{formatRateLabel(dacConfig.targetSampleRate)}</span>
        {dacConfig.pipeline64Bit !== 'disabled' && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-bold">
            64-BIT DSP
          </span>
        )}
      </div>

      {/* USB DAC Direct Output Badge */}
      {dacConfig.usbDacMode && (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold text-[11px]">
          <Usb className="w-3 h-3 text-emerald-400" />
          <span>USB DAC Direct (Bit-Perfect)</span>
        </div>
      )}

      {/* Bluetooth Codec & Hardware Bypass Badge */}
      {bluetoothConfig && (
        <div className="flex items-center gap-2">
          <span className="text-neutral-500 uppercase tracking-wider text-[10px] flex items-center gap-1">
            <Bluetooth className="w-3 h-3 text-blue-400" />
            Codec
          </span>
          <span className="font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
            {bluetoothConfig.codec}
          </span>
          <span className="text-neutral-600">·</span>
          <span className="text-neutral-300">{bluetoothConfig.bitrateKbps} kbps</span>
          {bluetoothConfig.isHardwareBypassed && (
            <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-semibold">
              <ShieldCheck className="w-3 h-3" />
              Bypass
            </span>
          )}
        </div>
      )}

      {/* Subwoofer & Dynamic Bass Level */}
      <div className="flex items-center gap-2">
        <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Subwoofer</span>
        {subConfig.enabled ? (
          <>
            <span className="text-amber-400 font-medium">
              {subConfig.cutoffHz} Hz
            </span>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-300">+{subConfig.gainDb} dB</span>
            {subConfig.dynamicBassEnabled && (
              <span className="text-[10px] text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">
                Bas: +{subConfig.dynamicBassLevel} dB
              </span>
            )}
          </>
        ) : (
          <span className="text-neutral-500">Devre Dışı</span>
        )}
      </div>

      {/* Gapless & Crossfade Badge */}
      {transitionConfig && (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-semibold">
          <Layers className="w-3 h-3 text-amber-400" />
          <span>
            {transitionConfig.crossfadeEnabled && transitionConfig.crossfadeDuration > 0
              ? `X-Fade: ${transitionConfig.crossfadeDuration.toFixed(1)}s`
              : 'Gapless (0ms)'}
          </span>
          {transitionConfig.bufferAheadEnabled && (
            <span className="text-[9px] text-emerald-400 font-normal">· Buffer-Ahead</span>
          )}
        </div>
      )}

      {/* Pipeline Status */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Donanım Saati</span>
          <span className="text-neutral-400">{Math.round(hardwareSampleRate / 1000)} kHz</span>
        </div>
        <span className="text-neutral-600">·</span>
        <div className="flex items-center gap-1.5">
          <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Limiter</span>
          <span className={limiterEnabled ? 'text-emerald-400' : 'text-neutral-500'}>
            {limiterEnabled ? 'Aktif' : 'Kapalı'}
          </span>
        </div>
      </div>

      {/* Settings Shortcut Button */}
      {onOpenSettings && (
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 border border-amber-400/30 text-[11px] font-semibold transition-all cursor-pointer"
          title="Tüm Subwoofer, Dinamik Bas ve Ses Çıkışı Ayarlarını Aç"
        >
          <span>⚙️ Ayarlar</span>
        </button>
      )}
    </div>
  );
};
