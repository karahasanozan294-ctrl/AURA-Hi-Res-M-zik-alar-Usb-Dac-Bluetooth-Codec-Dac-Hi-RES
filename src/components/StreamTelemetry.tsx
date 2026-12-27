import React from 'react';
import { Bluetooth, Headphones, Layers, ShieldCheck, Speaker, Usb, Volume2, Zap } from 'lucide-react';
import {
  AudioTrack,
  BluetoothCodecConfig,
  DacConfig,
  DolbyAudioConfig,
  PlaybackTransitionConfig,
  SubwooferConfig,
  ViperConfig,
} from '../types/audio';
import { formatSampleRateKhz, RealAudioQualitySnapshot } from '../utils/audioQuality';
import { useLanguage } from '../i18n/LanguageContext';

interface StreamTelemetryProps {
  currentTrack: AudioTrack | null;
  dacConfig: DacConfig;
  subConfig: SubwooferConfig;
  dolbyConfig?: DolbyAudioConfig;
  viperConfig?: ViperConfig;
  bluetoothConfig?: BluetoothCodecConfig;
  transitionConfig?: PlaybackTransitionConfig;
  hardwareSampleRate: number;
  limiterEnabled: boolean;
  realQuality?: RealAudioQualitySnapshot;
  onOpenSettings?: () => void;
  onOpenDolbySettings?: () => void;
  onOpenViperSettings?: () => void;
}

