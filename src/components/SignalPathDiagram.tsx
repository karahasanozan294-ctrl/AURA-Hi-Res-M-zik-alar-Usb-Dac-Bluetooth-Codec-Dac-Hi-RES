import React from 'react';
import {
  Activity,
  Disc3,
  Cpu,
  Sliders,
  Radio,
  Usb,
  Headphones,
  CheckCircle2,
  Layers,
  Sparkles,
  Shield,
  Volume2,
} from 'lucide-react';
import {
  AudioTrack,
  BluetoothCodecConfig,
  DacConfig,
  DolbyAudioConfig,
  EqualizerBand,
  ParametricEqConfig,
  SubwooferConfig,
  ViperConfig,
} from '../types/audio';
import { AudioHardwareInfo, NativePlaybackState } from '../utils/nativeBridge';

interface SignalPathDiagramProps {
  currentTrack?: AudioTrack | null;
  isPlaying?: boolean;
  preAmpDb?: number;
  limiterEnabled?: boolean;
  parametricEqConfig?: ParametricEqConfig;
  eqBands?: EqualizerBand[];
  viperConfig?: ViperConfig;
  dolbyConfig?: DolbyAudioConfig;
  subConfig?: SubwooferConfig;
  dacConfig?: DacConfig;
  bluetoothConfig?: BluetoothCodecConfig;
  hardwareInfo?: AudioHardwareInfo | null;
  hardwareSampleRate?: number;
  nativeDirectState?: NativePlaybackState | null;
}

