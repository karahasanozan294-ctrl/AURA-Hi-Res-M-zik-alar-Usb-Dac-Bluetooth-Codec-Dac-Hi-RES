import { AudioTrack, BluetoothCodecConfig, DacConfig } from '../types/audio';
import { AudioHardwareInfo, NativeBridge, NativePlaybackState } from './nativeBridge';
import { TranslationDict } from '../i18n/types';
import { en as fallbackEn } from '../i18n/packs/packEnTr';

export type ActiveRouteKind = 'usbdac' | 'bluetooth' | 'headphones' | 'speaker';

export interface RealAudioQualitySnapshot {
  isLiveNativePlayback: boolean;
  isNativeEnvironment: boolean;
  /** True hardware / AudioTrack / AAudio / AudioContext sample rate in Hz */
  actualSampleRateHz: number;
  actualSampleRateLabel: string;
  /** Source file sample rate in Hz */
  sourceSampleRateHz: number;
  sourceSampleRateLabel: string;
  /** True output bit depth label (e.g. '24 Bit PCM', '32 Bit PCM', 'Float32', '32 (8.24) Bit') */
  actualBitDepthLabel: string;
  /** Short bit label for compact bars (e.g. '24-Bit', '32-Bit', 'Float32') */
  actualBitDepthShort: string;
  actualBitsNumeric: number;
  /** Active output driver ('AAudio', 'AudioTrack', 'Hi-Res Direct', 'OpenSL ES', 'WebAudio DSP') */
  driverLabel: string;
  /** Active hardware route ('usbdac' | 'bluetooth' | 'headphones' | 'speaker') */
  routeKind: ActiveRouteKind;
  routeLabel: string;
  deviceName: string;
  /** Live negotiated Bluetooth codec or USB DAC badge (e.g. 'LDAC', 'aptX HD', 'AAC', 'USB DAC', '3.5mm DAC') */
  codecBadge: string;
  /** Live codec details (e.g. '24 Bit · 96 kHz · 990 kbps' or 'UAC 2.0 Bit-Perfect') */
  codecSpecLine: string;
  /** True when hardware BT codec or USB DAC info is live from Android API rather than browser fallback */
  isCodecVerifiedLive: boolean;
  /** Source file metadata */
  sourceFormat: string;
  sourceBitrateLabel: string;
  is64BitDspActive: boolean;
  isDirectBypassActive: boolean;
}

export function formatSampleRateKhz(rateHz: number): string {
  if (!rateHz || rateHz <= 0) return '48 kHz';
  if (rateHz === 44100) return '44.1 kHz';
  if (rateHz === 88200) return '88.2 kHz';
  if (rateHz === 176400) return '176.4 kHz';
  if (rateHz >= 1000) {
    const khz = rateHz / 1000;
    return Number.isInteger(khz) ? `${khz} kHz` : `${Number(khz.toFixed(1))} kHz`;
  }
  return `${rateHz} Hz`;
}

function shortenBtCodecBadge(codecName: string): string {
  const lower = (codecName || '').toLowerCase();
  if (!lower || lower === 'bağlı değil') return 'Bluetooth';
  if (lower.includes('ldac')) return 'LDAC';
  if (lower.includes('lhdc')) return 'LHDC';
  if (lower.includes('aptx lossless')) return 'aptX Lossless';
  if (lower.includes('aptx hd')) return 'aptX HD';
  if (lower.includes('aptx')) return 'aptX';
  if (lower.includes('aac')) return 'AAC';
  if (lower.includes('sbc')) return 'SBC';
  if (lower.includes('lc3')) return 'LC3 LE';
  if (lower.includes('opus')) return 'Opus';
  if (lower.includes('a2dp')) return 'BT A2DP';
  return codecName;
}