export const StreamTelemetry: React.FC<StreamTelemetryProps> = ({
  currentTrack,
  dacConfig,
  subConfig,
  dolbyConfig,
  viperConfig,
  transitionConfig,
  hardwareSampleRate,
  limiterEnabled,
  realQuality,
  onOpenSettings,
  onOpenDolbySettings,
  onOpenViperSettings,
}) => {
  const { t } = useLanguage();
  const formatLabel = currentTrack ? currentTrack.format : 'FLAC';

  const driverBadgeLabel =
    realQuality?.driverLabel ||
    (dacConfig.outputDriver === 'aaudio'
      ? 'AAudio'
      : dacConfig.outputDriver === 'opensles'
        ? 'OpenSL ES'
        : dacConfig.outputDriver === 'hires'
          ? 'Hi-Res'
          : 'AudioTrack');

  const formatBadgeLabel =
    realQuality?.actualBitDepthShort ||
    (dacConfig.sampleFormatMode === 'float32'
      ? 'Float32'
      : dacConfig.sampleFormatMode === '32_8_24'
        ? '32(8.24)'
        : `${dacConfig.bitDepth}-Bit PCM`);

  const actualRateLabel =
    realQuality?.actualSampleRateLabel || formatSampleRateKhz(hardwareSampleRate);

  const routeKind = realQuality?.routeKind || (dacConfig.usbDacMode ? 'usbdac' : 'speaker');

  const dolbyProfileLabel =
    dolbyConfig?.profile === 'movie'
      ? t.dolbyProfileMovie
      : dolbyConfig?.profile === 'music'
        ? t.dolbyProfileMusic
        : dolbyConfig?.profile === 'game'
          ? t.dolbyProfileGame
          : dolbyConfig?.profile === 'voice'
            ? t.dolbyProfileVoice
            : dolbyConfig?.profile === 'custom'
              ? t.dolbyProfileCustom
              : t.dolbyProfileDynamic;

  const viperProfileLabel =
    viperConfig?.profile === 'balanced'
      ? t.viperProfileBalanced
      : viperConfig?.profile === 'basshead'
        ? t.viperProfileBasshead
        : viperConfig?.profile === 'vocal_tube'
          ? t.viperProfileVocalTube
          : viperConfig?.profile === 'stage_3d'
            ? t.viperProfileStage3d
            : viperConfig?.profile === 'custom'
              ? t.viperProfileCustom
              : t.viperProfileAudiophile;

  return (
    <div className="w-full max-w-full overflow-hidden bg-neutral-900/90 border border-neutral-800 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-y-1.5 gap-x-3 sm:gap-x-5 text-[10px] sm:text-xs font-mono-numbers">
      {/* Recording / Source */}
      <div className="flex items-center gap-2">
        <span className="text-neutral-500 uppercase tracking-wider text-[10px]">{t.recordingLabel}</span>
        <span className="font-semibold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
          {formatLabel}
        </span>
        <span className="text-neutral-600">·</span>
        <span className="text-neutral-300">
          {currentTrack ? `${currentTrack.bitrateKbps} kbps` : 'Master FLAC'}
        </span>
      </div>

      {/* Live Output Signal */}
      <div className="flex items-center gap-2">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            realQuality?.isLiveNativePlayback ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
          title={realQuality?.isLiveNativePlayback ? t.liveHardwareStream : t.webAudioReady}
        />
        <span className="text-neutral-400 uppercase tracking-wider text-[10px]">
          {driverBadgeLabel}
        </span>
        <span className="text-neutral-100 font-semibold">{formatBadgeLabel}</span>
        <span className="text-neutral-600">/</span>
        <span className="text-cyan-400 font-bold">{actualRateLabel}</span>
        {realQuality &&
          realQuality.sourceSampleRateHz > 0 &&
          realQuality.actualSampleRateHz !== realQuality.sourceSampleRateHz && (
            <span className="text-[10px] text-neutral-400">
              ({t.sourceLabel}: {realQuality.sourceSampleRateLabel})
            </span>
          )}
        {realQuality?.is64BitDspActive && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-bold">
            64-BIT DSP
          </span>
        )}
      </div>

      {/* Active Output Route & Codec */}
      {routeKind === 'usbdac' ? (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 font-semibold text-[11px]">
          <Usb className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>USB DAC</span>
          <span className="text-emerald-200/80 truncate max-w-[150px]">
            · {realQuality?.deviceName || t.externalUsbDac}
          </span>
          {realQuality?.isDirectBypassActive && (
            <ShieldCheck className="w-3 h-3 text-emerald-300 shrink-0" />
          )}
        </div>
      ) : routeKind === 'bluetooth' ? (
        <div className="flex items-center gap-2">
          <span className="text-neutral-500 uppercase tracking-wider text-[10px] flex items-center gap-1">
            <Bluetooth className="w-3 h-3 text-blue-400" />
            BT
          </span>
          <span className="font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/25">
            {realQuality?.codecBadge || 'Bluetooth'}
          </span>
          <span className="text-neutral-300 truncate max-w-[180px]">
            {realQuality?.codecSpecLine || realQuality?.deviceName}
          </span>
        </div>
      ) : routeKind === 'headphones' ? (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 font-semibold text-[11px]">
          <Headphones className="w-3.5 h-3.5 shrink-0" />
          <span>{t.wiredHiFi}</span>
          <span className="text-neutral-300 truncate max-w-[140px]">
            · {realQuality?.deviceName || t.wiredHeadphones}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-neutral-800/80 border border-neutral-700 text-neutral-300 text-[11px]">
          <Speaker className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate max-w-[170px]">
            {realQuality?.deviceName || t.internalOutput}
          </span>
        </div>
      )}

      {/* Subwoofer & Dynamic Bass Level */}
      <div className="flex items-center gap-2">
        <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Subwoofer</span>
        {subConfig.enabled ? (
          <>
            <span className="text-amber-400 font-medium">{subConfig.cutoffHz} Hz</span>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-300">+{subConfig.gainDb} dB</span>
            {subConfig.dynamicBassEnabled && (
              <span className="text-[10px] text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">
                {t.bassShort}: +{subConfig.dynamicBassLevel} dB
              </span>
            )}
          </>
        ) : (
          <span className="text-neutral-500">{t.disabledLabel}</span>
        )}
      </div>

      {/* Dolby Audio Button / Readout */}
      {dolbyConfig && (
        <button
          type="button"
          onClick={onOpenDolbySettings || onOpenSettings}
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            dolbyConfig.enabled
              ? 'bg-sky-500/15 border-sky-400/35 text-sky-300 hover:bg-sky-500/25'
              : 'bg-neutral-800/60 border-neutral-700 text-neutral-400 hover:text-neutral-200'
          }`}
          title={t.dolbyTitle}
        >
          <Volume2 className="w-3 h-3 shrink-0" />
          <span>
            {t.tabDolby}: {dolbyConfig.enabled ? dolbyProfileLabel : t.offShort}
          </span>
        </button>
      )}

      {/* ViPER4Android FX Button / Readout */}
      {viperConfig && (
        <button
          type="button"
          onClick={onOpenViperSettings || onOpenSettings}
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            viperConfig.enabled
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
              : 'bg-neutral-800/60 border-neutral-700 text-neutral-400 hover:text-neutral-200'
          }`}
          title={t.viperTitle}
        >
          <Zap className="w-3 h-3 shrink-0" />
          <span>
            V4A: {viperConfig.enabled ? viperProfileLabel : t.offShort}
          </span>
        </button>
      )}

      {/* Gapless & Crossfade Badge */}
      {transitionConfig && (
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] font-semibold">
          <Layers className="w-3 h-3 text-amber-400" />
          <span>
            {transitionConfig.crossfadeEnabled && transitionConfig.smartDjEnabled
              ? `Smart DJ (${transitionConfig.djCrossfadeBars || 4} Bar)`
              : transitionConfig.crossfadeEnabled && transitionConfig.crossfadeDuration > 0
                ? `X-Fade: ${transitionConfig.crossfadeDuration.toFixed(1)}s`
                : 'Gapless (0ms)'}
          </span>
        </div>
      )}

      {/* Limiter */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-neutral-500 uppercase tracking-wider text-[10px]">Limiter</span>
          <span className={limiterEnabled ? 'text-emerald-400' : 'text-neutral-500'}>
            {limiterEnabled ? t.activeShort : t.offShort}
          </span>
        </div>
      </div>

      {/* Settings Shortcut Button */}
      {onOpenSettings && (
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 border border-amber-400/30 text-[11px] font-semibold transition-all cursor-pointer"
          title={t.openOutputSettingsTitle}
        >
          <span>⚙️ {t.outputShortBtn}</span>
        </button>
      )}
    </div>
  );
};