export const SignalPathDiagram: React.FC<SignalPathDiagramProps> = ({
  currentTrack,
  isPlaying = false,
  preAmpDb = 0,
  limiterEnabled = true,
  parametricEqConfig,
  eqBands = [],
  viperConfig,
  dolbyConfig,
  subConfig,
  dacConfig,
  bluetoothConfig,
  hardwareInfo,
  hardwareSampleRate = 48000,
  nativeDirectState,
}) => {
  // 1. Source Track Metadata
  const sourceFormat = currentTrack?.format || 'FLAC';
  const sourceBits = currentTrack?.bitDepth || (dacConfig?.bitDepth ? `${dacConfig.bitDepth}` : '24');
  const sourceRateHz = currentTrack?.sampleRate || hardwareSampleRate || 96000;
  const sourceRateKhz = (sourceRateHz / 1000).toFixed(1);
  const sourceTitle = currentTrack?.title || 'Hi-Res Çalma Sırası';
  const sourceArtist = currentTrack?.artist || 'AURA Audio Engine';

  // 2. Active Modules State
  const isPeqActive = Boolean(parametricEqConfig?.enabled && parametricEqConfig.bands.length > 0);
  const activePeqBandsCount = parametricEqConfig?.bands.filter((b) => b.enabled).length || 0;
  const isViperActive = Boolean(viperConfig?.enabled);
  const isDolbyActive = Boolean(dolbyConfig?.enabled);
  const isSubActive = Boolean(subConfig?.enabled);
  const isEqCustomized = eqBands.some((b) => Math.abs(b.gain) > 0.1);
  const isPreAmpActive = Math.abs(preAmpDb) > 0.1 || limiterEnabled;

  // 3. Driver Info
  const selectedDriver = dacConfig?.outputDriver || 'audiotrack';
  const driverLabel =
    selectedDriver === 'hires'
      ? 'Hi-Res Direct Driver (Bypass)'
      : selectedDriver === 'aaudio'
        ? 'AAudio Low-Latency'
        : selectedDriver === 'opensles'
          ? 'OpenSL ES C++ NDK'
          : 'AudioTrack Direct Native';

  // 4. Output Endpoint
  const isBtConnected = Boolean(hardwareInfo?.activeBluetooth?.connected);
  const btName = hardwareInfo?.activeBluetooth?.deviceName || 'Bluetooth Kulaklık';
  const btCodec = hardwareInfo?.activeBluetooth?.codecName || bluetoothConfig?.codec || 'LDAC';
  const isUsbConnected = Boolean(hardwareInfo?.activeUsbDac?.connected);
  const usbName = hardwareInfo?.activeUsbDac?.deviceName || 'USB Audio Class 2.0 DAC';

  return (
    <div className="bg-gradient-to-b from-[#18181c] via-[#141417] to-[#18181c] border border-amber-500/30 rounded-2xl p-4 sm:p-5 shadow-2xl flex flex-col gap-4 text-neutral-200">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-100 uppercase tracking-wider flex items-center gap-2">
              <span>24-Bit / Hi-Res Ses Yolu Şeması</span>
              <span className="text-[10px] font-mono font-normal text-amber-400/90 lowercase tracking-normal">
                (Signal Path Diagram)
              </span>
            </h3>
            <p className="text-xs text-neutral-400">
              Kayıpsız kaynaktan 32-bit DSP ve donanım çıkışına canlı sinyal akış şeması
            </p>
          </div>
        </div>

        {/* Live Pipeline Badge */}
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border ${
              isPlaying
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'bg-neutral-800/80 border-neutral-700 text-neutral-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isPlaying
                  ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                  : 'bg-neutral-500'
              }`}
            />
            <span>{isPlaying ? 'CANLI SES AKIŞI' : 'HAZIR / BEKLEMEDE'}</span>
          </div>
        </div>
      </div>

      {/* Vertical Interactive Signal Path */}
      <div className="relative flex flex-col gap-3 pt-1">
        {/* Continuous Flow Guide Line */}
        <div className="absolute left-[21px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-amber-500/60 via-emerald-500/60 to-cyan-500/60 border-l border-neutral-700 pointer-events-none" />

        {/* ========================================================= */}
        {/* STEP 1: KAYNAK SES DOSYASI (SOURCE STAGE)                 */}
        {/* ========================================================= */}
        <div className="relative pl-10 flex flex-col gap-1">
          {/* LED Dot */}
          <div className="absolute left-3.5 top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-neutral-900 border-2 border-amber-400 flex items-center justify-center shadow-[0_0_10px_rgba(245,158,11,0.5)]">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          </div>

          <div className="bg-[#121215] border border-amber-500/25 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Disc3 className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="text-[10px] font-mono uppercase text-amber-400/90 font-bold block">
                  1. Giriş Kaynağı (Source Audio)
                </span>
                <span className="text-xs font-bold text-neutral-100">
                  {sourceTitle} <span className="text-neutral-400 font-normal">· {sourceArtist}</span>
                </span>
              </div>
            </div>

            {/* Source Spec Badge */}
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold shadow-sm">
                {sourceFormat} · {sourceBits}-Bit / {sourceRateKhz} kHz
              </span>
              <span className="px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 font-mono text-[10px]">
                Kayıpsız PCM
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* STEP 2: 32-BIT FLOATING POINT DSP MOTORU (DSP CORE)      */}
        {/* ========================================================= */}
        <div className="relative pl-10 flex flex-col gap-1">
          {/* LED Dot */}
          <div className="absolute left-3.5 top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-neutral-900 border-2 border-emerald-400 flex items-center justify-center shadow-[0_0_10px_rgba(16,185,129,0.5)]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>

          <div className="bg-[#121215] border border-emerald-500/25 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">
                  2. Çift Duyarlıklı DSP Motoru (DSP Pipeline)
                </span>
                <span className="text-xs font-bold text-neutral-100">
                  32-Bit Floating Point Audio Processing
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                Faz Doğrusal (Linear Phase)
              </span>
              <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-400">
                0.0001% THD+N
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* STEP 3: AKTİF DSP MODÜLLERİ (PROCESSING BLOCKS)          */}
        {/* ========================================================= */}
        <div className="relative pl-10 flex flex-col gap-2">
          {/* LED Dot */}
          <div className="absolute left-3.5 top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-neutral-900 border-2 border-purple-400 flex items-center justify-center shadow-[0_0_10px_rgba(168,85,247,0.5)]">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
          </div>

          <div className="bg-[#101013] border border-purple-500/25 rounded-xl p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-purple-400 font-bold flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                3. Akustik İyileştirme & EQ Zinciri (Active DSP Blocks)
              </span>
              <span className="text-[10px] font-mono text-neutral-400">
                Gerçek Zamanlı Filtreleme
              </span>
            </div>

            {/* Modular Blocks Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-0.5">
              {/* ReplayGain / Pre-Amp & Limiter */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isPreAmpActive
                    ? 'bg-neutral-900/90 border-cyan-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Volume2 className="w-3 h-3 text-cyan-400" />
                    Ön Kazanç / Limiter
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPreAmpActive
                        ? 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300">
                  {preAmpDb >= 0 ? `+${preAmpDb}` : preAmpDb} dB Ön Kazanç
                  {limiterEnabled ? ' · Brickwall Limiter' : ' · Limiter Kapalı'}
                </span>
              </div>

              {/* Parametrik Ekolayzer (PEQ / AutoEQ) */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isPeqActive
                    ? 'bg-neutral-900/90 border-amber-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Sliders className="w-3 h-3 text-amber-400" />
                    Parametrik EQ (PEQ)
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isPeqActive
                        ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300 truncate">
                  {isPeqActive
                    ? `${parametricEqConfig?.selectedProfileId || 'Özel'} (${activePeqBandsCount} Bant)`
                    : 'Devre Dışı (Bypass)'}
                </span>
              </div>

              {/* 10-Band EQ */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isEqCustomized
                    ? 'bg-neutral-900/90 border-emerald-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Sliders className="w-3 h-3 text-emerald-400" />
                    10-Bant Stüdyo EQ
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isEqCustomized
                        ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300">
                  {isEqCustomized ? '±12 dB Eğri Aktif' : 'Düz / Flat (Bypass)'}
                </span>
              </div>

              {/* ViPER4Android FX */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isViperActive
                    ? 'bg-neutral-900/90 border-purple-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-purple-400" />
                    ViPER4Android FX
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isViperActive
                        ? 'bg-purple-400 shadow-[0_0_6px_rgba(192,132,252,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300 truncate">
                  {isViperActive
                    ? `${(viperConfig?.profile || 'Aktif').toUpperCase()} · Dinamik Bas ${
                        viperConfig?.viperDynamicBassGainDb || 0
                      }dB`
                    : 'Devre Dışı (Bypass)'}
                </span>
              </div>

              {/* Dolby Audio */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isDolbyActive
                    ? 'bg-neutral-900/90 border-blue-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Shield className="w-3 h-3 text-blue-400" />
                    Dolby Audio Akustik
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isDolbyActive
                        ? 'bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300 truncate">
                  {isDolbyActive
                    ? `${(dolbyConfig?.profile || 'Aktif').toUpperCase()} · Surround %${
                        dolbyConfig?.surroundVirtualizer || 0
                      }`
                    : 'Devre Dışı (Bypass)'}
                </span>
              </div>

              {/* Subwoofer Bass */}
              <div
                className={`p-2.5 rounded-lg border flex flex-col gap-1 transition-all ${
                  isSubActive
                    ? 'bg-neutral-900/90 border-rose-500/40 text-neutral-100 shadow-sm'
                    : 'bg-neutral-950/40 border-neutral-800/80 text-neutral-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold flex items-center gap-1">
                    <Activity className="w-3 h-3 text-rose-400" />
                    Subwoofer & Bas
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isSubActive
                        ? 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.8)]'
                        : 'bg-neutral-600'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono text-neutral-300 truncate">
                  {isSubActive
                    ? `Crossover: ${subConfig?.cutoffHz || 80} Hz · +${subConfig?.gainDb || 0} dB`
                    : 'Devre Dışı (Bypass)'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* STEP 4: ÇIKIŞ SÜRÜCÜSÜ (OUTPUT DRIVER STAGE)              */}
        {/* ========================================================= */}
        <div className="relative pl-10 flex flex-col gap-1">
          {/* LED Dot */}
          <div className="absolute left-3.5 top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-neutral-900 border-2 border-cyan-400 flex items-center justify-center shadow-[0_0_10px_rgba(34,211,238,0.5)]">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          </div>

          <div className="bg-[#121215] border border-cyan-500/25 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
              <div>
                <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold block">
                  4. Ses Çıkış Sürücüsü (Audio Driver)
                </span>
                <span className="text-xs font-bold text-neutral-100">{driverLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-bold">
                {nativeDirectState?.active
                  ? `${(nativeDirectState.sampleRate / 1000).toFixed(1)} kHz / ${
                      nativeDirectState.pcmEncodingLabel || `${nativeDirectState.pcmBits}-Bit PCM`
                    }`
                  : `${(hardwareSampleRate / 1000).toFixed(1)} kHz / 24-Bit`}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 font-mono text-[10px]">
                {dacConfig?.hardwareBypassEnabled ? 'Bypass Direct' : 'Düşük Gecikme'}
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* STEP 5: İLETİM HATTI & SON UÇ NOKTA (FINAL ENDPOINT)     */}
        {/* ========================================================= */}
        <div className="relative pl-10 flex flex-col gap-1">
          {/* LED Dot */}
          <div className="absolute left-3.5 top-2 -translate-x-1/2 w-4 h-4 rounded-full bg-neutral-900 border-2 border-emerald-400 flex items-center justify-center shadow-[0_0_10px_rgba(52,211,153,0.5)]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          </div>

          <div className="bg-[#121215] border border-emerald-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isBtConnected ? (
                <Radio className="w-4 h-4 text-blue-400 shrink-0" />
              ) : isUsbConnected ? (
                <Usb className="w-4 h-4 text-cyan-400 shrink-0" />
              ) : (
                <Headphones className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">
                  5. Fiziksel Çıkış Uç Noktası (Endpoint)
                </span>
                <span className="text-xs font-bold text-neutral-100">
                  {isBtConnected
                    ? `${btName} (Bluetooth)`
                    : isUsbConnected
                      ? `${usbName} (USB Audio)`
                      : 'Dahili Hi-Fi DAC & 3.5mm / Type-C Doğrudan Çıkış'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {isBtConnected ? (
                <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300 font-mono text-xs font-bold">
                  {btCodec} Lossless
                </span>
              ) : isUsbConnected ? (
                <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-bold">
                  USB Direct Class 2.0
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold">
                  Bit-Perfect Direct
                </span>
              )}
              <span className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Aktif
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
