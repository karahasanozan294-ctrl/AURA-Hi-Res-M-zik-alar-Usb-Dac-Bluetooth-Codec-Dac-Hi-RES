export type AudioFormat = 'FLAC' | 'ALAC' | 'MP3' | 'MP4' | 'WAV' | 'AAC' | 'OGG' | 'DSF' | 'DFF';

export type BitDepth = '16' | '24' | '32';

export type AudioOutputDriver = 'audiotrack' | 'aaudio' | 'hires' | 'opensles';

export type AudioSignalPathMode =
  | 'idle'
  | 'web-audio'
  | 'native-direct'
  | 'windows-native'
  | 'html-fallback';

export type SampleFormatMode = 'codec' | 'auto' | '16' | '24' | '32' | 'float32' | '32_8_24';

export type SampleRateMode = 'follow' | 'codec' | 'auto' | 'fixed';

export type Pipeline64Mode = 'auto' | 'enabled' | 'disabled';

export type DsdPlaybackMode = 'auto' | 'dop' | 'dsd_to_pcm';

export type CrossfeedMode = 'off' | 'light' | 'bs2b' | 'studio';

export type UpsamplingTargetRate = 'original' | 88200 | 96000 | 176400 | 192000;

export type TargetSampleRate = 44100 | 48000 | 88200 | 96000 | 176400 | 192000 | 384000 | 748000;

export type BluetoothCodec = 'LDAC' | 'LHDC' | 'APTX_LOSSLESS' | 'APTX_HD' | 'AAC' | 'DIRECT_BYPASS';

export type DynamicBassMode = 'subtle' | 'punch' | 'club' | 'seismic';

export type DolbyAudioProfile = 'dynamic' | 'movie' | 'music' | 'game' | 'voice' | 'custom';

export interface DolbyAudioConfig {
  enabled: boolean;
  profile: DolbyAudioProfile;
  surroundVirtualizer: number; // 0 to 100% (Mid/Side stereo expansion & spatial field)
  dialogueEnhancer: number; // 0 to 100% (Vocal clarity boost around 1.8-3.2 kHz)
  bassEnhancer: number; // 0 to 100% (Acoustic sub-warmth contour around 75 Hz)
  volumeLeveler: boolean; // Broadcast dynamics leveling for consistent loudness
  intelligentEq: boolean; // Profile-tuned acoustic EQ contour
}

export type ViperProfile =
  | 'audiophile'
  | 'basshead'
  | 'vocal_tube'
  | 'stage_3d'
  | 'balanced'
  | 'custom';

export type ViperBassMode = 'natural' | 'pure' | 'subwoofer';
export type ViperClarityMode = 'natural' | 'ozone' | 'xhifi';
export type ViperConvolverPreset =
  | 'studio_monitor'
  | 'tube_preamp'
  | 'concert_hall'
  | 'club_rig'
  | 'vinyl_master';

export interface ViperConfig {
  enabled: boolean;
  profile: ViperProfile;
  convolverEnabled: boolean;
  convolverPreset: ViperConvolverPreset;
  convolverMix: number; // 0 to 100%
  viperBassEnabled: boolean;
  viperBassMode: ViperBassMode;
  viperBassFreqHz: number; // 40 to 100 Hz
  viperBassGainDb: number; // 0 to 16 dB
  viperClarityEnabled: boolean;
  viperClarityMode: ViperClarityMode;
  viperClarityGainDb: number; // 0 to 14 dB
  fieldSurroundEnabled: boolean;
  fieldSurroundDepth: number; // 0 to 100%
  fieldSurroundMidImage: number; // 0 to 100%
  differentialSurroundEnabled: boolean;
  differentialDelayMs: number; // 2 to 20 ms
  dynamicSystemEnabled: boolean;
  dynamicSystemStrength: number; // 0 to 100%
  tubeSimulatorEnabled: boolean;
  cureTechEnabled: boolean;
  viperDynamicBassEnabled: boolean;
  viperDynamicBassGainDb: number; // 0 to 16 dB
  viperDynamicBassPunch: number; // 0 to 100%
  viperDynamicBassCutoffHz: number; // 45 to 150 Hz
}

