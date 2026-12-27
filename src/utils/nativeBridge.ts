import { AudioFormat, AudioTrack, BitDepth } from '../types/audio';
import {
  classifyVideoResolution,
  detectVideoFormat,
  VideoItem,
} from '../types/video';
import { parseLrcLyrics } from './lyricsParser';
import { normalizeSongKey } from './folderScanner';
import { DetectedVideoAudioInfo } from './videoAudioInspector';

export interface AudioOutputDeviceInfo {
  id: number | string;
  name: string;
  type: string;
  sampleRates: number[];
  encodings: string[];
  channels: number[];
  isActive?: boolean;
}

export interface ActiveBluetoothInfo {
  connected: boolean;
  deviceName: string;
  codecName: string;
  sampleRateHz: number;
  bitsPerSample: number;
  bitrateLabel: string;
  codecVerified?: boolean;
  privilegedBlocked?: boolean;
  diagnosticNote?: string;
}

export interface ActiveUsbDacInfo {
  connected: boolean;
  deviceName: string;
  maxSampleRateHz: number;
  maxBits: number;
  isDirectRoutingActive: boolean;
}

export interface AudioHardwareInfo {
  isNativeApk: boolean;
  isWindowsExe?: boolean;
  deviceManufacturer: string;
  deviceModel: string;
  osVersion: string;
  nativeSampleRateHz: number;
  framesPerBuffer: number;
  estimatedLatencyMs: number;
  maxChannels: number;
  supportsHiRes24Bit: boolean;
  supportsDirectUsbDac: boolean;
  supportsBluetoothLdac: boolean;
  activeBluetooth?: ActiveBluetoothInfo;
  activeUsbDac?: ActiveUsbDacInfo;
  outputDevices: AudioOutputDeviceInfo[];
  rawNotes?: string;
  activeWinDefaultId?: string;
  activeWinDefaultName?: string;
  activeWinBitsPerSample?: number;
  activeWinIsFloat?: boolean;
}

export interface NativePermissionStatus {
  isNativeApk: boolean;
  isWindowsExe?: boolean;
  notificationsGranted: boolean;
  storageGranted: boolean;
  bluetoothGranted?: boolean;
  notificationApiSupported: boolean;
}

export interface NativePlaybackState {
  active: boolean;
  isPlaying: boolean;
  ended: boolean;
  currentTime: number;
  duration: number;
  sampleRate: number;
  sourceSampleRate?: number;
  channelCount: number;
  pcmBits: number;
  pcmEncodingLabel?: string;
  activeDriver?: string;
  selectedFormatLabel?: string;
  usedFormatLabel?: string;
  outputFormatLabel?: string;
  pipeline64Active?: boolean;
  activeDeviceName: string;
  activeDeviceType: string;
  activeRouteKind?: 'usbdac' | 'bluetooth' | 'headphones' | 'speaker';
  usbConnected?: boolean;
  usbDeviceName?: string;
  btConnected?: boolean;
  btDeviceName?: string;
  btCodecName?: string;
  btSampleRateHz?: number;
  btBitsPerSample?: number;
  btBitrateLabel?: string;
  btCodecVerified?: boolean;
  btPrivilegedBlocked?: boolean;
  isDirectBypassActive: boolean;
  dsdActive?: boolean;
  dsdFormatLabel?: string;
  dsdDopLocked?: boolean;
}

export interface NativeMeterTelemetry {
  leftRms: number;
  rightRms: number;
  leftPeak: number;
  rightPeak: number;
  subEnergy: number;
  limiterGrDb?: number;
  drDb?: number;
  lufs?: number;
  spectrum: number[];
}

export interface NativeDspConfig {
  subEnabled: boolean;
  subGainDb: number;
  cutoffHz: number;
  resonanceQ: number;
  phaseInvert: boolean;
  dynamicBassEnabled: boolean;
  dynamicBassLevel: number;
  dynamicBassPunch: number;
  dynamicThresholdDb: number;
  preAmpDb: number;
  limiterEnabled: boolean;
  targetBitDepth?: number;
  outputDriver?: string;
  sampleFormatMode?: string;
  sampleRateMode?: string;
  targetSampleRate?: number;
  pipeline64Bit?: string;
  dsdMode?: string;
  audioDuckingEnabled?: boolean;
  audioDuckingLevelPct?: number;
  crossfeedMode?: string;
  ditherEnabled?: boolean;
  noiseShapingEnabled?: boolean;
  sincResamplerEnabled?: boolean;
  midSideEnabled?: boolean;
  midGainDb?: number;
  sideGainDb?: number;
  eqGains: number[];
  dolbyEnabled?: boolean;
  dolbyProfile?: string;
  dolbySurroundVirtualizer?: number;
  dolbyDialogueEnhancer?: number;
  dolbyBassEnhancer?: number;
  dolbyVolumeLeveler?: boolean;
  dolbyIntelligentEq?: boolean;
  viperEnabled?: boolean;
  viperProfile?: string;
  viperConvolverEnabled?: boolean;
  viperConvolverPreset?: string;
  viperConvolverMix?: number;
  viperBassEnabled?: boolean;
  viperBassMode?: string;
  viperBassFreqHz?: number;
  viperBassGainDb?: number;
  viperClarityEnabled?: boolean;
  viperClarityMode?: string;
  viperClarityGainDb?: number;
  viperFieldSurroundEnabled?: boolean;
  viperFieldSurroundDepth?: number;
  viperFieldSurroundMidImage?: number;
  viperDiffSurroundEnabled?: boolean;
  viperDiffDelayMs?: number;
  viperDynamicSystemEnabled?: boolean;
  viperDynamicSystemStrength?: number;
  viperTubeSimulatorEnabled?: boolean;
  viperCureTechEnabled?: boolean;
  viperDynamicBassEnabled?: boolean;
  viperDynamicBassGainDb?: number;
  viperDynamicBassPunch?: number;
  viperDynamicBassCutoffHz?: number;
}

export interface DeviceMusicFolderInfo {
  path: string;
  name: string;
  displayPath: string;
  audioCount: number;
  lrcCount: number;
}

export interface DeviceStorageRootInfo {
  path: string;
  name: string;
}

export interface DirectoryChildInfo {
  path: string;
  name: string;
  hasSubdirs: boolean;
  directAudioCount: number;
}

export interface DirectoryBrowseResult {
  permissionDenied: boolean;
  path: string;
  parentPath: string;
  currentAudioCount: number;
  directories: DirectoryChildInfo[];
}

interface AuraSubNativeInterface {
  getPermissionStatus(): string;
  requestAllPermissions(): void;
  requestNotificationPermission(): void;
  requestStoragePermission(): void;
  isBatteryOptimizationIgnored?(): boolean;
  requestIgnoreBatteryOptimization?(): void;
  getAudioHardwareInfo(): string;
  scanInternalMusic(): string;
  listDeviceMusicFolders?(): string;
  listDirectoryChildren?(dirPath: string): string;
  scanSpecificFolders?(folderPathsJson: string, includeSubfolders: boolean): string;
  readLyricText(filePath: string): string;
  showPlaybackNotification(title: string, artist: string, audioSpec: string, isPlaying: boolean): void;
  showMediaNotification?(
    title: string,
    artist: string,
    audioSpec: string,
    isPlaying: boolean,
    durationMs: number,
    positionMs: number,
    coverUrl: string
  ): void;
  updatePlaybackPosition?(positionMs: number, durationMs: number, isPlaying: boolean): void;
  updateWidgetState?(
    title: string,
    artist: string,
    isPlaying: boolean,
    coverUrl?: string
  ): void;
  widgetBridgeReady?(): void;
  hidePlaybackNotification(): void;
  nativeLoadAndPlay?(filePath: string, preferUsb: boolean, preferBluetooth: boolean, bypassMixer: boolean): boolean;
  nativeLoadAndPlayWithUri?(
    filePath: string,
    contentUri: string,
    preferUsb: boolean,
    preferBluetooth: boolean,
    bypassMixer: boolean
  ): boolean;
  nativePause?(): void;
  nativeResume?(): void;
  nativeSeek?(seconds: number): void;
  nativeStop?(): void;
  nativeSetVolume?(volume: number): void;
  nativeSetRoutingPreference?(route: string, bypassMixer: boolean): void;
  nativeGetPlaybackState?(): string;
  getNativeMeterTelemetry?(): string;
  nativeSetDspConfig?(configJson: string): void;
  extractEmbeddedCoverDataUrl?(filePath: string): string;
  fetchOnlineCoverNative?(title: string, artist: string): string;
  setSystemBarTheme?(isLight: boolean): void;
  saveNativeLibraryJson?(json: string): boolean;
  loadNativeLibraryJson?(): string;
  scanInternalVideos?(): string;
  requestVideoStoragePermission?(): void;
  openVideoExternal?(filePath: string, contentUri: string): boolean;
  inspectVideoAudioTrack?(filePath: string, contentUri: string): string;
}