export function resolveRealAudioQuality(params: {
  currentTrack: AudioTrack | null;
  dacConfig: DacConfig;
  bluetoothConfig?: BluetoothCodecConfig;
  nativeDirect: NativePlaybackState | null;
  hardwareInfo: AudioHardwareInfo | null;
  hardwareSampleRate: number;
  isPlaying?: boolean;
  t?: TranslationDict;
}): RealAudioQualitySnapshot {
  const {
    currentTrack,
    dacConfig,
    nativeDirect,
    hardwareInfo,
    hardwareSampleRate,
    t = fallbackEn,
  } = params;

  const isNativeEnv = hardwareInfo?.isNativeApk ?? NativeBridge.isNativeApk();
  const isWinExe = hardwareInfo?.isWindowsExe ?? NativeBridge.isWindowsExe();
  const isLiveNative = !!nativeDirect?.active;

  // 1. Resolve Real Sample Rate (Hz)
  const sourceSampleRateHz =
    nativeDirect?.sourceSampleRate && nativeDirect.sourceSampleRate > 0
      ? nativeDirect.sourceSampleRate
      : currentTrack?.sampleRate || 48000;

  let actualSampleRateHz = hardwareSampleRate > 0 ? hardwareSampleRate : 48000;
  if (isLiveNative && nativeDirect?.sampleRate && nativeDirect.sampleRate > 0) {
    actualSampleRateHz = nativeDirect.sampleRate;
  } else if ((isNativeEnv || isWinExe) && hardwareInfo?.nativeSampleRateHz && hardwareInfo.nativeSampleRateHz > 0) {
    actualSampleRateHz = hardwareInfo.nativeSampleRateHz;
  }

  // 2. Resolve Real Bit Depth & Sample Format
  let actualBitsNumeric = 32;
  let actualBitDepthLabel = '32-Bit Float (Web DSP)';
  let actualBitDepthShort = 'Float32';

  if (isLiveNative && nativeDirect) {
    actualBitsNumeric = nativeDirect.pcmBits || 24;
    const enc = nativeDirect.pcmEncodingLabel || `PCM ${actualBitsNumeric}-Bit`;
    if (enc.includes('Float')) {
      actualBitDepthLabel = 'Float32 (32-Bit)';
      actualBitDepthShort = 'Float32';
      actualBitsNumeric = 32;
    } else if (enc.includes('8.24')) {
      actualBitDepthLabel = '32 (8.24) Bit';
      actualBitDepthShort = '32(8.24)';
      actualBitsNumeric = 32;
    } else {
      actualBitDepthLabel = `${actualBitsNumeric}-Bit PCM`;
      actualBitDepthShort = `${actualBitsNumeric}-Bit`;
    }
  } else if (isNativeEnv) {
    // Native APK idle state: show configured output format until playback opens hardware stream
    const fmtMode = dacConfig.sampleFormatMode || 'auto';
    if (fmtMode === 'float32') {
      actualBitsNumeric = 32;
      actualBitDepthLabel = `Float32 (${t.readyLabel})`;
      actualBitDepthShort = 'Float32';
    } else if (fmtMode === '32_8_24') {
      actualBitsNumeric = 32;
      actualBitDepthLabel = '32 (8.24) Bit';
      actualBitDepthShort = '32(8.24)';
    } else if (fmtMode === '32') {
      actualBitsNumeric = 32;
      actualBitDepthLabel = '32-Bit PCM';
      actualBitDepthShort = '32-Bit';
    } else if (fmtMode === '24') {
      actualBitsNumeric = 24;
      actualBitDepthLabel = '24-Bit PCM';
      actualBitDepthShort = '24-Bit';
    } else if (fmtMode === '16') {
      actualBitsNumeric = 16;
      actualBitDepthLabel = '16-Bit PCM';
      actualBitDepthShort = '16-Bit';
    } else {
      const target = Number(dacConfig.bitDepth) || 24;
      actualBitsNumeric = target;
      actualBitDepthLabel = `${target}-Bit PCM`;
      actualBitDepthShort = `${target}-Bit`;
    }
  } else if (isWinExe) {
    const winBits = hardwareInfo?.activeWinBitsPerSample;
    const winFloat = hardwareInfo?.activeWinIsFloat;
    if (winFloat) {
      actualBitsNumeric = winBits && winBits > 0 ? winBits : 32;
      actualBitDepthLabel = `${actualBitsNumeric}-Bit Float (WASAPI)`;
      actualBitDepthShort = 'Float32';
    } else if (winBits && winBits > 0) {
      actualBitsNumeric = winBits;
      actualBitDepthLabel = `${winBits}-Bit PCM (WASAPI)`;
      actualBitDepthShort = `${winBits}-Bit`;
    } else {
      actualBitsNumeric = 32;
      actualBitDepthLabel = '32-Bit Float (WASAPI)';
      actualBitDepthShort = 'Float32';
    }
  } else {
    // Web Browser: Web Audio API mixes & outputs IEEE Float32 at AudioContext.sampleRate
    actualBitsNumeric = 32;
    actualBitDepthLabel = '32-Bit Float (WebAudio)';
    actualBitDepthShort = 'Float32';
  }

  // 3. Resolve Active Output Driver
  let driverLabel = isWinExe ? 'WASAPI DSP' : 'WebAudio DSP';
  if (isLiveNative && nativeDirect?.activeDriver) {
    driverLabel = nativeDirect.activeDriver;
  } else if (isNativeEnv) {
    driverLabel =
      dacConfig.outputDriver === 'aaudio'
        ? 'AAudio'
        : dacConfig.outputDriver === 'opensles'
          ? 'OpenSL ES'
          : dacConfig.outputDriver === 'hires'
            ? 'Hi-Res Direct'
            : 'AudioTrack';
  }

  // 4. Resolve Real Output Route & Active Codec (USB DAC vs Bluetooth Codec vs 3.5mm Wired vs Speaker)
  const btLiveConnected = !!(nativeDirect?.btConnected || hardwareInfo?.activeBluetooth?.connected);
  const usbLiveConnected = !!(nativeDirect?.usbConnected || hardwareInfo?.activeUsbDac?.connected);
  const webBtDevice = !isNativeEnv
    ? hardwareInfo?.outputDevices?.find((d) => d.type.toLowerCase().includes('bluetooth'))
    : undefined;
  const webUsbDevice = !isNativeEnv
    ? hardwareInfo?.outputDevices?.find((d) => d.type.toLowerCase().includes('usb'))
    : undefined;
  const wiredDevice = hardwareInfo?.outputDevices?.find(
    (d) =>
      d.type.toLowerCase().includes('kablolu') ||
      d.type.toLowerCase().includes('3.5mm') ||
      d.type.toLowerCase().includes('wired')
  );

  let routeKind: ActiveRouteKind = 'speaker';
  if (nativeDirect?.active && nativeDirect.activeRouteKind) {
    routeKind = nativeDirect.activeRouteKind;
  } else if (usbLiveConnected || webUsbDevice) {
    routeKind = 'usbdac';
  } else if (btLiveConnected || webBtDevice) {
    routeKind = 'bluetooth';
  } else if (wiredDevice) {
    routeKind = 'headphones';
  }

  let routeLabel = isNativeEnv
    ? t.internalSpeaker
    : isWinExe
      ? t.winAudioOutput
      : t.systemOutput;
  let deviceName = nativeDirect?.activeDeviceName || hardwareInfo?.deviceModel || t.internalOutput;
  let codecBadge = isNativeEnv ? t.internalDacLabel : isWinExe ? 'WASAPI DSP' : 'WebAudio 32f';
  let codecSpecLine = `${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitDepthShort}`;
  let isCodecVerifiedLive = isNativeEnv || isLiveNative;

  if (routeKind === 'usbdac') {
    routeLabel = 'USB DAC';
    deviceName =
      nativeDirect?.usbDeviceName ||
      hardwareInfo?.activeUsbDac?.deviceName ||
      webUsbDevice?.name ||
      nativeDirect?.activeDeviceName ||
      t.externalUsbDac;
    codecBadge = 'USB DAC';
    const usbMaxSr = hardwareInfo?.activeUsbDac?.maxSampleRateHz;
    const usbMaxBits = hardwareInfo?.activeUsbDac?.maxBits;
    if (usbMaxSr && usbMaxSr > 0) {
      codecSpecLine = `${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitsNumeric}-Bit (Max ${formatSampleRateKhz(usbMaxSr)}/${usbMaxBits || 32}b)`;
    } else {
      codecSpecLine = `${isWinExe ? 'WASAPI USB' : 'UAC 2.0'} · ${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitDepthShort}`;
    }
    isCodecVerifiedLive = !!hardwareInfo?.activeUsbDac?.connected || !!nativeDirect?.usbConnected;
  } else if (routeKind === 'bluetooth') {
    routeLabel = 'Bluetooth';
    const rawBtCodec =
      (nativeDirect?.btCodecName && nativeDirect.btCodecName.trim()) ||
      (hardwareInfo?.activeBluetooth?.connected && hardwareInfo.activeBluetooth.codecName) ||
      '';
    const btSr =
      nativeDirect?.btSampleRateHz ||
      hardwareInfo?.activeBluetooth?.sampleRateHz ||
      0;
    const btBits =
      nativeDirect?.btBitsPerSample ||
      hardwareInfo?.activeBluetooth?.bitsPerSample ||
      0;
    const btBitrate =
      nativeDirect?.btBitrateLabel ||
      hardwareInfo?.activeBluetooth?.bitrateLabel ||
      '';

    deviceName =
      nativeDirect?.btDeviceName ||
      hardwareInfo?.activeBluetooth?.deviceName ||
      webBtDevice?.name ||
      t.btAudioDevice;

    const btVerifiedExplicit =
      typeof nativeDirect?.btCodecVerified === 'boolean'
        ? nativeDirect.btCodecVerified
        : hardwareInfo?.activeBluetooth?.codecVerified;
    const btCodecVerified =
      btVerifiedExplicit !== undefined
        ? btVerifiedExplicit
        : !!rawBtCodec && rawBtCodec !== 'Bluetooth A2DP';

    if (isNativeEnv && rawBtCodec) {
      codecBadge = shortenBtCodecBadge(rawBtCodec);
      if (btCodecVerified) {
        const specParts: string[] = [];
        if (btBits > 0) specParts.push(`${btBits} Bit`);
        if (btSr > 0) specParts.push(formatSampleRateKhz(btSr));
        if (btBitrate) specParts.push(btBitrate.replace(/\s*\([^)]*\)/g, '').trim());
        codecSpecLine =
          specParts.length > 0
            ? specParts.join(' · ')
            : `${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitDepthShort}`;
        isCodecVerifiedLive = true;
      } else {
        const permMissing = NativeBridge.getPermissionStatus().bluetoothGranted === false;
        const rateLabel = btSr > 0 ? formatSampleRateKhz(btSr) : formatSampleRateKhz(actualSampleRateHz);
        const rawDiag = hardwareInfo?.activeBluetooth?.diagnosticNote || btBitrate || '';
        const privBlocked =
          !!(nativeDirect?.btPrivilegedBlocked || hardwareInfo?.activeBluetooth?.privilegedBlocked) ||
          /securityexception|privileged/i.test(rawDiag);

        if (!permMissing && privBlocked) {
          const upperDev = deviceName.toUpperCase();
          if (upperDev.includes('LDAC')) codecBadge = 'LDAC (A2DP)';
          else if (upperDev.includes('LHDC')) codecBadge = 'LHDC (A2DP)';
          else if (upperDev.includes('APTX')) codecBadge = 'aptX (A2DP)';
          else if ((btSr || actualSampleRateHz) >= 88200) codecBadge = 'BT Hi-Res';
          else codecBadge = 'BT A2DP';
        }

        const cleanDiag = /securityexception|privileged/i.test(rawDiag)
          ? t.systemProtectedA2dp
          : rawDiag || t.systemProtectedA2dp;

        const bitOrReason =
          btBits >= 24
            ? `${btBits} Bit`
            : permMissing
              ? t.btPermissionRequired
              : privBlocked
                ? t.systemProtectedSetting
                : cleanDiag;
        codecSpecLine = `${rateLabel} · ${bitOrReason}`;
        isCodecVerifiedLive = false;
      }
    } else if (isWinExe) {
      codecBadge = rawBtCodec ? shortenBtCodecBadge(rawBtCodec) : 'BT A2DP';
      const specParts: string[] = [];
      const effBits = btBits > 0 ? btBits : actualBitsNumeric;
      const effSr = btSr > 0 ? btSr : actualSampleRateHz;
      if (effBits > 0) specParts.push(`${effBits}-Bit`);
      if (effSr > 0) specParts.push(formatSampleRateKhz(effSr));
      if (btBitrate) specParts.push(btBitrate);
      codecSpecLine =
        specParts.length > 0
          ? specParts.join(' · ')
          : `${deviceName} · Windows WASAPI A2DP`;
      isCodecVerifiedLive = !!rawBtCodec && btCodecVerified;
    } else {
      // Browser Chromium cannot expose negotiated A2DP codec via Web APIs
      codecBadge = 'BT (Web)';
      codecSpecLine = `${deviceName} · ${t.webBtStream}`;
      isCodecVerifiedLive = false;
    }
  } else if (routeKind === 'headphones') {
    routeLabel = t.wiredHiFi;
    deviceName =
      nativeDirect?.activeDeviceName ||
      hardwareInfo?.activeWinDefaultName ||
      wiredDevice?.name ||
      t.wiredHeadphones;
    codecBadge = isWinExe ? 'WASAPI Hi-Fi' : '3.5mm Hi-Fi';
    codecSpecLine = `${isWinExe ? 'WASAPI Hi-Fi' : 'Analog DAC'} · ${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitDepthShort}`;
  } else {
    routeLabel = isNativeEnv ? t.internalSpeaker : isWinExe ? t.winAudioOutput : t.webOutputLabel;
    const firstActiveWeb = hardwareInfo?.outputDevices?.find((d) => d.isActive) || hardwareInfo?.outputDevices?.[0];
    deviceName = isNativeEnv
      ? nativeDirect?.activeDeviceName || `${hardwareInfo?.deviceManufacturer || ''} ${hardwareInfo?.deviceModel || t.internalSpeaker}`.trim()
      : (isWinExe && hardwareInfo?.activeWinDefaultName) ||
        firstActiveWeb?.name ||
        (isWinExe ? 'Windows WASAPI DAC' : t.browserAudioOutput);
    codecBadge = isNativeEnv ? driverLabel : isWinExe ? 'WASAPI' : 'WebAudio DSP';
    codecSpecLine = `${formatSampleRateKhz(actualSampleRateHz)} · ${actualBitDepthShort}`;
  }

  const is64BitDspActive = isLiveNative
    ? nativeDirect?.pipeline64Active !== false
    : isNativeEnv
      ? dacConfig.pipeline64Bit !== 'disabled'
      : false; // WebAudio uses 32-bit float graph

  return {
    isLiveNativePlayback: isLiveNative,
    isNativeEnvironment: isNativeEnv,
    actualSampleRateHz,
    actualSampleRateLabel: formatSampleRateKhz(actualSampleRateHz),
    sourceSampleRateHz,
    sourceSampleRateLabel: formatSampleRateKhz(sourceSampleRateHz),
    actualBitDepthLabel,
    actualBitDepthShort,
    actualBitsNumeric,
    driverLabel,
    routeKind,
    routeLabel,
    deviceName,
    codecBadge,
    codecSpecLine,
    isCodecVerifiedLive,
    sourceFormat: currentTrack?.format || 'FLAC',
    sourceBitrateLabel: currentTrack?.bitrateKbps ? `${currentTrack.bitrateKbps} kbps` : 'Lossless',
    is64BitDspActive,
    isDirectBypassActive: nativeDirect?.isDirectBypassActive ?? dacConfig.hardwareBypassEnabled,
  };
}