export interface UsbDacDevice {
  id: string;
  name: string;
  vendorId?: string;
  productId?: string;
  supportedRates: TargetSampleRate[];
  supportedBits: BitDepth[];
  isConnected: boolean;
  isExclusiveDirect: boolean; // Direct USB Audio Class 2.0 (AudioFlinger/WASAPI Bypass)
  dsdSupport: boolean;
  clockJitterPicoSec: number;
}

export interface LyricLine {
  time: number; // in seconds
  text: string;
}

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // in seconds
  format: AudioFormat;
  sampleRate: number; // e.g. 48000, 96000, 192000
  bitDepth: BitDepth;
  bitrateKbps: number;
  sourceType: 'demo' | 'file' | 'gdrive';
  file?: File;
  objectUrl?: string;
  nativePath?: string; // Absolute device storage path for native Android AudioTrack Direct Bypass
  contentUri?: string; // Android MediaStore content:// URI for reliable Scoped Storage access
  driveFileId?: string; // Google Drive file ID for authenticated streaming
  driveMimeType?: string; // Original MIME type reported by Google Drive
  driveSizeBytes?: number; // Byte size in Google Drive
  driveFolderName?: string; // Parent folder name in Google Drive for library grouping
  buffer?: AudioBuffer;
  coverColor?: string;
  coverUrl?: string; // Album cover image (base64 data URL, blob URL, or embedded ID3 art)
  lyrics?: string; // Plain text or LRC format lyrics
  syncedLyrics?: LyricLine[]; // Parsed synchronized lyrics
  lrcFileName?: string; // Name of matched / embedded separate .lrc file
  hasSeparateLrc?: boolean; // Flag indicating track has its own distinct lyric file
  genre?: string;
  year?: string;
  addedAt?: number;
  bpm?: number;
}

export interface EqualizerBand {
  frequency: number;
  gain: number; // -12dB to +12dB
  label: string;
}

export interface SubwooferConfig {
  enabled: boolean;
  gainDb: number; // 0 to 24 dB
  cutoffHz: number; // 20 to 160 Hz
  dynamicBassEnabled: boolean;
  dynamicBassPunch: number; // 0 to 100%
  dynamicBassLevel: number; // 0 to 18 dB (Dinamik bas seviyesi)
  dynamicBassMode: DynamicBassMode;
  dynamicThresholdDb: number; // -30 to -6 dB
  resonanceQ: number; // 0.707 to 2.5
  phaseInvert: boolean;
}

export interface DacConfig {
  bitDepth: BitDepth;
  targetSampleRate: TargetSampleRate;
  dither: 'none' | 'tpdf';
  noiseShapingEnabled?: boolean;
  upsamplingTargetRate?: UpsamplingTargetRate;
  oversamplingFactor: number; // 1x, 2x, 4x, 8x, 16x
  hardwareBypassEnabled: boolean; // Donanım mikseri bypass (Direct DAC)
  usbDacMode: boolean; // USB DAC Direct Output Mode
  selectedUsbDac?: UsbDacDevice;
  bitPerfectTransfer: boolean;
  outputDriver?: AudioOutputDriver;
  sampleFormatMode?: SampleFormatMode;
  sampleRateMode?: SampleRateMode;
  pipeline64Bit?: Pipeline64Mode;
  dsdPlaybackMode?: DsdPlaybackMode;
  audioDuckingEnabled?: boolean;
  audioDuckingLevelPct?: number; // 10 to 50 (default 20%)
}

export interface BluetoothCodecConfig {
  codec: BluetoothCodec;
  sampleRate: 48000 | 96000 | 192000;
  bitDepth: BitDepth;
  bitrateKbps: number;
  isHardwareBypassed: boolean;
  adaptiveBitrate: boolean;
}