interface WindowsScanAudioItem {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  sampleRate?: number;
  bitsPerSample?: number;
  path: string;
  mimeType: string;
  sizeBytes: number;
}

interface WindowsScanLyricItem {
  name: string;
  path: string;
  key?: string;
  text?: string;
}

interface WindowsScanResult {
  canceled: boolean;
  folderPaths: string[];
  audio: WindowsScanAudioItem[];
  lyrics: WindowsScanLyricItem[];
}

export interface WindowsScanVideoItem {
  id: string;
  title: string;
  fileName: string;
  ext: string;
  width: number;
  height: number;
  durationSec: number;
  path: string;
  mimeType: string;
  sizeBytes: number;
  subtitleName?: string;
  subtitleText?: string;
  audioCodec?: string;
  audioSampleRate?: number;
  audioBitDepth?: string;
  audioChannels?: number;
  audioBitrateKbps?: number;
}

interface AuraWinNativeInterface {
  isWindowsExe: boolean;
  platform: string;
  pickMusicFolder(includeSubfolders?: boolean): Promise<WindowsScanResult>;
  scanDefaultMusic(includeSubfolders?: boolean): Promise<WindowsScanResult>;
  scanSpecificFolders(folderPaths: string[], includeSubfolders?: boolean): Promise<WindowsScanResult>;
  listDirectoryChildren(dirPath?: string): Promise<DirectoryBrowseResult & { roots?: DeviceStorageRootInfo[] }>;
  readLyricText(filePath: string): Promise<string>;
  saveLibraryJson(json: string): Promise<boolean>;
  loadLibraryJson(): Promise<string | null>;
  getSystemInfo(): Promise<{
    isWindowsExe: boolean;
    platform: string;
    arch: string;
    osRelease: string;
    hostname: string;
    appVersion: string;
    electronVersion: string;
    musicDir: string;
  }>;
  updatePlaybackState(state: {
    title: string;
    artist: string;
    audioSpec: string;
    isPlaying: boolean;
  }): void;
  toggleFullscreen(): Promise<boolean>;
  pickVideoFiles?(): Promise<{ canceled: boolean; videos: WindowsScanVideoItem[] }>;
  pickVideoFolder?(includeSubfolders?: boolean): Promise<{
    canceled: boolean;
    folderPaths: string[];
    videos: WindowsScanVideoItem[];
  }>;
  scanDefaultVideos?(includeSubfolders?: boolean): Promise<{
    canceled: boolean;
    folderPaths: string[];
    videos: WindowsScanVideoItem[];
  }>;
  saveVideoLibraryJson?(json: string): Promise<boolean>;
  loadVideoLibraryJson?(): Promise<string | null>;
  openExternalMedia?(filePath: string): Promise<boolean>;
  inspectVideoAudio?(filePath: string): Promise<DetectedVideoAudioInfo>;
  getMediaBaseUrl?(): string;
  getAudioHardwareInfo?(forceRefresh?: boolean): Promise<{
    defaultDeviceId?: string;
    defaultDeviceName?: string;
    defaultSampleRate?: number;
    defaultBitsPerSample?: number;
    defaultIsFloat?: boolean;
    defaultChannels?: number;
    defaultBusType?: string;
    isHandsFree?: boolean;
    btDeviceName?: string;
    btSampleRate?: number;
    btBitsPerSample?: number;
    btCodecName?: string;
    btCodecVerified?: boolean;
    btBitrateLabel?: string;
    endpoints?: Array<{
      id: string;
      name: string;
      busType: string;
      sampleRate: number;
      bitsPerSample: number;
      isFloat: boolean;
      channels: number;
      isDefault: boolean;
      isHandsFree: boolean;
    }>;
  } | null>;
  winAudioPlay?(filePath: string, volume?: number): Promise<{ ok: boolean; error?: string }>;
  winAudioPause?(): Promise<boolean>;
  winAudioResume?(): Promise<boolean>;
  winAudioSeek?(sec: number): Promise<boolean>;
  winAudioVolume?(vol: number): Promise<boolean>;
  winAudioStop?(): Promise<boolean>;
  winAudioState?(): Promise<{
    active: boolean;
    playing: boolean;
    paused: boolean;
    pos: number;
    dur: number;
    ended: boolean;
    error?: string;
  }>;
}

declare global {
  interface Window {
    AuraSubNative?: AuraSubNativeInterface;
    AuraWinNative?: AuraWinNativeInterface;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      convertFileSrc?: (filePath: string) => string;
    };
  }
}

let cachedWinMediaBaseUrl: string | null = null;
function getWindowsHttpMediaBase(): string {
  if (typeof window === 'undefined' || !window.AuraWinNative?.isWindowsExe) return '';
  if (cachedWinMediaBaseUrl !== null) return cachedWinMediaBaseUrl;
  try {
    const val = window.AuraWinNative.getMediaBaseUrl?.() || '';
    if (val) cachedWinMediaBaseUrl = val;
    return val;
  } catch {
    return '';
  }
}

export function convertNativeFilePathToUrl(filePath: string): string {
  if (!filePath) return '';
  const isWinExe = typeof window !== 'undefined' && !!window.AuraWinNative?.isWindowsExe;
  const winHttpBase = isWinExe ? getWindowsHttpMediaBase() : '';
  const winMediaBase =
    typeof window !== 'undefined' && window.location?.origin?.startsWith('app://')
      ? window.location.origin
      : 'app://aura-player';

  const buildWinUrl = (encodedRawParam: string, rawDecoded?: string) => {
    if (winHttpBase) {
      const target = rawDecoded !== undefined ? rawDecoded : (() => {
        try { return decodeURIComponent(encodedRawParam); } catch { return encodedRawParam; }
      })();
      return `${winHttpBase}&p=${encodeURIComponent(target)}`;
    }
    return `${winMediaBase}/__local_media__/?p=${encodedRawParam}`;
  };

  if (isWinExe && filePath.startsWith('auramedia://local/?p=')) {
    return buildWinUrl(filePath.slice('auramedia://local/?p='.length));
  }
  if (isWinExe && filePath.includes('/__local_media__/?p=')) {
    const idx = filePath.indexOf('/__local_media__/?p=');
    return buildWinUrl(filePath.slice(idx + '/__local_media__/?p='.length));
  }
  if (
    filePath.startsWith('http://') ||
    filePath.startsWith('https://') ||
    filePath.startsWith('content://') ||
    filePath.startsWith('auramedia://') ||
    filePath.startsWith('app://') ||
    filePath.startsWith('blob:') ||
    filePath.startsWith('data:')
  ) {
    return filePath;
  }
  if (isWinExe) {
    return buildWinUrl(encodeURIComponent(filePath), filePath);
  }
  if (window.Capacitor?.convertFileSrc) {
    return window.Capacitor.convertFileSrc(filePath);
  }
  // Standard Capacitor Android WebViewLocalServer prefix matching active WebView origin
  const clean = filePath.startsWith('/') ? filePath : `/${filePath}`;
  const encodedPath = clean
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const origin =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'https://localhost';
  return `${origin}/_capacitor_file_${encodedPath}`;
}

function detectFormatFromPathOrMime(filePath: string, mime: string): AudioFormat {
  const lower = (filePath || '').toLowerCase();
  if (lower.endsWith('.dsf') || mime.includes('dsf')) return 'DSF';
  if (lower.endsWith('.dff') || mime.includes('dsdiff')) return 'DFF';
  if (lower.endsWith('.flac') || mime.includes('flac')) return 'FLAC';
  if (lower.endsWith('.alac')) return 'ALAC';
  if (lower.endsWith('.wav') || mime.includes('wav')) return 'WAV';
  if (lower.endsWith('.aac') || mime.includes('aac')) return 'AAC';
  if (lower.endsWith('.ogg') || lower.endsWith('.oga') || lower.endsWith('.opus') || mime.includes('ogg')) return 'OGG';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4a') || mime.includes('mp4')) return 'MP4';
  return 'MP3';
}

