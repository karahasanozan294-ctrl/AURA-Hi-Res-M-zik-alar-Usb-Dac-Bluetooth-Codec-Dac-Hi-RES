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
  AudioSignalPathMode,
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
  audioDiagnostics?: { sampleRate: number; baseLatency: number; outputLatency: number };
  playbackMode?: AudioSignalPathMode;
}

export const buildAudioSignalPath = ({
  currentTrack,
  isPlaying = false,
  hardwareSampleRate = 48000,
  audioDiagnostics,
  playbackMode = isPlaying ? 'web-audio' : 'idle',
  dacConfig,
  bluetoothConfig,
  hardwareInfo,
  nativeDirectState,
}: SignalPathDiagramProps) => {
  const isNativePath = playbackMode === 'native-direct';
  const isWindowsPath = playbackMode === 'windows-native';
  const isDspPathActive =
    isPlaying && ['web-audio', 'native-direct', 'windows-native'].includes(playbackMode);
  const outputSampleRate = isNativePath
    ? nativeDirectState?.sampleRate || hardwareSampleRate
    : isWindowsPath
      ? hardwareInfo?.nativeSampleRateHz || hardwareSampleRate
      : audioDiagnostics?.sampleRate || hardwareSampleRate;
  const outputFormat = isNativePath
    ? nativeDirectState?.pcmEncodingLabel ||
      (nativeDirectState?.pcmBits ? `${nativeDirectState.pcmBits}-Bit PCM` : 'PCM biçimi okunamıyor')
    : isWindowsPath
      ? hardwareInfo?.activeWinIsFloat
        ? 'Float32'
        : hardwareInfo?.activeWinBitsPerSample
          ? `${hardwareInfo.activeWinBitsPerSample}-Bit PCM`
          : 'Sürücü biçimi bilinmiyor'
      : playbackMode === 'web-audio'
        ? 'Float32 DSP · donanım biçimi bilinmiyor'
        : 'Çıkış biçimi belirlenmedi';

  const routeKind = isNativePath ? nativeDirectState?.activeRouteKind : undefined;
  const bluetoothConnected = routeKind
    ? routeKind === 'bluetooth'
    : Boolean(hardwareInfo?.activeBluetooth?.connected);
  const usbConnected = routeKind
    ? routeKind === 'usbdac'
    : Boolean(hardwareInfo?.activeUsbDac?.connected);
  const endpointName = isNativePath
    ? nativeDirectState?.activeDeviceName
    : isWindowsPath
      ? hardwareInfo?.activeWinDefaultName
      : bluetoothConnected
        ? hardwareInfo?.activeBluetooth?.deviceName
        : usbConnected
          ? hardwareInfo?.activeUsbDac?.deviceName
          : undefined;
  const endpointLabel = endpointName || (
    bluetoothConnected
      ? 'Bluetooth ses çıkışı'
      : usbConnected
        ? 'USB DAC'
        : playbackMode === 'web-audio'
          ? 'Sistem varsayılan ses çıkışı'
          : 'Çıkış aygıtı bekleniyor'
  );
  const driverLabel = isNativePath
    ? nativeDirectState?.activeDriver || 'Android yerel doğrudan ses sürücüsü'
    : isWindowsPath
      ? 'Windows yerel ses sürücüsü'
      : playbackMode === 'web-audio'
        ? 'Web Audio API'
        : playbackMode === 'html-fallback'
          ? 'HTML Audio (DSP bypass)'
          : 'Oynatma bekleniyor';
  const outputLabel = isPlaying
    ? `${(outputSampleRate / 1000).toFixed(1)} kHz / ${outputFormat}`
    : `Beklemede · hedef ${dacConfig?.targetSampleRate || 48000} Hz`;

  return {
    playbackMode,
    isPlaying,
    isDspPathActive,
    isNativePath,
    sourceTitle: currentTrack?.title || (isPlaying ? 'Ses kaynağı' : 'Çalma bekleniyor'),
    sourceArtist: currentTrack?.artist || 'AURA Audio Engine',
    sourceFormat: currentTrack?.format || '—',
    sourceBits: currentTrack?.bitDepth || '—',
    sourceRateLabel: currentTrack
      ? `${(currentTrack.sampleRate / 1000).toFixed(1)} kHz`
      : 'Kaynak yok',
    sourceEncodingLabel: currentTrack
      ? ['FLAC', 'ALAC', 'WAV'].includes(currentTrack.format)
        ? 'Kayıpsız kaynak'
        : 'Sıkıştırılmış kaynak'
      : 'Kaynak bekleniyor',
    driverLabel,
    bluetoothCodecLabel: isNativePath && nativeDirectState?.btConnected
      ? nativeDirectState.btCodecName || 'Bluetooth'
      : hardwareInfo?.activeBluetooth?.codecName || bluetoothConfig?.codec || 'Bluetooth',
    outputLabel,
    endpointLabel,
    bluetoothConnected,
    usbConnected,
    endpointStatusLabel: isPlaying ? 'AKTİF ÇIKIŞ' : 'BEKLEMEDE',
    outputRouteLabel: isNativePath && nativeDirectState?.isDirectBypassActive
      ? 'Donanım bypass'
      : playbackMode === 'web-audio' || playbackMode === 'html-fallback'
        ? 'İşletim sistemi miks yolu'
        : dacConfig?.hardwareBypassEnabled
          ? 'Bypass yapılandırıldı'
          : 'Standart yönlendirme',
    nativeEncodingLabel: isNativePath
      ? `${((nativeDirectState?.sampleRate || hardwareSampleRate) / 1000).toFixed(1)} kHz · ${
          nativeDirectState?.pcmEncodingLabel ||
          (nativeDirectState?.pcmBits
            ? `${nativeDirectState.pcmBits}-Bit PCM`
            : 'PCM biçimi okunamıyor')
        }`
      : '',
  };
};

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
  audioDiagnostics,
  playbackMode,
}) => {
  const signalPath = buildAudioSignalPath({
    currentTrack,
    isPlaying,
    hardwareSampleRate,
    audioDiagnostics,
    playbackMode,
    dacConfig,
    bluetoothConfig,
    hardwareInfo,
    nativeDirectState,
  });

  // 2. Active Modules State
  const isPeqActive = Boolean(signalPath.isDspPathActive && parametricEqConfig?.enabled && parametricEqConfig.bands.length > 0);
  const activePeqBandsCount = parametricEqConfig?.bands.filter((b) => b.enabled).length || 0;
  const isViperActive = Boolean(signalPath.isDspPathActive && viperConfig?.enabled);
  const isDolbyActive = Boolean(signalPath.isDspPathActive && dolbyConfig?.enabled);
  const isSubActive = Boolean(signalPath.isDspPathActive && subConfig?.enabled);
  const isEqCustomized = signalPath.isDspPathActive && eqBands.some((b) => Math.abs(b.gain) > 0.1);
  const isPreAmpActive = signalPath.isDspPathActive && (Math.abs(preAmpDb) > 0.1 || limiterEnabled);

  // 3. Driver Info
  const driverLabel = signalPath.driverLabel;
  const isBtConnected = signalPath.bluetoothConnected;
  const isUsbConnected = signalPath.usbConnected;
  const btCodec = signalPath.bluetoothCodecLabel;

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
              Kaynak dosyadan aktif DSP zinciri ve ses çıkışına canlı yönlendirme
            </p>
          </div>
        </div>

        {/* Live Pipeline Badge */}
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold border ${
              signalPath.isPlaying
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'bg-neutral-800/80 border-neutral-700 text-neutral-400'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                signalPath.isPlaying
                  ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                  : 'bg-neutral-500'
              }`}
            />
            <span>
              {signalPath.isPlaying
                ? signalPath.playbackMode === 'html-fallback'
                  ? 'DSP BYPASS · FALLBACK'
                  : 'CANLI SES AKIŞI'
                : 'HAZIR / BEKLEMEDE'}
            </span>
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
                  {signalPath.sourceTitle}{' '}
                  <span className="text-neutral-400 font-normal">· {signalPath.sourceArtist}</span>
                </span>
              </div>
            </div>

            {/* Source Spec Badge */}
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold shadow-sm">
                {signalPath.sourceFormat} ·{' '}
                {signalPath.sourceBits === '—' ? '—' : `${signalPath.sourceBits}-Bit`} /{' '}
                {signalPath.sourceRateLabel}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 font-mono text-[10px]">
                {signalPath.sourceEncodingLabel}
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
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                signalPath.isDspPathActive ? 'bg-emerald-400 animate-pulse' : 'bg-neutral-600'
              }`}
            />
          </div>

          <div className="bg-[#121215] border border-emerald-500/25 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">
                  2. DSP Motoru (Gerçek Zamanlı İşleme)
                </span>
                <span className="text-xs font-bold text-neutral-100">
                  {signalPath.playbackMode === 'web-audio'
                    ? 'Web Audio · 32-Bit Float DSP'
                    : signalPath.playbackMode === 'html-fallback'
                      ? 'HTML Audio · DSP zinciri devre dışı'
                      : signalPath.playbackMode === 'native-direct' ||
                          signalPath.playbackMode === 'windows-native'
                        ? 'Yerel ses motoru DSP'
                        : '32-Bit Float DSP · hazır'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span
                className={`px-2 py-0.5 rounded border font-bold ${
                  signalPath.isDspPathActive
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                }`}
              >
                {signalPath.isDspPathActive ? 'İşleme aktif' : 'İşleme beklemede'}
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
                {signalPath.outputLabel}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 font-mono text-[10px]">
                {signalPath.outputRouteLabel}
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
                  {signalPath.endpointLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {signalPath.isNativePath ? (
                <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-bold">
                  {signalPath.nativeEncodingLabel}
                </span>
              ) : isBtConnected ? (
                <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300 font-mono text-xs font-bold">
                  {btCodec}
                </span>
              ) : isUsbConnected ? (
                <span className="px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-bold">
                  USB Direct Class 2.0
                </span>
              ) : signalPath.playbackMode === 'web-audio' ? (
                <span className="px-2.5 py-0.5 rounded-md bg-neutral-800 border border-neutral-700 text-neutral-300 font-mono text-xs font-bold">
                  Sistem miks çıkışı
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs font-bold">
                  {signalPath.playbackMode === 'idle' ? 'Çıkış beklemede' : 'HTML Audio'}
                </span>
              )}
              <span
                className={`flex items-center gap-1 text-[11px] font-medium font-mono ${
                  signalPath.isPlaying ? 'text-emerald-400' : 'text-neutral-500'
                }`}
              >
                {signalPath.isPlaying && <CheckCircle2 className="w-3.5 h-3.5" />}
                {signalPath.endpointStatusLabel}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