export interface DynamicBassAnalysis {
  subBassEnergy: number; // 20-60 Hz (0 to 100%)
  midBassEnergy: number; // 60-120 Hz (0 to 100%)
  upperBassEnergy: number; // 120-250 Hz (0 to 100%)
  bassCrestFactorDb: number; // Tepe/RMS dinamik aralık oranı
  dynamicCompressionDb: number; // Dinamik bas sıkıştırma / headroom
  harmonicSaturation: number; // 2./3. harmonik doygunluk
}

export interface EqualizerPreset {
  id: string;
  name: string;
  gains: number[]; // 10 bands
}

export type DjCrossfadeBars = 4 | 8 | 16;

export interface PlaybackTransitionConfig {
  crossfadeEnabled: boolean;
  crossfadeDuration: number; // in seconds (0 to 12s)
  bufferAheadEnabled: boolean;
  gaplessEnabled: boolean;
  smartDjEnabled?: boolean;
  tempoSyncEnabled?: boolean;
  djCrossfadeBars?: DjCrossfadeBars;
}

export type ColorMode = 'dark' | 'light';

export type ThemeId =
  | 'amber'
  | 'emerald'
  | 'cyan'
  | 'purple'
  | 'crimson'
  | 'sapphire'
  | 'rosegold'
  | 'oled';

export type DesignSkinId =
  | 'obsidian_studio'
  | 'liquid_glass'
  | 'vinyl_hi_fi'
  | 'pure_oled'
  | 'cyber_prism'
  | 'walkman_reference'
  | 'bento_spatial';

export interface AppDesignPreset {
  id: DesignSkinId;
  name: string;
  subtitle: string;
  badge: string;
  recommendedTheme: ThemeId;
  previewDarkBg: string;
  previewDarkCard: string;
  previewLightBg: string;
  previewLightCard: string;
  previewAccent: string;
  cardRadiusClass: string;
}

export interface AppTheme {
  id: ThemeId;
  name: string;
  primaryColor: string; // Hex for visualizer & meters
  primaryClass: string; // Tailwind text color
  bgClass: string; // Tailwind background button
  borderClass: string;
  glowClass: string;
  accentHex: string;
}

export interface SleepTimerConfig {
  isActive: boolean;
  durationMinutes: number;
  remainingSeconds: number;
  totalSeconds: number;
  stopOnTrackEnd: boolean;
  fadeOut: boolean;
  powerSaveOnComplete: boolean;
}

export type PequeFilterType = 'lowshelf' | 'peaking' | 'highshelf';

export interface ParametricEqBand {
  id: string;
  type: PequeFilterType;
  frequency: number; // 20 to 20000 Hz
  gain: number; // -24 to +24 dB
  q: number; // 0.1 to 10.0
  enabled: boolean;
}

export interface HeadphoneProfile {
  id: string;
  name: string;
  preAmp: number;
  bands: Array<{
    type: PequeFilterType;
    frequency: number;
    gain: number;
    q: number;
  }>;
}

export interface ParametricEqConfig {
  enabled: boolean;
  selectedProfileId: string;
  preAmpDb: number;
  bands: ParametricEqBand[];
}

export type AcousticRoomPreset = 'off' | 'studio' | 'car' | 'hall';

export interface BinauralAcousticConfig {
  crossfeedEnabled: boolean;
  crossfeedMode?: CrossfeedMode;
  crossfeedLevel: number;
  roomPreset: AcousticRoomPreset;
}

export interface MidSideConfig {
  enabled: boolean;
  midGainDb: number; // -12 to +12 dB (Vokal / Orta)
  sideGainDb: number; // -12 to +12 dB (Stereo Genişlik / Yan)
}

export interface DeviceAudioProfileSettings {
  eqBands: EqualizerBand[];
  parametricEqConfig: ParametricEqConfig;
  preAmpGainDb: number;
  subConfig: SubwooferConfig;
  dolbyConfig: DolbyAudioConfig;
  viperConfig: ViperConfig;
  binauralConfig: BinauralAcousticConfig;
  midSideConfig?: MidSideConfig;
  limiterEnabled: boolean;
}