export const NativeBridge = {
  isNativeApk(): boolean {
    return typeof window !== 'undefined' && !!window.AuraSubNative;
  },

  isWindowsExe(): boolean {
    return typeof window !== 'undefined' && !!window.AuraWinNative?.isWindowsExe;
  },

  getPermissionStatus(): NativePermissionStatus {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        const parsed = JSON.parse(window.AuraSubNative.getPermissionStatus());
        return {
          isNativeApk: true,
          notificationsGranted: !!parsed.notificationsGranted,
          storageGranted: !!parsed.storageGranted,
          bluetoothGranted:
            typeof parsed.bluetoothGranted === 'boolean' ? parsed.bluetoothGranted : undefined,
          notificationApiSupported: true,
        };
      } catch {}
    }

    const isWin = typeof window !== 'undefined' && !!window.AuraWinNative?.isWindowsExe;
    const notifSupported = typeof window !== 'undefined' && 'Notification' in window;
    const notifGranted = isWin ? true : notifSupported && Notification.permission === 'granted';
    return {
      isNativeApk: false,
      isWindowsExe: isWin,
      notificationsGranted: notifGranted,
      storageGranted: true, // Browser uses explicit File/Folder picker; Windows EXE has full local dialog access
      bluetoothGranted: true,
      notificationApiSupported: notifSupported || isWin,
    };
  },

  async requestNotificationPermission(): Promise<boolean> {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        window.AuraSubNative.requestNotificationPermission();
        // Give Android dialog time to settle
        await new Promise((r) => setTimeout(r, 800));
        return this.getPermissionStatus().notificationsGranted;
      } catch {}
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        return res === 'granted';
      } catch {}
    }
    return false;
  },

  async requestStoragePermission(): Promise<boolean> {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        window.AuraSubNative.requestStoragePermission();
        await new Promise((r) => setTimeout(r, 800));
        return this.getPermissionStatus().storageGranted;
      } catch {}
    }
    return true;
  },

  async requestBluetoothPermission(): Promise<boolean> {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        window.AuraSubNative.requestAllPermissions();
        await new Promise((r) => setTimeout(r, 900));
        return this.getPermissionStatus().bluetoothGranted !== false;
      } catch {}
    }
    return true;
  },

  async requestAllPermissions(): Promise<NativePermissionStatus> {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        window.AuraSubNative.requestAllPermissions();
        await new Promise((r) => setTimeout(r, 1000));
      } catch {}
    } else if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    return this.getPermissionStatus();
  },

  isBatteryOptimizationIgnored(): boolean {
    if (typeof window !== 'undefined' && window.AuraSubNative?.isBatteryOptimizationIgnored) {
      try {
        return !!window.AuraSubNative.isBatteryOptimizationIgnored();
      } catch {}
    }
    return false;
  },

  requestIgnoreBatteryOptimization(): void {
    if (typeof window !== 'undefined' && window.AuraSubNative?.requestIgnoreBatteryOptimization) {
      try {
        window.AuraSubNative.requestIgnoreBatteryOptimization();
      } catch {}
    }
  },

  showPlaybackNotification(
    title: string,
    artist: string,
    audioSpec: string,
    isPlaying: boolean,
    durationSec = 0,
    positionSec = 0,
    coverUrl = ''
  ): void {
    if (typeof window === 'undefined') return;

    if (window.AuraSubNative) {
      try {
        if (typeof window.AuraSubNative.showMediaNotification === 'function') {
          window.AuraSubNative.showMediaNotification(
            title || 'AURA Hi RES Müzik Çalar',
            artist || 'Hi-Res Audio',
            audioSpec || '24-Bit Lossless',
            isPlaying,
            Math.max(0, Math.round((durationSec || 0) * 1000)),
            Math.max(0, Math.round((positionSec || 0) * 1000)),
            coverUrl || ''
          );
          return;
        }
        window.AuraSubNative.showPlaybackNotification(
          title || 'AURA Hi RES Müzik Çalar',
          artist || 'Hi-Res Audio',
          audioSpec || '24-Bit Lossless',
          isPlaying
        );
        return;
      } catch (e) {
        console.warn('Native notification failed:', e);
      }
    }

    if (window.AuraWinNative?.isWindowsExe) {
      try {
        window.AuraWinNative.updatePlaybackState({
          title: title || 'AURA Hi RES Müzik Çalar',
          artist: artist || 'Hi-Res Audio',
          audioSpec: audioSpec || 'WASAPI · 32-Bit Float',
          isPlaying,
        });
      } catch {}
      return;
    }

    // Web Notification fallback when granted
    if ('Notification' in window && Notification.permission === 'granted' && isPlaying) {
      try {
        new Notification(`${title} — ${artist}`, {
          body: `▶ Çalıyor · ${audioSpec}`,
          icon: '/pwa-192x192.png',
          tag: 'aurasub-now-playing',
          silent: true,
        });
      } catch {}
    }
  },

  updatePlaybackPosition(positionSec: number, durationSec: number, isPlaying: boolean): void {
    if (typeof window === 'undefined' || !window.AuraSubNative?.updatePlaybackPosition) return;
    try {
      window.AuraSubNative.updatePlaybackPosition(
        Math.max(0, Math.round((positionSec || 0) * 1000)),
        Math.max(0, Math.round((durationSec || 0) * 1000)),
        isPlaying
      );
    } catch {}
  },

  hidePlaybackNotification(): void {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        window.AuraSubNative.hidePlaybackNotification();
      } catch {}
    }
  },

  async resolveNativeCoverUrl(rawCoverUrl?: string): Promise<string> {
    if (typeof window === 'undefined' || !rawCoverUrl) return '';
    const trimmed = rawCoverUrl.trim();
    if (!trimmed || trimmed.startsWith('data:image/svg') || trimmed.startsWith('content://media/external/audio/albumart')) {
      return '';
    }
    if (!trimmed.startsWith('blob:')) {
      return trimmed;
    }
    const cache = (this as unknown as { _blobCoverCache?: Map<string, string> })._blobCoverCache
      ?? ((this as unknown as { _blobCoverCache: Map<string, string> })._blobCoverCache = new Map());
    const cached = cache.get(trimmed);
    if (cached !== undefined) return cached;
    try {
      const resp = await fetch(trimmed);
      if (!resp.ok) return '';
      const blob = await resp.blob();
      const bitmapUrl = URL.createObjectURL(blob);
      const dataUrl = await new Promise<string>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 256;
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || maxDim) * scale));
            const h = Math.max(1, Math.round((img.height || maxDim) * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve('');
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.86));
          } catch {
            resolve('');
          } finally {
            URL.revokeObjectURL(bitmapUrl);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(bitmapUrl);
          resolve('');
        };
        img.src = bitmapUrl;
      });
      if (cache.size > 32) {
        const firstKey = cache.keys().next().value;
        if (firstKey) cache.delete(firstKey);
      }
      cache.set(trimmed, dataUrl);
      return dataUrl;
    } catch {
      return '';
    }
  },

  updateWidgetState(
    title: string,
    artist: string,
    isPlaying: boolean,
    coverUrl = ''
  ): void {
    if (typeof window === 'undefined' || !window.AuraSubNative?.updateWidgetState) return;
    try {
      window.AuraSubNative.updateWidgetState(
        title || 'AURA Hi RES Müzik Çalar',
        artist || 'Hi-Res Audio',
        isPlaying,
        coverUrl || ''
      );
    } catch (error) {
      console.warn('Native widget state update failed:', error);
    }
  },

  widgetBridgeReady(): void {
    if (typeof window === 'undefined') return;
    if (!window.AuraSubNative?.widgetBridgeReady) {
      if (window.Capacitor?.isNativePlatform?.()) {
        window.setTimeout(() => this.widgetBridgeReady(), 250);
      }
      return;
    }
    try {
      window.AuraSubNative.widgetBridgeReady();
    } catch (error) {
      console.warn('Native widget bridge initialization failed:', error);
    }
  },

  async getAudioHardwareInfo(ctxSampleRate?: number, ctxBaseLatency?: number): Promise<AudioHardwareInfo> {
    // 1. Native Android APK Hardware Readout via AudioManager
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        const raw = window.AuraSubNative.getAudioHardwareInfo();
        const data = JSON.parse(raw);
        const devices: AudioOutputDeviceInfo[] = Array.isArray(data.outputDevices) ? data.outputDevices : [];

        const supportsHiRes24 = devices.some(
          (d) =>
            d.encodings.some((e) => e.includes('24') || e.includes('32') || e.includes('FLOAT')) ||
            d.sampleRates.some((r) => r >= 96000)
        );
        const supportsUsb = devices.some((d) => d.type.toLowerCase().includes('usb'));
        const supportsBt = devices.some((d) => d.type.toLowerCase().includes('bluetooth'));

        const sampleRate = data.nativeSampleRateHz || ctxSampleRate || 48000;
        const frames = data.framesPerBuffer || 192;
        const latencyMs = sampleRate > 0 ? Math.round((frames / sampleRate) * 1000 * 10) / 10 : 4.0;

        return {
          isNativeApk: true,
          deviceManufacturer: data.manufacturer || 'Android',
          deviceModel: data.model || 'Cihaz',
          osVersion: `Android ${data.androidVersion || ''}`,
          nativeSampleRateHz: sampleRate,
          framesPerBuffer: frames,
          estimatedLatencyMs: latencyMs,
          maxChannels: data.maxChannels || 2,
          supportsHiRes24Bit: supportsHiRes24 || sampleRate >= 48000,
          supportsDirectUsbDac: supportsUsb || !!data.activeUsbDac?.connected,
          supportsBluetoothLdac: supportsBt || !!data.activeBluetooth?.connected,
          activeBluetooth: data.activeBluetooth || undefined,
          activeUsbDac: data.activeUsbDac || undefined,
          outputDevices: devices,
        };
      } catch (e) {
        console.warn('Native hardware read error:', e);
      }
    }

    // 2. Web / PWA / Windows Desktop Audio Hardware Inspection
    const outputDevices: AudioOutputDeviceInfo[] = [];
    let storedSinkId = '';
    try {
      const rawSink = typeof window !== 'undefined' ? localStorage.getItem('aurasub_output_sink_id') : '';
      if (rawSink) {
        const parsed = JSON.parse(rawSink);
        if (typeof parsed === 'string') storedSinkId = parsed;
      }
    } catch {}

    const chromiumOutputs: MediaDeviceInfo[] = [];
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const mediaDevices = await navigator.mediaDevices.enumerateDevices();
        chromiumOutputs.push(...mediaDevices.filter((d) => d.kind === 'audiooutput'));
      }
    } catch {}

    const isWinExe = typeof window !== 'undefined' && !!window.AuraWinNative?.isWindowsExe;
    let winSys: Awaited<ReturnType<AuraWinNativeInterface['getSystemInfo']>> | null = null;
    let winHw: Awaited<ReturnType<NonNullable<AuraWinNativeInterface['getAudioHardwareInfo']>>> = null;

    if (isWinExe && window.AuraWinNative) {
      try {
        [winSys, winHw] = await Promise.all([
          window.AuraWinNative.getSystemInfo ? window.AuraWinNative.getSystemInfo() : Promise.resolve(null),
          window.AuraWinNative.getAudioHardwareInfo
            ? window.AuraWinNative.getAudioHardwareInfo(false)
            : Promise.resolve(null),
        ]);
      } catch {}
    }

    const matchChromiumSinkForWinName = (winName: string): string | null => {
      if (!winName || chromiumOutputs.length === 0) return null;
      const clean = (s: string) => s.toLowerCase().replace(/^varsayılan\s*-\s*|^default\s*-\s*/i, '').trim();
      const target = clean(winName);
      const exact = chromiumOutputs.find((c) => {
        const cl = clean(c.label || '');
        return cl && (cl === target || cl.includes(target) || target.includes(cl));
      });
      if (exact?.deviceId) return exact.deviceId;
      // Fuzzy match by parenthesized device name (e.g. "QCY MeloBuds Pro Stereo")
      const paren = /\(([^)]+)\)/.exec(target)?.[1];
      if (paren) {
        const fuzzy = chromiumOutputs.find((c) => (c.label || '').toLowerCase().includes(paren));
        if (fuzzy?.deviceId) return fuzzy.deviceId;
      }
      return null;
    };

    const busLabel = (bus: string, isHf: boolean) => {
      if (isHf) return 'Bluetooth Hands-Free (HFP)';
      if (bus === 'bluetooth') return 'Bluetooth A2DP';
      if (bus === 'usbdac') return 'USB Audio DAC';
      if (bus === 'headphones') return 'Kablolu Kulaklık';
      if (bus === 'hdmi') return 'HDMI / Ekran Ses Çıkışı';
      return 'Windows WASAPI Çıkışı';
    };

    if (isWinExe && winHw && Array.isArray(winHw.endpoints) && winHw.endpoints.length > 0) {
      winHw.endpoints.forEach((ep, idx) => {
        const matchedSink = matchChromiumSinkForWinName(ep.name);
        const sinkId = matchedSink || (ep.isDefault ? 'default' : `win-${idx}`);
        const enc = ep.isFloat
          ? `WASAPI ${ep.bitsPerSample || 32}-Bit Float`
          : `WASAPI ${ep.bitsPerSample || 16}-Bit PCM`;
        const isSelected = storedSinkId
          ? sinkId === storedSinkId
          : !!ep.isDefault;

        outputDevices.push({
          id: sinkId,
          name: ep.name,
          type: busLabel(ep.busType, ep.isHandsFree),
          sampleRates: [ep.sampleRate || 48000, 44100, 48000, 96000].filter(
            (v, i, arr) => arr.indexOf(v) === i
          ),
          encodings: [enc, 'WebAudio 32-Bit Float DSP'],
          channels: [ep.channels || 2],
          isActive: isSelected,
        });
      });
    } else {
      chromiumOutputs.forEach((d, idx) => {
        const label = d.label || `Ses Çıkışı #${idx + 1}`;
        const lower = label.toLowerCase();
        const isHandsFree =
          lower.includes('hands-free') || lower.includes('ag audio') || lower.includes('headset');
        const isBtDevice =
          isHandsFree ||
          lower.includes('bluetooth') ||
          lower.includes('a2dp') ||
          lower.includes('avrcp') ||
          (lower.includes('stereo') &&
            (lower.includes('headphone') || lower.includes('kulakl') || lower.includes('headset'))) ||
          lower.includes('airpods') ||
          lower.includes('buds') ||
          lower.includes('tws');
        const type = isHandsFree
          ? 'Bluetooth Hands-Free (HFP)'
          : isBtDevice
            ? 'Bluetooth A2DP'
            : lower.includes('usb') || lower.includes('dac')
              ? 'USB Audio DAC'
              : lower.includes('headphone') || lower.includes('kulaklık') || lower.includes('kulaklik')
                ? 'Kablolu Kulaklık'
                : 'Sistem Ses Çıkışı';

        const isSelected = storedSinkId
          ? d.deviceId === storedSinkId
          : d.deviceId === 'default' || idx === 0;

        outputDevices.push({
          id: d.deviceId || `web-${idx}`,
          name: label,
          type,
          sampleRates: [44100, ctxSampleRate || 48000, 96000],
          encodings: ['PCM 16-Bit', 'PCM 24-Bit / Float32 WebAudio'],
          channels: [2],
          isActive: isSelected,
        });
      });
    }

    if (outputDevices.length === 0) {
      outputDevices.push({
        id: 'default',
        name: isWinExe ? winHw?.defaultDeviceName || 'Windows WASAPI Varsayılan Çıkışı' : 'Dahili Web Audio Donanım Çıkışı',
        type: isWinExe ? 'Windows WASAPI Ses Aygıtı' : 'Sistem Hoparlörü / Kulaklık',
        sampleRates: [winHw?.defaultSampleRate || 48000, 44100, 96000, 192000],
        encodings: ['WASAPI 32-Bit Float DSP'],
        channels: [winHw?.defaultChannels || 2],
        isActive: true,
      });
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isAndroid = /android/i.test(ua);
    const sr = (isWinExe && winHw?.defaultSampleRate) || ctxSampleRate || 48000;
    const lat = ctxBaseLatency ? Math.round(ctxBaseLatency * 1000 * 10) / 10 : Math.round((256 / sr) * 1000 * 10) / 10;

    const winBtConnected =
      isWinExe &&
      !!(
        winHw?.btDeviceName ||
        winHw?.defaultBusType === 'bluetooth' ||
        outputDevices.some((d) => d.type.includes('Bluetooth A2DP'))
      );

    const activeBluetooth: ActiveBluetoothInfo | undefined = winBtConnected
      ? {
          connected: true,
          deviceName:
            winHw?.btDeviceName ||
            winHw?.defaultDeviceName ||
            outputDevices.find((d) => d.type.includes('Bluetooth'))?.name ||
            'Windows Bluetooth Ses',
          codecName: winHw?.btCodecName || 'AAC',
          sampleRateHz: winHw?.btSampleRate || winHw?.defaultSampleRate || sr,
          bitsPerSample: winHw?.btBitsPerSample || winHw?.defaultBitsPerSample || 32,
          bitrateLabel: winHw?.btBitrateLabel || 'Windows WASAPI A2DP',
          codecVerified: !!winHw?.btCodecVerified,
        }
      : undefined;

    const activeUsbDac: ActiveUsbDacInfo | undefined =
      isWinExe && winHw?.defaultBusType === 'usbdac'
        ? {
            connected: true,
            deviceName: winHw.defaultDeviceName || 'Windows USB Audio DAC',
            maxSampleRateHz: winHw.defaultSampleRate || sr,
            maxBits: winHw.defaultBitsPerSample || 32,
            isDirectRoutingActive: true,
          }
        : undefined;

    return {
      isNativeApk: false,
      isWindowsExe: isWinExe,
      deviceManufacturer: isWinExe
        ? 'Windows PC'
        : isAndroid
          ? 'Android Tarayıcı'
          : 'Web Platformu',
      deviceModel: isWinExe
        ? winHw?.defaultDeviceName || `Masaüstü (.EXE · ${winSys?.arch || 'x64'})`
        : isAndroid
          ? 'Mobil Cihaz'
          : 'Masaüstü / Mobil',
      osVersion: isWinExe
        ? `Windows ${winSys?.osRelease || '10/11'} · WASAPI`
        : typeof navigator !== 'undefined'
          ? navigator.platform || 'Web'
          : 'Web',
      nativeSampleRateHz: sr,
      framesPerBuffer: Math.round((lat / 1000) * sr) || 256,
      estimatedLatencyMs: lat,
      maxChannels: (isWinExe && winHw?.defaultChannels) || 2,
      supportsHiRes24Bit: true,
      supportsDirectUsbDac: !!activeUsbDac || outputDevices.some((d) => d.type.includes('USB')),
      supportsBluetoothLdac: winBtConnected || outputDevices.some((d) => d.type.includes('Bluetooth')),
      activeBluetooth,
      activeUsbDac,
      outputDevices,
      activeWinDefaultId: winHw?.defaultDeviceId || undefined,
      activeWinDefaultName: winHw?.defaultDeviceName || undefined,
      activeWinBitsPerSample: winHw?.defaultBitsPerSample || undefined,
      activeWinIsFloat: winHw?.defaultIsFloat,
    };
  },

  async findMatchingChromiumSinkId(preferredWinName?: string): Promise<string> {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return '';
    try {
      const list = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'audiooutput' && d.deviceId
      );
      if (list.length === 0) return '';
      const clean = (s: string) => s.toLowerCase().replace(/^varsayılan\s*-\s*|^default\s*-\s*/i, '').trim();
      const notHandsFree = (d: MediaDeviceInfo) => {
        const l = (d.label || '').toLowerCase();
        return !l.includes('hands-free') && !l.includes('ag audio');
      };

      if (preferredWinName) {
        const target = clean(preferredWinName);
        const exact = list.find((d) => {
          const dl = clean(d.label || '');
          return dl && (dl === target || dl.includes(target) || target.includes(dl));
        });
        if (exact && exact.deviceId !== 'default') return exact.deviceId;
        const paren = /\(([^)]+)\)/.exec(target)?.[1];
        if (paren) {
          const fuzzy = list.find(
            (d) => notHandsFree(d) && (d.label || '').toLowerCase().includes(paren)
          );
          if (fuzzy && fuzzy.deviceId !== 'default') return fuzzy.deviceId;
        }
      }

      // Prefer active A2DP Bluetooth Stereo endpoint over generic/Hands-Free when present
      const stereoBt = list.find((d) => {
        const l = (d.label || '').toLowerCase();
        return (
          d.deviceId !== 'default' &&
          d.deviceId !== 'communications' &&
          notHandsFree(d) &&
          (l.includes('stereo') || l.includes('a2dp') || l.includes('bluetooth') || l.includes('buds') || l.includes('airpods'))
        );
      });
      if (stereoBt) return stereoBt.deviceId;
      return '';
    } catch {
      return '';
    }
  },

  async winAudioPlay(filePath: string, volume = 0.85): Promise<boolean> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.winAudioPlay || !filePath) return false;
    try {
      const res = await window.AuraWinNative.winAudioPlay(filePath, volume);
      return !!res?.ok;
    } catch {
      return false;
    }
  },

  async winAudioPause(): Promise<void> {
    try { await window.AuraWinNative?.winAudioPause?.(); } catch {}
  },

  async winAudioResume(): Promise<void> {
    try { await window.AuraWinNative?.winAudioResume?.(); } catch {}
  },

  async winAudioSeek(sec: number): Promise<void> {
    try { await window.AuraWinNative?.winAudioSeek?.(sec); } catch {}
  },

  async winAudioVolume(vol: number): Promise<void> {
    try { await window.AuraWinNative?.winAudioVolume?.(vol); } catch {}
  },

  async winAudioStop(): Promise<void> {
    try { await window.AuraWinNative?.winAudioStop?.(); } catch {}
  },

  async winAudioState() {
    if (typeof window === 'undefined' || !window.AuraWinNative?.winAudioState) return null;
    try {
      return await window.AuraWinNative.winAudioState();
    } catch {
      return null;
    }
  },

  convertNativeScanPayload(rawJson: string): {
    tracks: AudioTrack[];
    matchedLyricsCount: number;
  } {
    const parsed = JSON.parse(rawJson);
    const audioItems: Array<{
      id: string;
      title: string;
      artist: string;
      album: string;
      durationMs: number;
      path: string;
      contentUri?: string;
      mimeType: string;
      sizeBytes: number;
      albumId?: string;
    }> = Array.isArray(parsed.audio) ? parsed.audio : [];

    const lrcItems: Array<{
      name: string;
      path: string;
    }> = Array.isArray(parsed.lyrics) ? parsed.lyrics : [];

    const lrcMap = new Map<string, { name: string; path: string }>();
    for (const lrc of lrcItems) {
      const key = normalizeSongKey(lrc.name);
      if (key) lrcMap.set(key, lrc);
    }

    const tracks: AudioTrack[] = [];
    let matchedLyricsCount = 0;

    for (const item of audioItems) {
      const fileName = item.path.split('/').pop() || item.title || 'Bilinmeyen Parça';
      const format = detectFormatFromPathOrMime(item.path, item.mimeType || '');
      const durationSec = Math.max(1, Math.round((item.durationMs || 0) / 1000));
      const bitrateKbps =
        durationSec > 0 && item.sizeBytes > 0
          ? Math.round((item.sizeBytes * 8) / durationSec / 1000)
          : format === 'FLAC' || format === 'WAV' || format === 'ALAC'
          ? 1050
          : 320;
      const bitDepth: BitDepth = format === 'FLAC' || format === 'WAV' || format === 'ALAC' ? '24' : '16';

      const fileKey = normalizeSongKey(fileName);
      const titleKey = normalizeSongKey(item.title);
      const artistTitleKey = normalizeSongKey(`${item.artist} ${item.title}`);

      let matchedLrc = lrcMap.get(fileKey) || lrcMap.get(titleKey) || lrcMap.get(artistTitleKey);
      if (!matchedLrc && titleKey.length >= 3) {
        for (const [k, candidate] of lrcMap.entries()) {
          if (k.includes(titleKey) || titleKey.includes(k)) {
            matchedLrc = candidate;
            break;
          }
        }
      }

      let lyricsText: string | undefined;
      let syncedLyrics = undefined;
      let lrcFileName: string | undefined;

      if (matchedLrc) {
        try {
          const text = window.AuraSubNative?.readLyricText(matchedLrc.path) || '';
          if (text && text.trim().length > 0) {
            lyricsText = text;
            syncedLyrics = parseLrcLyrics(text);
            lrcFileName = matchedLrc.name;
            matchedLyricsCount++;
          }
        } catch {}
      }

      tracks.push({
        id: `android-${item.id}-${fileName}`,
        title: item.title || fileName.replace(/\.[^/.]+$/, ''),
        artist: item.artist && item.artist !== '<unknown>' ? item.artist : 'Bilinmeyen Sanatçı',
        album: item.album && item.album !== '<unknown>' ? item.album : 'Telefon Hafızası',
        duration: durationSec,
        format,
        sampleRate: format === 'FLAC' || format === 'WAV' || format === 'ALAC' ? 96000 : 48000,
        bitDepth,
        bitrateKbps,
        sourceType: 'file',
        objectUrl: convertNativeFilePathToUrl(item.path) || item.contentUri || '',
        nativePath: item.path,
        contentUri: item.contentUri || undefined,
        coverUrl: undefined,
        lyrics: lyricsText,
        syncedLyrics,
        lrcFileName,
        hasSeparateLrc: !!lrcFileName,
      });
    }

    return { tracks, matchedLyricsCount };
  },

  async scanInternalStorageMusic(): Promise<{
    tracks: AudioTrack[];
    matchedLyricsCount: number;
    permissionDenied: boolean;
  }> {
    if (typeof window === 'undefined' || !window.AuraSubNative) {
      return { tracks: [], matchedLyricsCount: 0, permissionDenied: false };
    }

    const status = this.getPermissionStatus();
    if (!status.storageGranted) {
      const granted = await this.requestStoragePermission();
      if (!granted) {
        return { tracks: [], matchedLyricsCount: 0, permissionDenied: true };
      }
    }

    try {
      const rawJson = window.AuraSubNative.scanInternalMusic();
      const { tracks, matchedLyricsCount } = this.convertNativeScanPayload(rawJson);
      return { tracks, matchedLyricsCount, permissionDenied: false };
    } catch (e) {
      console.error('scanInternalStorageMusic error:', e);
      return { tracks: [], matchedLyricsCount: 0, permissionDenied: false };
    }
  },

  async listDeviceMusicFolders(): Promise<{
    permissionDenied: boolean;
    roots: DeviceStorageRootInfo[];
    folders: DeviceMusicFolderInfo[];
  }> {
    if (typeof window === 'undefined' || !window.AuraSubNative?.listDeviceMusicFolders) {
      return { permissionDenied: false, roots: [], folders: [] };
    }

    const status = this.getPermissionStatus();
    if (!status.storageGranted) {
      const granted = await this.requestStoragePermission();
      if (!granted) {
        return { permissionDenied: true, roots: [], folders: [] };
      }
    }

    try {
      const raw = window.AuraSubNative.listDeviceMusicFolders();
      const parsed = JSON.parse(raw);
      return {
        permissionDenied: !!parsed.permissionDenied,
        roots: Array.isArray(parsed.roots) ? parsed.roots : [],
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      };
    } catch (e) {
      console.warn('listDeviceMusicFolders failed:', e);
      return { permissionDenied: false, roots: [], folders: [] };
    }
  },

  async listDirectoryChildren(dirPath = ''): Promise<DirectoryBrowseResult> {
    if (typeof window === 'undefined' || !window.AuraSubNative?.listDirectoryChildren) {
      return {
        permissionDenied: false,
        path: '',
        parentPath: '',
        currentAudioCount: 0,
        directories: [],
      };
    }

    const status = this.getPermissionStatus();
    if (!status.storageGranted) {
      const granted = await this.requestStoragePermission();
      if (!granted) {
        return {
          permissionDenied: true,
          path: '',
          parentPath: '',
          currentAudioCount: 0,
          directories: [],
        };
      }
    }

    try {
      const raw = window.AuraSubNative.listDirectoryChildren(dirPath);
      const parsed = JSON.parse(raw);
      return {
        permissionDenied: !!parsed.permissionDenied,
        path: typeof parsed.path === 'string' ? parsed.path : '',
        parentPath: typeof parsed.parentPath === 'string' ? parsed.parentPath : '',
        currentAudioCount: Number(parsed.currentAudioCount) || 0,
        directories: Array.isArray(parsed.directories) ? parsed.directories : [],
      };
    } catch (e) {
      console.warn('listDirectoryChildren failed:', e);
      return {
        permissionDenied: false,
        path: dirPath,
        parentPath: '',
        currentAudioCount: 0,
        directories: [],
      };
    }
  },

  async scanSpecificFolders(
    folderPaths: string[],
    includeSubfolders = true
  ): Promise<{
    tracks: AudioTrack[];
    matchedLyricsCount: number;
    permissionDenied: boolean;
  }> {
    if (typeof window === 'undefined' || !window.AuraSubNative) {
      return { tracks: [], matchedLyricsCount: 0, permissionDenied: false };
    }

    const status = this.getPermissionStatus();
    if (!status.storageGranted) {
      const granted = await this.requestStoragePermission();
      if (!granted) {
        return { tracks: [], matchedLyricsCount: 0, permissionDenied: true };
      }
    }

    if (!window.AuraSubNative.scanSpecificFolders) {
      // Fallback for older APK without scanSpecificFolders method: filter full scan client-side
      const full = await this.scanInternalStorageMusic();
      const normSet = folderPaths.map((p) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase());
      const filtered = full.tracks.filter((t) => {
        const p = (t.nativePath || '').replace(/\\/g, '/').toLowerCase();
        return normSet.some((dir) =>
          includeSubfolders ? p.startsWith(`${dir}/`) : p.slice(0, p.lastIndexOf('/')) === dir
        );
      });
      return {
        tracks: filtered,
        matchedLyricsCount: filtered.filter((t) => t.hasSeparateLrc).length,
        permissionDenied: full.permissionDenied,
      };
    }

    try {
      const rawJson = window.AuraSubNative.scanSpecificFolders(
        JSON.stringify(folderPaths),
        includeSubfolders
      );
      const { tracks, matchedLyricsCount } = this.convertNativeScanPayload(rawJson);
      return { tracks, matchedLyricsCount, permissionDenied: false };
    } catch (e) {
      console.error('scanSpecificFolders error:', e);
      return { tracks: [], matchedLyricsCount: 0, permissionDenied: false };
    }
  },

  nativeSupportsDirectAudioTrack(): boolean {
    return (
      typeof window !== 'undefined' &&
      (typeof window.AuraSubNative?.nativeLoadAndPlayWithUri === 'function' ||
        typeof window.AuraSubNative?.nativeLoadAndPlay === 'function')
    );
  },

  nativeLoadAndPlay(
    filePath: string,
    preferUsb: boolean,
    preferBluetooth: boolean,
    bypassMixer: boolean,
    contentUri = ''
  ): boolean {
    if (typeof window !== 'undefined' && window.AuraSubNative) {
      try {
        if (typeof window.AuraSubNative.nativeLoadAndPlayWithUri === 'function') {
          return !!window.AuraSubNative.nativeLoadAndPlayWithUri(
            filePath || '',
            contentUri || '',
            preferUsb,
            preferBluetooth,
            bypassMixer
          );
        }
        if (typeof window.AuraSubNative.nativeLoadAndPlay === 'function') {
          return !!window.AuraSubNative.nativeLoadAndPlay(
            filePath || '',
            preferUsb,
            preferBluetooth,
            bypassMixer
          );
        }
      } catch (e) {
        console.warn('nativeLoadAndPlay failed:', e);
      }
    }
    return false;
  },

  nativePause(): void {
    try {
      window?.AuraSubNative?.nativePause?.();
    } catch {}
  },

  nativeResume(): void {
    try {
      window?.AuraSubNative?.nativeResume?.();
    } catch {}
  },

  nativeSeek(seconds: number): void {
    try {
      window?.AuraSubNative?.nativeSeek?.(seconds);
    } catch {}
  },

  nativeStop(): void {
    try {
      window?.AuraSubNative?.nativeStop?.();
    } catch {}
  },

  nativeSetVolume(volume: number): void {
    try {
      window?.AuraSubNative?.nativeSetVolume?.(Math.max(0, Math.min(1, volume)));
    } catch {}
  },

  nativeSetRoutingPreference(route: 'speaker' | 'headphones' | 'bluetooth' | 'usbdac', bypassMixer: boolean): void {
    try {
      window?.AuraSubNative?.nativeSetRoutingPreference?.(route, bypassMixer);
    } catch {}
  },

  nativeGetPlaybackState(): NativePlaybackState | null {
    if (typeof window !== 'undefined' && window.AuraSubNative?.nativeGetPlaybackState) {
      try {
        const raw = window.AuraSubNative.nativeGetPlaybackState();
        return JSON.parse(raw) as NativePlaybackState;
      } catch {}
    }
    return null;
  },

  getNativeMeterTelemetry(): NativeMeterTelemetry | null {
    if (typeof window !== 'undefined' && window.AuraSubNative?.getNativeMeterTelemetry) {
      try {
        const raw = window.AuraSubNative.getNativeMeterTelemetry();
        return JSON.parse(raw) as NativeMeterTelemetry;
      } catch {}
    }
    return null;
  },

  nativeSetDspConfig(config: NativeDspConfig): void {
    try {
      window?.AuraSubNative?.nativeSetDspConfig?.(JSON.stringify(config));
    } catch {}
  },

  extractEmbeddedCoverDataUrl(filePath?: string): string | undefined {
    if (!filePath || typeof window === 'undefined' || !window.AuraSubNative?.extractEmbeddedCoverDataUrl) {
      return undefined;
    }
    try {
      const res = window.AuraSubNative.extractEmbeddedCoverDataUrl(filePath);
      return res && res.startsWith('data:image/') ? res : undefined;
    } catch {
      return undefined;
    }
  },

  fetchOnlineCoverNative(
    title: string,
    artist?: string
  ): { coverUrl: string; artist?: string; album?: string; title?: string } | null {
    if (typeof window === 'undefined' || !window.AuraSubNative?.fetchOnlineCoverNative) {
      return null;
    }
    try {
      const raw = window.AuraSubNative.fetchOnlineCoverNative(title, artist || '');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.coverUrl === 'string' && parsed.coverUrl.length > 0) {
        return parsed;
      }
    } catch {}
    return null;
  },

  setSystemBarTheme(isLight: boolean): void {
    try {
      window?.AuraSubNative?.setSystemBarTheme?.(isLight);
    } catch {}
  },

  saveNativeLibraryJson(json: string): boolean {
    if (typeof window === 'undefined' || !window.AuraSubNative?.saveNativeLibraryJson) {
      return false;
    }
    try {
      return !!window.AuraSubNative.saveNativeLibraryJson(json);
    } catch {
      return false;
    }
  },

  loadNativeLibraryJson(): string | null {
    if (typeof window === 'undefined' || !window.AuraSubNative?.loadNativeLibraryJson) {
      return null;
    }
    try {
      const res = window.AuraSubNative.loadNativeLibraryJson();
      return typeof res === 'string' && res.trim().length > 0 ? res : null;
    } catch {
      return null;
    }
  },

  async saveDesktopLibraryJson(json: string): Promise<boolean> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.saveLibraryJson) {
      return false;
    }
    try {
      return !!(await window.AuraWinNative.saveLibraryJson(json));
    } catch {
      return false;
    }
  },

  async loadDesktopLibraryJson(): Promise<string | null> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.loadLibraryJson) {
      return null;
    }
    try {
      const res = await window.AuraWinNative.loadLibraryJson();
      return typeof res === 'string' && res.trim().length > 0 ? res : null;
    } catch {
      return null;
    }
  },

  convertWindowsScanPayload(res: WindowsScanResult): {
    canceled: boolean;
    folderPaths: string[];
    tracks: AudioTrack[];
    matchedLyricsCount: number;
  } {
    const audioItems = Array.isArray(res?.audio) ? res.audio : [];
    const lrcItems = Array.isArray(res?.lyrics) ? res.lyrics : [];

    const lrcMap = new Map<string, WindowsScanLyricItem>();
    for (const lrc of lrcItems) {
      const key = lrc.key || normalizeSongKey(lrc.name);
      if (key) lrcMap.set(key, lrc);
    }

    const tracks: AudioTrack[] = [];
    let matchedLyricsCount = 0;

    for (const item of audioItems) {
      const fileName = item.path.split(/[\\/]/).pop() || item.title || 'Bilinmeyen Parça';
      const format = detectFormatFromPathOrMime(item.path, item.mimeType || '');
      const durationSec = item.durationMs > 0 ? Math.max(1, Math.round(item.durationMs / 1000)) : 0;
      const bitrateKbps =
        durationSec > 0 && item.sizeBytes > 0
          ? Math.round((item.sizeBytes * 8) / durationSec / 1000)
          : format === 'FLAC' || format === 'WAV' || format === 'ALAC'
          ? 1050
          : 320;
      const bitsNum = item.bitsPerSample || (format === 'FLAC' || format === 'WAV' || format === 'ALAC' ? 24 : 16);
      const bitDepth: BitDepth = bitsNum >= 32 ? '32' : bitsNum >= 24 ? '24' : '16';
      const sampleRate =
        item.sampleRate && item.sampleRate > 0
          ? item.sampleRate
          : format === 'FLAC' || format === 'WAV' || format === 'ALAC'
          ? 96000
          : 48000;

      const fileKey = normalizeSongKey(fileName);
      const titleKey = normalizeSongKey(item.title);
      const artistTitleKey = normalizeSongKey(`${item.artist} ${item.title}`);

      let matchedLrc = lrcMap.get(fileKey) || lrcMap.get(titleKey) || lrcMap.get(artistTitleKey);
      if (!matchedLrc && titleKey.length >= 3) {
        for (const [k, candidate] of lrcMap.entries()) {
          if (k.includes(titleKey) || titleKey.includes(k)) {
            matchedLrc = candidate;
            break;
          }
        }
      }

      let lyricsText: string | undefined;
      let syncedLyrics = undefined;
      let lrcFileName: string | undefined;

      if (matchedLrc?.text && matchedLrc.text.trim().length > 0) {
        lyricsText = matchedLrc.text;
        syncedLyrics = parseLrcLyrics(matchedLrc.text);
        lrcFileName = matchedLrc.name;
        matchedLyricsCount++;
      }

      tracks.push({
        id: `win-${item.id}-${fileName}`,
        title: item.title || fileName.replace(/\.[^/.]+$/, ''),
        artist: item.artist && item.artist !== '<unknown>' ? item.artist : 'Bilinmeyen Sanatçı',
        album: item.album && item.album !== '<unknown>' ? item.album : 'Bilgisayar Klasörü',
        duration: durationSec || 180,
        format,
        sampleRate,
        bitDepth,
        bitrateKbps,
        sourceType: 'file',
        objectUrl: convertNativeFilePathToUrl(item.path),
        nativePath: item.path,
        coverUrl: undefined,
        lyrics: lyricsText,
        syncedLyrics,
        lrcFileName,
        hasSeparateLrc: !!lrcFileName,
      });
    }

    return {
      canceled: !!res?.canceled,
      folderPaths: Array.isArray(res?.folderPaths) ? res.folderPaths : [],
      tracks,
      matchedLyricsCount,
    };
  },

  async pickWindowsMusicFolder(includeSubfolders = true) {
    if (typeof window === 'undefined' || !window.AuraWinNative?.pickMusicFolder) {
      return { canceled: true, folderPaths: [] as string[], tracks: [] as AudioTrack[], matchedLyricsCount: 0 };
    }
    const raw = await window.AuraWinNative.pickMusicFolder(includeSubfolders);
    return this.convertWindowsScanPayload(raw);
  },

  async scanWindowsDefaultMusic(includeSubfolders = true) {
    if (typeof window === 'undefined' || !window.AuraWinNative?.scanDefaultMusic) {
      return { canceled: false, folderPaths: [] as string[], tracks: [] as AudioTrack[], matchedLyricsCount: 0 };
    }
    const raw = await window.AuraWinNative.scanDefaultMusic(includeSubfolders);
    return this.convertWindowsScanPayload(raw);
  },

  async scanWindowsSpecificFolders(folderPaths: string[], includeSubfolders = true) {
    if (typeof window === 'undefined' || !window.AuraWinNative?.scanSpecificFolders) {
      return { canceled: false, folderPaths: [] as string[], tracks: [] as AudioTrack[], matchedLyricsCount: 0 };
    }
    const raw = await window.AuraWinNative.scanSpecificFolders(folderPaths, includeSubfolders);
    return this.convertWindowsScanPayload(raw);
  },

  async toggleWindowFullscreen(): Promise<boolean | null> {
    if (typeof window !== 'undefined' && window.AuraWinNative?.toggleFullscreen) {
      try {
        return await window.AuraWinNative.toggleFullscreen();
      } catch {}
    }
    return null;
  },

  async saveDesktopVideoLibraryJson(json: string): Promise<boolean> {
    if (typeof window !== 'undefined' && window.AuraWinNative?.saveVideoLibraryJson) {
      try {
        return await window.AuraWinNative.saveVideoLibraryJson(json);
      } catch {}
    }
    return false;
  },

  async loadDesktopVideoLibraryJson(): Promise<string | null> {
    if (typeof window !== 'undefined' && window.AuraWinNative?.loadVideoLibraryJson) {
      try {
        return await window.AuraWinNative.loadVideoLibraryJson();
      } catch {}
    }
    return null;
  },

  convertWindowsVideoPayload(items: WindowsScanVideoItem[]): VideoItem[] {
    if (!Array.isArray(items)) return [];
    const now = Date.now();
    return items.map((item, idx) => {
      const fileName = item.fileName || item.path.split(/[\\/]/).pop() || item.title || 'Video';
      const width = Number(item.width) || 0;
      const height = Number(item.height) || 0;
      return {
        id: item.id || `winvid-${now}-${idx}`,
        title: item.title || fileName.replace(/\.[^/.]+$/, ''),
        fileName,
        format: detectVideoFormat(item.path || fileName, item.mimeType || ''),
        width,
        height,
        resolutionTag: classifyVideoResolution(width, height),
        duration: Number(item.durationSec) || 0,
        sizeBytes: Number(item.sizeBytes) || 0,
        objectUrl: convertNativeFilePathToUrl(item.path),
        nativePath: item.path,
        subtitleName: item.subtitleName || undefined,
        subtitleText: item.subtitleText || undefined,
        audioCodec: item.audioCodec || undefined,
        audioSampleRate: item.audioSampleRate && item.audioSampleRate > 0 ? Number(item.audioSampleRate) : undefined,
        audioBitDepth: item.audioBitDepth || undefined,
        audioChannels: item.audioChannels && item.audioChannels > 0 ? Number(item.audioChannels) : undefined,
        audioBitrateKbps: item.audioBitrateKbps && item.audioBitrateKbps > 0 ? Number(item.audioBitrateKbps) : undefined,
        addedAt: now + idx,
      };
    });
  },

  async pickWindowsVideoFiles(): Promise<{ canceled: boolean; videos: VideoItem[] }> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.pickVideoFiles) {
      return { canceled: true, videos: [] };
    }
    try {
      const res = await window.AuraWinNative.pickVideoFiles();
      return {
        canceled: !!res?.canceled,
        videos: this.convertWindowsVideoPayload(res?.videos || []),
      };
    } catch {
      return { canceled: true, videos: [] };
    }
  },

  async pickWindowsVideoFolder(includeSubfolders = true): Promise<{
    canceled: boolean;
    folderPaths: string[];
    videos: VideoItem[];
  }> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.pickVideoFolder) {
      return { canceled: true, folderPaths: [], videos: [] };
    }
    try {
      const res = await window.AuraWinNative.pickVideoFolder(includeSubfolders);
      return {
        canceled: !!res?.canceled,
        folderPaths: Array.isArray(res?.folderPaths) ? res.folderPaths : [],
        videos: this.convertWindowsVideoPayload(res?.videos || []),
      };
    } catch {
      return { canceled: true, folderPaths: [], videos: [] };
    }
  },

  async scanWindowsDefaultVideos(includeSubfolders = true): Promise<{
    canceled: boolean;
    folderPaths: string[];
    videos: VideoItem[];
  }> {
    if (typeof window === 'undefined' || !window.AuraWinNative?.scanDefaultVideos) {
      return { canceled: false, folderPaths: [], videos: [] };
    }
    try {
      const res = await window.AuraWinNative.scanDefaultVideos(includeSubfolders);
      return {
        canceled: !!res?.canceled,
        folderPaths: Array.isArray(res?.folderPaths) ? res.folderPaths : [],
        videos: this.convertWindowsVideoPayload(res?.videos || []),
      };
    } catch {
      return { canceled: false, folderPaths: [], videos: [] };
    }
  },

  async requestVideoStoragePermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !window.AuraSubNative) return false;
    try {
      const status = JSON.parse(window.AuraSubNative.getPermissionStatus() || '{}');
      if (status.videoStorageGranted) return true;
      if (typeof window.AuraSubNative.requestVideoStoragePermission === 'function') {
        window.AuraSubNative.requestVideoStoragePermission();
      } else {
        window.AuraSubNative.requestStoragePermission();
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const updated = JSON.parse(window.AuraSubNative.getPermissionStatus() || '{}');
      return !!(updated.videoStorageGranted ?? updated.storageGranted);
    } catch {
      return false;
    }
  },

  async scanAndroidInternalVideos(): Promise<{
    videos: VideoItem[];
    permissionDenied: boolean;
  }> {
    if (typeof window === 'undefined' || !window.AuraSubNative?.scanInternalVideos) {
      return { videos: [], permissionDenied: false };
    }
    try {
      const status = JSON.parse(window.AuraSubNative.getPermissionStatus() || '{}');
      if (!(status.videoStorageGranted ?? status.storageGranted)) {
        const granted = await this.requestVideoStoragePermission();
        if (!granted) {
          return { videos: [], permissionDenied: true };
        }
      }
      const raw = window.AuraSubNative.scanInternalVideos();
      const parsed = JSON.parse(raw || '{}');
      if (parsed.permissionDenied) {
        return { videos: [], permissionDenied: true };
      }
      const list = Array.isArray(parsed.videos) ? parsed.videos : [];
      const now = Date.now();
      const videos: VideoItem[] = list
        .map((item: any, idx: number) => {
          const pathStr = typeof item.path === 'string' ? item.path : '';
          const cUri = typeof item.contentUri === 'string' ? item.contentUri : '';
          const fileName =
            item.fileName || (pathStr ? pathStr.split(/[\\/]/).pop() : '') || item.title || 'Video';
          const objectUrl = convertNativeFilePathToUrl(pathStr) || cUri;
          if (!objectUrl) return null;
          const width = Number(item.width) || 0;
          const height = Number(item.height) || 0;
          const durationSec = item.durationMs > 0 ? Math.max(1, Math.round(item.durationMs / 1000)) : 0;
          return {
            id: String(item.id || `andvid-${now}-${idx}`),
            title: item.title || fileName.replace(/\.[^/.]+$/, ''),
            fileName,
            format: detectVideoFormat(pathStr || fileName, item.mimeType || ''),
            width,
            height,
            resolutionTag: classifyVideoResolution(width, height),
            duration: durationSec,
            sizeBytes: Number(item.sizeBytes) || 0,
            objectUrl,
            nativePath: pathStr || undefined,
            contentUri: cUri || undefined,
            subtitleName: item.subtitleName || undefined,
            subtitleText: item.subtitleText || undefined,
            audioCodec: item.audioCodec || undefined,
            audioSampleRate: item.audioSampleRate > 0 ? Number(item.audioSampleRate) : undefined,
            audioBitDepth: item.audioBitDepth || undefined,
            audioChannels: item.audioChannels > 0 ? Number(item.audioChannels) : undefined,
            audioBitrateKbps: item.audioBitrateKbps > 0 ? Number(item.audioBitrateKbps) : undefined,
            addedAt: now + idx,
          } as VideoItem;
        })
        .filter((x: VideoItem | null): x is VideoItem => x !== null);
      return { videos, permissionDenied: false };
    } catch (e) {
      console.error('scanAndroidInternalVideos error:', e);
      return { videos: [], permissionDenied: false };
    }
  },

  async inspectNativeVideoAudio(
    filePath?: string,
    contentUri?: string
  ): Promise<DetectedVideoAudioInfo> {
    if (typeof window === 'undefined') return {};
    if (window.AuraWinNative?.inspectVideoAudio && filePath) {
      try {
        const res = await window.AuraWinNative.inspectVideoAudio(filePath);
        if (res && typeof res === 'object') {
          return {
            audioCodec: res.audioCodec || undefined,
            audioSampleRate: res.audioSampleRate && res.audioSampleRate > 0 ? Number(res.audioSampleRate) : undefined,
            audioBitDepth: res.audioBitDepth || undefined,
            audioChannels: res.audioChannels && res.audioChannels > 0 ? Number(res.audioChannels) : undefined,
            audioBitrateKbps: res.audioBitrateKbps && res.audioBitrateKbps > 0 ? Number(res.audioBitrateKbps) : undefined,
          };
        }
      } catch {}
    }
    if (window.AuraSubNative?.inspectVideoAudioTrack && (filePath || contentUri)) {
      try {
        const raw = window.AuraSubNative.inspectVideoAudioTrack(filePath || '', contentUri || '');
        const parsed = JSON.parse(raw || '{}');
        return {
          audioCodec: parsed.audioCodec || undefined,
          audioSampleRate: parsed.audioSampleRate > 0 ? Number(parsed.audioSampleRate) : undefined,
          audioBitDepth: parsed.audioBitDepth || undefined,
          audioChannels: parsed.audioChannels > 0 ? Number(parsed.audioChannels) : undefined,
          audioBitrateKbps: parsed.audioBitrateKbps > 0 ? Number(parsed.audioBitrateKbps) : undefined,
        };
      } catch {}
    }
    return {};
  },

  async openVideoInExternalPlayer(filePath?: string, contentUri?: string): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (window.AuraWinNative?.openExternalMedia && filePath) {
      try {
        return await window.AuraWinNative.openExternalMedia(filePath);
      } catch {}
    }
    if (window.AuraSubNative?.openVideoExternal && (filePath || contentUri)) {
      try {
        return !!window.AuraSubNative.openVideoExternal(filePath || '', contentUri || '');
      } catch {}
    }
    return false;
  },
};
