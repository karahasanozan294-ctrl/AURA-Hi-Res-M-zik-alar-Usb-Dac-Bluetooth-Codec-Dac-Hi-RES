import {
  AcousticRoomPreset,
  AudioTrack,
  BinauralAcousticConfig,
  BitDepth,
  BluetoothCodec,
  BluetoothCodecConfig,
  CrossfeedMode,
  DacConfig,
  DeviceAudioProfileSettings,
  DolbyAudioConfig,
  DolbyAudioProfile,
  DynamicBassAnalysis,
  DynamicBassMode,
  EqualizerBand,
  HeadphoneProfile,
  MidSideConfig,
  ParametricEqBand,
  ParametricEqConfig,
  PequeFilterType,
  PlaybackTransitionConfig,
  SubwooferConfig,
  TargetSampleRate,
  UpsamplingTargetRate,
  UsbDacDevice,
  ViperBassMode,
  ViperClarityMode,
  ViperConfig,
  ViperConvolverPreset,
  ViperProfile,
} from '../types/audio';
import { resolveCrossfeedParams } from './dspProcessors';
import { AutoEqDatabaseEntry, findAutoEqEntryById } from './autoEqDatabase';
import {
  generateAcousticBassTrack,
  generateCyberpunkSynthTrack,
  generateSubwooferTestTrack,
} from './audioSynthesizer';
import { convertNativeFilePathToUrl, NativeBridge, NativePlaybackState } from '../utils/nativeBridge';
import { isUsableCoverUrl } from '../utils/metadataFetcher';
import { extractMetadataFromFile, parseLrcLyrics } from '../utils/lyricsParser';
import { DriveAuthError, fetchDriveFileBlob, getDriveAccessTokenSync } from '../utils/googleDrive';
import {
  calculateSmartDjCrossfadeSeconds,
  computeTempoSyncRatio,
  detectTrackBpm,
  getCachedTrackBpm,
} from './bpmAnalyzer';
import {
  decodeDsdBufferToPcm64,
  formatDsdMultiplierLabel,
  isDsdTrack,
  parseDsdHeader,
  resolveEffectiveDsdMode,
} from './dsdDecoder';

function getCoverSignature(url: string): string {
  if (!url) return 'none';
  let h = 2166136261;
  const step = url.length > 256 ? Math.floor(url.length / 64) : 1;
  for (let i = 0; i < url.length; i += step) {
    h ^= url.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${url.length}:${(h >>> 0).toString(36)}`;
}

export const EQ_FREQUENCIES = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS = [
  { id: 'flat', name: 'Düz (Flat)', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'mega-sub', name: 'Subwoofer Bombası', gains: [9, 8, 5, 2, 0, -1, 0, 2, 4, 5] },
  { id: 'deep-bass', name: 'Derin Bas & Vuruş', gains: [7, 6, 4, 1, 0, 0, 1, 3, 3, 2] },
  { id: 'edm', name: 'Elektronik / EDM', gains: [6, 5, 2, 0, -1, 1, 3, 5, 6, 5] },
  { id: 'rock', name: 'Rock & Metal', gains: [4, 3, 1, -1, -1, 1, 3, 4, 5, 4] },
  { id: 'jazz', name: 'Caz & Akustik', gains: [3, 2, 0, 1, 2, 2, 1, 2, 3, 4] },
  { id: 'vocal', name: 'Vokal Netliği', gains: [-2, -2, -1, 1, 3, 4, 4, 3, 2, 1] },
  { id: 'night', name: 'Gece Dinleme (Loudness)', gains: [5, 4, 2, 0, 0, 1, 2, 3, 4, 3] },
];

export const HEADPHONE_PROFILES: HeadphoneProfile[] = [
  {
    id: 'flat',
    name: 'Düz / Varsayılan (Flat)',
    preAmp: 0,
    bands: [
      { type: 'lowshelf', frequency: 60, gain: 0, q: 0.71 },
      { type: 'peaking', frequency: 250, gain: 0, q: 1.41 },
      { type: 'peaking', frequency: 1000, gain: 0, q: 1.41 },
      { type: 'peaking', frequency: 4000, gain: 0, q: 1.41 },
      { type: 'highshelf', frequency: 10000, gain: 0, q: 0.71 },
    ],
  },
  {
    id: 'sony_wh1000xm4',
    name: 'Sony WH-1000XM4 (AutoEQ Harman)',
    preAmp: -4.2,
    bands: [
      { type: 'lowshelf', frequency: 40, gain: 3.5, q: 0.71 },
      { type: 'peaking', frequency: 230, gain: -2.1, q: 1.41 },
      { type: 'peaking', frequency: 1850, gain: 3.8, q: 2.00 },
      { type: 'peaking', frequency: 4500, gain: -4.5, q: 2.50 },
      { type: 'highshelf', frequency: 10000, gain: 2.0, q: 0.71 },
    ],
  },
  {
    id: 'airpods_pro_2',
    name: 'Apple AirPods Pro 2 (AutoEQ)',
    preAmp: -3.5,
    bands: [
      { type: 'lowshelf', frequency: 50, gain: 2.0, q: 0.71 },
      { type: 'peaking', frequency: 420, gain: -1.5, q: 1.41 },
      { type: 'peaking', frequency: 2500, gain: 2.5, q: 1.80 },
      { type: 'peaking', frequency: 6000, gain: -3.0, q: 2.20 },
      { type: 'highshelf', frequency: 12000, gain: 1.5, q: 0.71 },
    ],
  },
  {
    id: 'sennheiser_hd650',
    name: 'Sennheiser HD 650 (AutoEQ)',
    preAmp: -2.8,
    bands: [
      { type: 'lowshelf', frequency: 70, gain: 4.0, q: 0.71 },
      { type: 'peaking', frequency: 150, gain: -1.0, q: 1.00 },
      { type: 'peaking', frequency: 3200, gain: 2.2, q: 1.41 },
      { type: 'peaking', frequency: 5500, gain: -2.5, q: 2.00 },
      { type: 'highshelf', frequency: 10000, gain: 1.0, q: 0.71 },
    ],
  },
  {
    id: 'jbl_tune_510bt',
    name: 'JBL Tune 510BT (AutoEQ)',
    preAmp: -5.0,
    bands: [
      { type: 'lowshelf', frequency: 45, gain: 4.5, q: 0.71 },
      { type: 'peaking', frequency: 200, gain: -3.0, q: 1.20 },
      { type: 'peaking', frequency: 1200, gain: 2.0, q: 1.50 },
      { type: 'peaking', frequency: 4800, gain: -4.0, q: 2.00 },
      { type: 'highshelf', frequency: 9000, gain: 2.5, q: 0.71 },
    ],
  },
  {
    id: 'audiotechnica_m50x',
    name: 'Audio-Technica ATH-M50x (AutoEQ)',
    preAmp: -4.5,
    bands: [
      { type: 'lowshelf', frequency: 60, gain: 3.0, q: 0.71 },
      { type: 'peaking', frequency: 250, gain: -2.0, q: 1.41 },
      { type: 'peaking', frequency: 3500, gain: 3.5, q: 2.00 },
      { type: 'peaking', frequency: 7500, gain: -3.5, q: 2.50 },
      { type: 'highshelf', frequency: 10000, gain: 1.5, q: 0.71 },
    ],
  },
  {
    id: 'moondrop_blessing3',
    name: 'Moondrop Blessing 3 (AutoEQ)',
    preAmp: -3.0,
    bands: [
      { type: 'lowshelf', frequency: 40, gain: 1.5, q: 0.71 },
      { type: 'peaking', frequency: 300, gain: -1.0, q: 1.41 },
      { type: 'peaking', frequency: 2200, gain: 2.8, q: 1.80 },
      { type: 'peaking', frequency: 5500, gain: -2.0, q: 2.20 },
      { type: 'highshelf', frequency: 11000, gain: 1.0, q: 0.71 },
    ],
  },
];

export function parseAutoEqTxt(text: string): { preAmp: number; bands: Array<{ type: PequeFilterType; frequency: number; gain: number; q: number }> } {
  let preAmp = 0;
  const bands: Array<{ type: PequeFilterType; frequency: number; gain: number; q: number }> = [];

  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.toLowerCase().startsWith('preamp:')) {
      const match = trimmed.match(/preamp:\s*([+-]?\d*\.?\d+)\s*db/i) || trimmed.match(/preamp:\s*([+-]?\d*\.?\d+)/i);
      if (match) {
        preAmp = parseFloat(match[1]);
      }
    } else if (/^filter\s+\d+:/i.test(trimmed) || /fc\s+\d+/i.test(trimmed) || /\b(pk|ls|hs|peaking|lowshelf|highshelf)\b/i.test(trimmed)) {
      const typeMatch = trimmed.match(/\b(pk|ls|hs|peaking|lowshelf|highshelf|low_shelf|high_shelf)\b/i);
      const fcMatch = trimmed.match(/\bfc\s*([+-]?\d*\.?\d+)/i) || trimmed.match(/([+-]?\d*\.?\d+)\s*hz/i);
      const gainMatch = trimmed.match(/\bgain\s*([+-]?\d*\.?\d+)/i);
      const qMatch = trimmed.match(/\bq\s*([+-]?\d*\.?\d+)/i);

      if (fcMatch && gainMatch) {
        let t: PequeFilterType = 'peaking';
        if (typeMatch) {
          const rawT = typeMatch[1].toLowerCase();
          if (rawT.includes('ls') || rawT.includes('low')) t = 'lowshelf';
          else if (rawT.includes('hs') || rawT.includes('high')) t = 'highshelf';
          else t = 'peaking';
        }
        const frequency = parseFloat(fcMatch[1]);
        const gain = parseFloat(gainMatch[1]);
        const q = qMatch ? parseFloat(qMatch[1]) : 1.41;
        if (!isNaN(frequency) && !isNaN(gain)) {
          bands.push({ type: t, frequency, gain, q });
        }
      }
    }
  }

  return { preAmp, bands };
}

export const DOLBY_PROFILES: Record<
  Exclude<DolbyAudioProfile, 'custom'>,
  Omit<DolbyAudioConfig, 'enabled' | 'profile'>
> = {
  dynamic: {
    surroundVirtualizer: 65,
    dialogueEnhancer: 45,
    bassEnhancer: 50,
    volumeLeveler: true,
    intelligentEq: true,
  },
  movie: {
    surroundVirtualizer: 90,
    dialogueEnhancer: 75,
    bassEnhancer: 70,
    volumeLeveler: true,
    intelligentEq: true,
  },
  music: {
    surroundVirtualizer: 55,
    dialogueEnhancer: 25,
    bassEnhancer: 60,
    volumeLeveler: false,
    intelligentEq: true,
  },
  game: {
    surroundVirtualizer: 95,
    dialogueEnhancer: 55,
    bassEnhancer: 65,
    volumeLeveler: true,
    intelligentEq: true,
  },
  voice: {
    surroundVirtualizer: 15,
    dialogueEnhancer: 95,
    bassEnhancer: 10,
    volumeLeveler: true,
    intelligentEq: true,
  },
};

export const VIPER_PROFILES: Record<
  Exclude<ViperProfile, 'custom'>,
  Omit<ViperConfig, 'enabled' | 'profile'>
> = {
  balanced: {
    convolverEnabled: true,
    convolverPreset: 'studio_monitor',
    convolverMix: 25,
    viperBassEnabled: true,
    viperBassMode: 'natural',
    viperBassFreqHz: 60,
    viperBassGainDb: 4,
    viperClarityEnabled: true,
    viperClarityMode: 'natural',
    viperClarityGainDb: 4,
    fieldSurroundEnabled: true,
    fieldSurroundDepth: 40,
    fieldSurroundMidImage: 55,
    differentialSurroundEnabled: false,
    differentialDelayMs: 5,
    dynamicSystemEnabled: true,
    dynamicSystemStrength: 45,
    tubeSimulatorEnabled: false,
    cureTechEnabled: false,
    viperDynamicBassEnabled: true,
    viperDynamicBassGainDb: 4,
    viperDynamicBassPunch: 50,
    viperDynamicBassCutoffHz: 85,
  },
  audiophile: {
    convolverEnabled: true,
    convolverPreset: 'studio_monitor',
    convolverMix: 35,
    viperBassEnabled: true,
    viperBassMode: 'pure',
    viperBassFreqHz: 55,
    viperBassGainDb: 5,
    viperClarityEnabled: true,
    viperClarityMode: 'xhifi',
    viperClarityGainDb: 6,
    fieldSurroundEnabled: true,
    fieldSurroundDepth: 50,
    fieldSurroundMidImage: 65,
    differentialSurroundEnabled: true,
    differentialDelayMs: 5,
    dynamicSystemEnabled: true,
    dynamicSystemStrength: 60,
    tubeSimulatorEnabled: false,
    cureTechEnabled: true,
    viperDynamicBassEnabled: true,
    viperDynamicBassGainDb: 4.5,
    viperDynamicBassPunch: 45,
    viperDynamicBassCutoffHz: 75,
  },
  basshead: {
    convolverEnabled: true,
    convolverPreset: 'club_rig',
    convolverMix: 40,
    viperBassEnabled: true,
    viperBassMode: 'subwoofer',
    viperBassFreqHz: 52,
    viperBassGainDb: 11,
    viperClarityEnabled: true,
    viperClarityMode: 'ozone',
    viperClarityGainDb: 5,
    fieldSurroundEnabled: true,
    fieldSurroundDepth: 65,
    fieldSurroundMidImage: 45,
    differentialSurroundEnabled: true,
    differentialDelayMs: 8,
    dynamicSystemEnabled: true,
    dynamicSystemStrength: 80,
    tubeSimulatorEnabled: true,
    cureTechEnabled: false,
    viperDynamicBassEnabled: true,
    viperDynamicBassGainDb: 10,
    viperDynamicBassPunch: 85,
    viperDynamicBassCutoffHz: 95,
  },
  vocal_tube: {
    convolverEnabled: true,
    convolverPreset: 'tube_preamp',
    convolverMix: 45,
    viperBassEnabled: true,
    viperBassMode: 'natural',
    viperBassFreqHz: 65,
    viperBassGainDb: 3,
    viperClarityEnabled: true,
    viperClarityMode: 'xhifi',
    viperClarityGainDb: 7,
    fieldSurroundEnabled: true,
    fieldSurroundDepth: 35,
    fieldSurroundMidImage: 80,
    differentialSurroundEnabled: false,
    differentialDelayMs: 4,
    dynamicSystemEnabled: true,
    dynamicSystemStrength: 35,
    tubeSimulatorEnabled: true,
    cureTechEnabled: true,
    viperDynamicBassEnabled: true,
    viperDynamicBassGainDb: 2.5,
    viperDynamicBassPunch: 35,
    viperDynamicBassCutoffHz: 80,
  },
  stage_3d: {
    convolverEnabled: true,
    convolverPreset: 'concert_hall',
    convolverMix: 55,
    viperBassEnabled: true,
    viperBassMode: 'pure',
    viperBassFreqHz: 60,
    viperBassGainDb: 6,
    viperClarityEnabled: true,
    viperClarityMode: 'ozone',
    viperClarityGainDb: 6,
    fieldSurroundEnabled: true,
    fieldSurroundDepth: 90,
    fieldSurroundMidImage: 55,
    differentialSurroundEnabled: true,
    differentialDelayMs: 12,
    dynamicSystemEnabled: true,
    dynamicSystemStrength: 70,
    tubeSimulatorEnabled: false,
    cureTechEnabled: true,
    viperDynamicBassEnabled: true,
    viperDynamicBassGainDb: 6,
    viperDynamicBassPunch: 60,
    viperDynamicBassCutoffHz: 90,
  },
};

const STORAGE_KEYS = {
  SUBWOOFER: 'aurasub_sub_config',
  DOLBY: 'aurasub_dolby_config',
  VIPER: 'aurasub_viper_config',
  BINAURAL: 'aurasub_binaural_config',
  MID_SIDE: 'aurasub_mid_side_config',
  DAC: 'aurasub_dac_config',
  BLUETOOTH: 'aurasub_bluetooth_config',
  TRANSITION: 'aurasub_transition_config',
  VOLUME: 'aurasub_volume',
  PREAMP: 'aurasub_preamp',
  LIMITER: 'aurasub_limiter',
  EQ: 'aurasub_eq_bands',
  PEQ: 'aurasub_peq_config',
  OUTPUT_SINK: 'aurasub_output_sink_id',
  WIN_AUDIO_MODE: 'aurasub_win_audio_mode',
};

function loadStoredConfig<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    const parsed = JSON.parse(raw);
    if (typeof defaultValue === 'object' && defaultValue !== null && !Array.isArray(defaultValue)) {
      return { ...defaultValue, ...parsed };
    }
    return parsed as T;
  } catch (e) {
    console.warn(`Error reading ${key} from storage:`, e);
    return defaultValue;
  }
}

function saveStoredConfig<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Error saving ${key} to storage:`, e);
  }
}

class AudioEngine {
  private ctx: AudioContext | null = null;

  // Dual Decks for True Gapless Playback & Seamless Crossfading
  private deckA: HTMLAudioElement | null = null;
  private deckB: HTMLAudioElement | null = null;
  private directFallbackAudio: HTMLAudioElement | null = null;
  private isDirectHtmlFallback = false;
  private mediaSourceA: MediaElementAudioSourceNode | null = null;
  private mediaSourceB: MediaElementAudioSourceNode | null = null;
  private deckAGain: GainNode | null = null;
  private deckBGain: GainNode | null = null;
  public activeDeck: 'A' | 'B' = 'A';

  // Demo Buffer Sources
  private bufferSourceA: AudioBufferSourceNode | null = null;
  private bufferSourceB: AudioBufferSourceNode | null = null;
  private isBufferPlaying = false;
  private bufferStartTime = 0;
  private currentBuffer: AudioBuffer | null = null;
  private nextBuffer: AudioBuffer | null = null;

  // DSP Node Chain
  private preAmpGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  
  // Subwoofer Branch
  private subFilter1: BiquadFilterNode | null = null;
  private subFilter2: BiquadFilterNode | null = null;
  private subPreDriveGain: GainNode | null = null;
  private subWaveShaper: WaveShaperNode | null = null;
  private subCompressor: DynamicsCompressorNode | null = null;
  private subDynamicLevelGain: GainNode | null = null;
  private subGain: GainNode | null = null;
  private subAnalyser: AnalyserNode | null = null;

  // Main Branch
  private mainBranchGain: GainNode | null = null;
  
  // Master Chain & Dolby Audio DSP Branch
  private sumNode: GainNode | null = null;
  private dolbyBassShelf: BiquadFilterNode | null = null;
  private dolbyDialoguePeak: BiquadFilterNode | null = null;
  private dolbyAirShelf: BiquadFilterNode | null = null;
  private dolbySplitter: ChannelSplitterNode | null = null;
  private dolbyMerger: ChannelMergerNode | null = null;
  private dolbyDirectGainL: GainNode | null = null;
  private dolbyDirectGainR: GainNode | null = null;
  private dolbyCrossGainRtoL: GainNode | null = null;
  private dolbyCrossGainLtoR: GainNode | null = null;
  private dolbySpatialBandpass: BiquadFilterNode | null = null;
  private dolbyDelayL: DelayNode | null = null;
  private dolbyDelayR: DelayNode | null = null;
  private dolbySpatialWetL: GainNode | null = null;
  private dolbySpatialWetR: GainNode | null = null;
  private dolbyLeveler: DynamicsCompressorNode | null = null;
  private dolbyMakeupGain: GainNode | null = null;

  // ViPER4Android FX DSP Branch
  private viperBassShelf: BiquadFilterNode | null = null;
  private viperBassPunchPeak: BiquadFilterNode | null = null;
  private viperDynBassLp: BiquadFilterNode | null = null;
  private viperDynBassShaper: WaveShaperNode | null = null;
  private viperDynBassComp: DynamicsCompressorNode | null = null;
  private viperDynBassGain: GainNode | null = null;
  private viperDynBassSum: GainNode | null = null;
  private viperClarityFilter: BiquadFilterNode | null = null;
  private viperClarityAirFilter: BiquadFilterNode | null = null;
  private viperDynamicLowShelf: BiquadFilterNode | null = null;
  private viperDynamicHighShelf: BiquadFilterNode | null = null;
  private viperCureFilter: BiquadFilterNode | null = null;
  private viperTubeShaper: WaveShaperNode | null = null;
  private viperDryGain: GainNode | null = null;
  private viperConvolver: ConvolverNode | null = null;
  private viperWetGain: GainNode | null = null;
  private viperConvSum: GainNode | null = null;
  private viperSplitter: ChannelSplitterNode | null = null;
  private viperMerger: ChannelMergerNode | null = null;
  private viperDirectGainL: GainNode | null = null;
  private viperDirectGainR: GainNode | null = null;
  private viperCrossGainRtoL: GainNode | null = null;
  private viperCrossGainLtoR: GainNode | null = null;
  private viperDiffDelayR: DelayNode | null = null;
  private viperOutGain: GainNode | null = null;
  private activeViperConvolverPreset: ViperConvolverPreset | '' = '';
  private activeViperConvolverSr = 0;

  // Binaural Crossfeed & Oda Akustiği (Room Acoustics) Nodes
  private binauralSplitter: ChannelSplitterNode | null = null;
  private binauralMerger: ChannelMergerNode | null = null;
  private binauralDirectL: GainNode | null = null;
  private binauralDirectR: GainNode | null = null;
  private binauralCrossRtoL: GainNode | null = null;
  private binauralCrossLtoR: GainNode | null = null;
  private binauralCrossFilterL: BiquadFilterNode | null = null;
  private binauralCrossFilterR: BiquadFilterNode | null = null;
  private binauralDelayRtoL: DelayNode | null = null;
  private binauralDelayLtoR: DelayNode | null = null;
  private binauralDryGain: GainNode | null = null;
  private binauralRoomConvolver: ConvolverNode | null = null;
  private binauralWetGain: GainNode | null = null;
  private binauralRoomSum: GainNode | null = null;
  private activeBinauralRoomPreset: AcousticRoomPreset | '' = '';
  private activeBinauralRoomSr = 0;

  // Mid/Side (Orta/Yan) Stereo Matrix Nodes
  private msSplitter: ChannelSplitterNode | null = null;
  private msMidL: GainNode | null = null;
  private msMidR: GainNode | null = null;
  private msSideL: GainNode | null = null;
  private msSideR: GainNode | null = null;
  private msMidGain: GainNode | null = null;
  private msSideGain: GainNode | null = null;
  private msSideToL: GainNode | null = null;
  private msSideToR: GainNode | null = null;
  private msMerger: ChannelMergerNode | null = null;

  // Live DR / LUFS rolling telemetry smoothing
  private smoothLufs = -70;
  private smoothDrDb = 0;

  private limiterNode: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;

  // Analysers & Metering
  private splitterNode: ChannelSplitterNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;

  // State
  private currentTrack: AudioTrack | null = null;
  public isPlaying = false;
  public isNativeDirectPlaying = false;
  public isWinNativePlaying = false;
  public winAudioMode: 'auto' | 'webaudio' | 'winnative' = loadStoredConfig<
    'auto' | 'webaudio' | 'winnative'
  >(STORAGE_KEYS.WIN_AUDIO_MODE, 'auto');
  private nativeLoadedTrackId = '';
  private winNativeLoadedTrackId = '';
  private winStatePollInflight = false;
  private lastWinStatePollMs = 0;
  private lastWinDefaultDeviceId = '';
  private lastWinDefaultDeviceName = '';
  public nativeDirectState: NativePlaybackState | null = null;
  public currentTime = 0;
  public duration = 0;
  public volume = loadStoredConfig<number>(STORAGE_KEYS.VOLUME, 0.85);
  public isMuted = false;
  public preAmpGainDb = loadStoredConfig<number>(STORAGE_KEYS.PREAMP, 0);
  public limiterEnabled = loadStoredConfig<boolean>(STORAGE_KEYS.LIMITER, true);
  public selectedSinkId = loadStoredConfig<string>(STORAGE_KEYS.OUTPUT_SINK, '');
  private deviceChangeDebounceTimer: number | null = null;

  // Buffer-Ahead & Crossfade Architecture (Persisted)
  public transitionConfig: PlaybackTransitionConfig = (() => {
    const loaded = loadStoredConfig<PlaybackTransitionConfig>(STORAGE_KEYS.TRANSITION, {
      crossfadeEnabled: true,
      crossfadeDuration: 3.0,
      bufferAheadEnabled: true,
      gaplessEnabled: true,
      smartDjEnabled: true,
      tempoSyncEnabled: true,
      djCrossfadeBars: 4,
    });
    return {
      crossfadeEnabled: loaded.crossfadeEnabled ?? true,
      crossfadeDuration: loaded.crossfadeDuration ?? 3.0,
      bufferAheadEnabled: loaded.bufferAheadEnabled ?? true,
      gaplessEnabled: loaded.gaplessEnabled ?? true,
      smartDjEnabled: loaded.smartDjEnabled ?? true,
      tempoSyncEnabled: loaded.tempoSyncEnabled ?? true,
      djCrossfadeBars: loaded.djCrossfadeBars === 8 || loaded.djCrossfadeBars === 16 ? loaded.djCrossfadeBars : 4,
    };
  })();
  public isTransitioning = false;
  public nextTrack: AudioTrack | null = null;
  private isNextTrackBuffered = false;
  private playlistTracks: AudioTrack[] = [];
  private isShuffle = false;
  private repeatMode: 'off' | 'all' | 'one' = 'all';
  private transitionTimer: number | null = null;
  private highResTicker: number | null = null;

  // Smart DJ Auto-Mix & BPM Analysis State
  public currentTrackBpm: number | null = null;
  public nextTrackBpm: number | null = null;
  public isAnalyzingBpm = false;
  public activeTempoSyncRatio: number | null = null;
  private tempoSyncTimer: number | null = null;
  private bpmAnalysisSeq = 0;

  // Subwoofer Bass Engine & Cutoff Configuration (Persisted)
  public subConfig: SubwooferConfig = loadStoredConfig<SubwooferConfig>(
    STORAGE_KEYS.SUBWOOFER,
    {
      enabled: false,
      gainDb: 8,
      cutoffHz: 80,
      dynamicBassEnabled: false,
      dynamicBassPunch: 65,
      dynamicBassLevel: 6,
      dynamicBassMode: 'punch',
      dynamicThresholdDb: -18,
      resonanceQ: 1.1,
      phaseInvert: false,
    }
  );

  // Dolby Audio Acoustic DSP Configuration (Persisted)
  public dolbyConfig: DolbyAudioConfig = loadStoredConfig<DolbyAudioConfig>(
    STORAGE_KEYS.DOLBY,
    {
      enabled: false,
      profile: 'music',
      surroundVirtualizer: 55,
      dialogueEnhancer: 25,
      bassEnhancer: 60,
      volumeLeveler: false,
      intelligentEq: true,
    }
  );

  // ViPER4Android FX DSP Configuration (Persisted)
  public viperConfig: ViperConfig = loadStoredConfig<ViperConfig>(
    STORAGE_KEYS.VIPER,
    {
      enabled: false,
      profile: 'custom',
      ...VIPER_PROFILES.audiophile,
      convolverEnabled: false,
      viperBassEnabled: false,
      viperClarityEnabled: false,
      fieldSurroundEnabled: false,
      differentialSurroundEnabled: false,
      dynamicSystemEnabled: false,
      tubeSimulatorEnabled: false,
      cureTechEnabled: false,
      viperDynamicBassEnabled: false,
    }
  );

  // Binaural Crossfeed & Oda Akustiği Configuration (Persisted)
  public binauralConfig: BinauralAcousticConfig = (() => {
    const loaded = loadStoredConfig<BinauralAcousticConfig>(STORAGE_KEYS.BINAURAL, {
      crossfeedEnabled: false,
      crossfeedMode: 'off',
      crossfeedLevel: 31,
      roomPreset: 'off',
    });
    const resolvedMode: CrossfeedMode =
      loaded.crossfeedMode ||
      (loaded.crossfeedEnabled
        ? loaded.crossfeedLevel >= 38
          ? 'studio'
          : loaded.crossfeedLevel >= 25
            ? 'bs2b'
            : 'light'
        : 'off');
    return {
      ...loaded,
      crossfeedMode: resolvedMode,
      crossfeedEnabled: resolvedMode !== 'off',
    };
  })();

  // Mid/Side (Orta/Yan) Stereo Matrix Configuration (Persisted)
  public midSideConfig: MidSideConfig = loadStoredConfig<MidSideConfig>(
    STORAGE_KEYS.MID_SIDE,
    {
      enabled: false,
      midGainDb: 0,
      sideGainDb: 0,
    }
  );

  // High-Resolution DAC Configuration (Persisted)
  public dacConfig: DacConfig = (() => {
    const loaded = loadStoredConfig<DacConfig>(STORAGE_KEYS.DAC, {
      bitDepth: '24',
      targetSampleRate: 96000,
      dither: 'tpdf',
      noiseShapingEnabled: false,
      upsamplingTargetRate: 'original',
      oversamplingFactor: 2,
      hardwareBypassEnabled: false,
      usbDacMode: false,
      bitPerfectTransfer: false,
      outputDriver: 'audiotrack',
      sampleFormatMode: 'auto',
      sampleRateMode: 'follow',
      pipeline64Bit: 'disabled',
      dsdPlaybackMode: 'auto',
      audioDuckingEnabled: true,
      audioDuckingLevelPct: 20,
      selectedUsbDac: {
        id: 'usb-dac-reference',
        name: 'USB Audio Class 2.0 DAC (Direct Asynchronous)',
        vendorId: '0x20b1 (XMOS / ESS Sabre)',
        productId: '0x000a (Hi-Res Audio Engine)',
        supportedRates: [44100, 48000, 88200, 96000, 176400, 192000, 384000, 748000],
        supportedBits: ['16', '24', '32'],
        isConnected: true,
        isExclusiveDirect: false,
        dsdSupport: true,
        clockJitterPicoSec: 0.8,
      },
    });
    return {
      ...loaded,
      noiseShapingEnabled: Boolean(loaded.noiseShapingEnabled),
      upsamplingTargetRate: loaded.upsamplingTargetRate ?? 'original',
      audioDuckingEnabled: loaded.audioDuckingEnabled !== false,
      audioDuckingLevelPct:
        typeof loaded.audioDuckingLevelPct === 'number'
          ? Math.max(10, Math.min(50, Math.round(loaded.audioDuckingLevelPct)))
          : 20,
    };
  })();
  public dsdStreamInfo: {
    container: 'DSF' | 'DFF';
    dsdSampleRateHz: number;
    dsdMultiplierLabel: string;
  } | null = null;

  // Bluetooth Codec & Hardware Bypass Configuration (Persisted)
  public bluetoothConfig: BluetoothCodecConfig = loadStoredConfig<BluetoothCodecConfig>(
    STORAGE_KEYS.BLUETOOTH,
    {
      codec: 'LDAC',
      sampleRate: 96000,
      bitDepth: '24',
      bitrateKbps: 990,
      isHardwareBypassed: false,
      adaptiveBitrate: false,
    }
  );

  // Equalizer Bands (Persisted)
  public eqBands: EqualizerBand[] = loadStoredConfig<EqualizerBand[]>(
    STORAGE_KEYS.EQ,
    EQ_FREQUENCIES.map((freq) => ({
      frequency: freq,
      gain: 0,
      label: freq >= 1000 ? `${freq / 1000}k` : `${freq}`,
    }))
  );

  // Parametric Equalizer & AutoEQ Headphone Profile (Persisted)
  public parametricEqConfig: ParametricEqConfig = loadStoredConfig<ParametricEqConfig>(
    STORAGE_KEYS.PEQ,
    {
      enabled: false,
      selectedProfileId: 'flat',
      preAmpDb: 0,
      bands: HEADPHONE_PROFILES[0].bands.map((b, idx) => ({
        id: `peq-${idx}-${Date.now()}`,
        ...b,
        enabled: true,
      })),
    }
  );
  private peqFilters: BiquadFilterNode[] = [];


  private updateListeners: Array<() => void> = [];
  private progressListeners: Array<() => void> = [];
  private lastProgressBroadcastMs = 0;
  private demoBufferCache = new Map<string, AudioBuffer>();
  private lastNotificationStateKey = '';
  private lastPositionSyncMs = 0;
  private lastMediaMetadataKey = '';
  private lastMediaPlaybackState: 'none' | 'paused' | 'playing' | '' = '';
  private lastMediaPositionSyncMs = 0;
  private cachedNativeTelemetry: ReturnType<typeof NativeBridge.getNativeMeterTelemetry> = null;
  private cachedNativeTelemetryMs = 0;
  public configVersion = 0;

  // Google Drive streaming cache & cancellation guard
  private driveObjectUrlCache = new Map<string, string>();
  private driveInflightFetches = new Map<string, Promise<string>>();
  private currentSetTrackSeq = 0;
  private onDriveAuthRequiredCb?: (track: AudioTrack, reason: 'missing' | 'expired') => void;
  private onTrackMetadataEnrichedCb?: (trackId: string, patch: Partial<AudioTrack>) => void;

  // Pre-allocated scratch buffers for 60fps analyzers (zero per-frame GC allocation)
  private subExcursionBuf: Uint8Array<ArrayBuffer> | null = null;
  private leftTimeScratch: Float32Array<ArrayBuffer> | null = null;
  private rightTimeScratch: Float32Array<ArrayBuffer> | null = null;
  private subBassFreqScratch: Uint8Array<ArrayBuffer> | null = null;
  private subBassTimeScratch: Float32Array<ArrayBuffer> | null = null;

  constructor() {
    this.createAudioElements();
    this.attachNativeMediaCommandListener();
    this.attachDeviceChangeListener();
    // Immediately push persisted DSP & driver configuration to native bridge on startup
    try {
      this.syncNativeDspConfig();
    } catch {}
  }

  private isRefreshingOutput = false;
  private lastOutputDeviceSig = '';

  private attachDeviceChangeListener() {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.addEventListener) return;
    navigator.mediaDevices.addEventListener('devicechange', () => {
      if (this.deviceChangeDebounceTimer) {
        clearTimeout(this.deviceChangeDebounceTimer);
      }
      this.deviceChangeDebounceTimer = window.setTimeout(async () => {
        if (this.isRefreshingOutput) return;
        this.isRefreshingOutput = true;
        try {
          if (!NativeBridge.isNativeApk() && NativeBridge.isWindowsExe()) {
            await this.syncWindowsAudioOutput(undefined, undefined, true);
            return;
          }

          let sigChanged = false;
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const outputs = devices.filter((d) => d.kind === 'audiooutput');
            const nextSig = outputs.map((d) => `${d.deviceId}:${d.label}`).join('|');
            sigChanged = this.lastOutputDeviceSig === '' || nextSig !== this.lastOutputDeviceSig;
            this.lastOutputDeviceSig = nextSig;
            if (this.selectedSinkId && !outputs.some((d) => d.deviceId === this.selectedSinkId)) {
              this.selectedSinkId = '';
              saveStoredConfig(STORAGE_KEYS.OUTPUT_SINK, '');
              sigChanged = true;
            }
          } catch {}

          if (!NativeBridge.isNativeApk() && this.ctx && sigChanged) {
            await this.refreshWindowsAudioOutput();
            return;
          }

          await this.applyOutputSinkToAudio(this.selectedSinkId);

          if (this.ctx && this.ctx.state !== 'running') {
            await Promise.race([
              this.ctx.resume().catch(() => {}),
              new Promise<void>((resolve) => setTimeout(resolve, 900)),
            ]);
          }

          if (this.isPlaying && this.isBufferPlaying && this.ctx && this.currentBuffer) {
            this.startBufferPlayback(this.currentTime);
          }

          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('aurasub-hw-changed'));
          }
          this.notify();
        } finally {
          this.isRefreshingOutput = false;
        }
      }, 380);
    });
  }

  public async setWindowsAudioMode(mode: 'auto' | 'webaudio' | 'winnative') {
    this.winAudioMode = mode;
    saveStoredConfig(STORAGE_KEYS.WIN_AUDIO_MODE, mode);
    this.configVersion++;
    if (this.currentTrack) {
      const wasPlaying = this.isPlaying;
      const resumePos = this.currentTime;
      await this.setTrack(this.currentTrack);
      if (resumePos > 0.2) {
        this.seek(resumePos);
      }
      if (wasPlaying) {
        await this.play();
      }
    } else {
      this.notify();
    }
  }

  public async syncWindowsAudioOutput(
    defaultId?: string,
    defaultName?: string,
    forceRefreshHw = false
  ) {
    if (NativeBridge.isNativeApk() || !NativeBridge.isWindowsExe()) return;
    let nextId = defaultId || '';
    let nextName = defaultName || '';
    try {
      if (!nextId && window.AuraWinNative?.getAudioHardwareInfo) {
        const winHw = await window.AuraWinNative.getAudioHardwareInfo(forceRefreshHw);
        nextId = winHw?.defaultDeviceId || '';
        nextName = winHw?.defaultDeviceName || '';
      }
    } catch {}

    const prevId = this.lastWinDefaultDeviceId;
    if (nextId) this.lastWinDefaultDeviceId = nextId;
    if (nextName) this.lastWinDefaultDeviceName = nextName;

    // If user previously chose a specific sinkId that no longer exists, clear it
    try {
      if (this.selectedSinkId && navigator.mediaDevices?.enumerateDevices) {
        const outs = (await navigator.mediaDevices.enumerateDevices()).filter(
          (d) => d.kind === 'audiooutput'
        );
        if (!outs.some((d) => d.deviceId === this.selectedSinkId)) {
          this.selectedSinkId = '';
          saveStoredConfig(STORAGE_KEYS.OUTPUT_SINK, '');
        }
      }
    } catch {}

    const endpointSwitched = !!prevId && !!nextId && prevId !== nextId;
    if (endpointSwitched && this.ctx && !this.isWinNativePlaying) {
      await this.refreshWindowsAudioOutput();
      return;
    }

    if (!this.selectedSinkId && nextName && this.ctx) {
      const matchedSink = await NativeBridge.findMatchingChromiumSinkId(nextName);
      if (matchedSink) {
        await this.applyOutputSinkToAudio(matchedSink);
      }
    }
  }

  private async applyOutputSinkToAudio(sinkId: string) {
    const targetId = sinkId || '';
    if (this.ctx) {
      const anyCtx = this.ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> };
      if (typeof anyCtx.setSinkId === 'function') {
        try {
          await anyCtx.setSinkId(targetId);
        } catch (err) {
          if (targetId) {
            try {
              await anyCtx.setSinkId('');
            } catch {}
          } else {
            console.warn('AudioContext.setSinkId failed:', err);
          }
        }
      }
    }
    if (this.directFallbackAudio) {
      const anyEl = this.directFallbackAudio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
      if (typeof anyEl.setSinkId === 'function') {
        try {
          await anyEl.setSinkId(targetId);
        } catch {
          if (targetId) {
            try {
              await anyEl.setSinkId('');
            } catch {}
          }
        }
      }
    }
  }

  public async setOutputSinkId(deviceId: string) {
    const normalized = !deviceId || deviceId === 'default' ? '' : deviceId;
    this.selectedSinkId = normalized;
    saveStoredConfig(STORAGE_KEYS.OUTPUT_SINK, normalized);
    await this.initContext();
    await this.applyOutputSinkToAudio(normalized);
    if (this.ctx && this.ctx.state === 'suspended') {
      await Promise.race([
        this.ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 900)),
      ]);
    }
    this.configVersion++;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aurasub-hw-changed'));
    }
    this.notify();
  }

  public async refreshWindowsAudioOutput() {
    const wasPlaying = this.isPlaying;
    const resumePos = this.currentTime;
    const track = this.currentTrack;

    this.pause();

    if (this.deckA) {
      try {
        this.deckA.pause();
        this.deckA.removeAttribute('src');
        this.deckA.load();
      } catch {}
    }
    if (this.deckB) {
      try {
        this.deckB.pause();
        this.deckB.removeAttribute('src');
        this.deckB.load();
      } catch {}
    }
    if (this.directFallbackAudio) {
      try {
        this.directFallbackAudio.pause();
        this.directFallbackAudio.removeAttribute('src');
        this.directFallbackAudio.load();
      } catch {}
    }

    if (this.ctx) {
      try {
        await this.ctx.close();
      } catch {}
      this.ctx = null;
      this.activeViperConvolverSr = 0;
    }
    this.mediaSourceA = null;
    this.mediaSourceB = null;
    this.deckAGain = null;
    this.deckBGain = null;
    this.preAmpGain = null;
    this.masterGain = null;
    this.activeDeck = 'A';

    this.createAudioElements();
    await this.initContext();
    if (!this.selectedSinkId && this.lastWinDefaultDeviceName) {
      const matched = await NativeBridge.findMatchingChromiumSinkId(this.lastWinDefaultDeviceName);
      if (matched) {
        await this.applyOutputSinkToAudio(matched);
      }
    } else if (this.selectedSinkId) {
      await this.applyOutputSinkToAudio(this.selectedSinkId);
    }

    if (track) {
      await this.setTrack(track);
      if (resumePos > 0) {
        this.seek(resumePos);
      }
      if (wasPlaying) {
        await this.play();
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aurasub-hw-changed'));
    }
    this.notify(true);
  }

  private attachNativeMediaCommandListener() {
    if (typeof window === 'undefined') return;
    window.addEventListener('aurasub-media-command', (ev: Event) => {
      const detail = (ev as CustomEvent<{ command?: string; seekSec?: number }>).detail;
      if (!detail || !detail.command) return;
      switch (detail.command) {
        case 'play':
          if (!this.isPlaying) {
            if (this.mediaCallbacks.onPlay) this.mediaCallbacks.onPlay();
            else this.play();
          }
          break;
        case 'pause':
          if (this.isPlaying) {
            if (this.mediaCallbacks.onPause) this.mediaCallbacks.onPause();
            else this.pause();
          }
          break;
        case 'toggle':
          if (this.isPlaying) {
            if (this.mediaCallbacks.onPause) this.mediaCallbacks.onPause();
            else this.pause();
          } else {
            if (this.mediaCallbacks.onPlay) this.mediaCallbacks.onPlay();
            else this.play();
          }
          break;
        case 'next':
          if (this.mediaCallbacks.onNext) this.mediaCallbacks.onNext();
          break;
        case 'prev':
          if (this.mediaCallbacks.onPrevious) this.mediaCallbacks.onPrevious();
          break;
        case 'seek':
          if (typeof detail.seekSec === 'number' && !Number.isNaN(detail.seekSec)) {
            if (this.mediaCallbacks.onSeek) this.mediaCallbacks.onSeek(detail.seekSec);
            else this.seek(detail.seekSec);
          }
          break;
        case 'stop':
        case 'close':
          this.stop();
          break;
      }
    });
  }

  private createAudioElements() {
    if (typeof window === 'undefined') return;

    this.deckA = new Audio();
    this.deckA.preload = 'auto';
    this.deckA.muted = false;
    this.deckA.volume = 1.0;

    this.deckB = new Audio();
    this.deckB.preload = 'auto';
    this.deckB.muted = false;
    this.deckB.volume = 1.0;

    this.directFallbackAudio = new Audio();
    this.directFallbackAudio.preload = 'auto';
    this.directFallbackAudio.muted = false;
    this.setupDirectFallbackListeners(this.directFallbackAudio);

    this.setupDeckListeners(this.deckA, 'A');
    this.setupDeckListeners(this.deckB, 'B');
  }

  private async tryWindowsNativePlayback(resumeSec = 0): Promise<boolean> {
    if (!NativeBridge.isWindowsExe() || !this.currentTrack?.nativePath) return false;
    try {
      if (this.deckA) this.deckA.pause();
      if (this.deckB) this.deckB.pause();
      if (this.directFallbackAudio) this.directFallbackAudio.pause();
    } catch {}
    const vol = this.isMuted ? 0 : Math.pow(this.volume, 2);
    const ok = await NativeBridge.winAudioPlay(this.currentTrack.nativePath, vol);
    if (!ok) return false;
    this.isWinNativePlaying = true;
    this.winNativeLoadedTrackId = this.currentTrack.id;
    this.isDirectHtmlFallback = false;
    this.isBufferPlaying = false;
    this.isPlaying = true;
    if (resumeSec > 0.2) {
      await NativeBridge.winAudioSeek(resumeSec);
      this.currentTime = resumeSec;
    }
    this.notify(true);
    this.startHighResTicker();
    return true;
  }

  private async handleWindowsElementPlaybackError(sourceStage: 'deck' | 'direct') {
    if (this.isNativeDirectPlaying || this.isBufferPlaying || this.isWinNativePlaying) return;
    if (!NativeBridge.isWindowsExe() || !this.currentTrack) {
      this.isPlaying = false;
      this.notify();
      return;
    }

    if (sourceStage === 'deck' && this.directFallbackAudio) {
      const fbUrl =
        convertNativeFilePathToUrl(
          this.currentTrack.nativePath || this.currentTrack.objectUrl || ''
        ) || '';
      if (fbUrl) {
        try {
          const resumeAt = this.currentTime || 0;
          this.isDirectHtmlFallback = true;
          this.applyAudioSrcSafely(this.directFallbackAudio, fbUrl);
          this.directFallbackAudio.volume = this.isMuted ? 0 : Math.pow(this.volume, 2);
          await this.applyOutputSinkToAudio(this.selectedSinkId);
          this.directFallbackAudio.load();
          if (resumeAt > 0.1) {
            try {
              this.directFallbackAudio.currentTime = resumeAt;
            } catch {}
          }
          await this.directFallbackAudio.play();
          this.isPlaying = true;
          this.startHighResTicker();
          this.notify();
          return;
        } catch {}
      }
    }

    const winOk = await this.tryWindowsNativePlayback(this.currentTime || 0);
    if (!winOk) {
      this.isPlaying = false;
      this.notify();
    }
  }

  private setupDirectFallbackListeners(el: HTMLAudioElement) {
    el.addEventListener('timeupdate', () => {
      if (
        this.isDirectHtmlFallback &&
        !this.isNativeDirectPlaying &&
        !this.isWinNativePlaying &&
        !this.isBufferPlaying
      ) {
        this.currentTime = el.currentTime;
        this.duration = el.duration || this.duration || 0;
        this.notify();
      }
    });
    el.addEventListener('ended', () => {
      if (
        this.isDirectHtmlFallback &&
        !this.isNativeDirectPlaying &&
        !this.isWinNativePlaying &&
        !this.isBufferPlaying
      ) {
        if (this.repeatMode === 'one' && this.currentTrack) {
          el.currentTime = 0;
          el.play().catch(() => {});
          return;
        }
        if (this.mediaCallbacks.onNext) {
          this.mediaCallbacks.onNext();
        } else {
          this.isPlaying = false;
          this.currentTime = 0;
          this.notify();
        }
      }
    });
    el.addEventListener('play', () => {
      if (this.isDirectHtmlFallback) {
        this.isPlaying = true;
        this.notify();
      }
    });
    el.addEventListener('pause', () => {
      if (
        this.isDirectHtmlFallback &&
        !this.isNativeDirectPlaying &&
        !this.isWinNativePlaying &&
        !this.isBufferPlaying
      ) {
        this.isPlaying = false;
        this.notify();
      }
    });
    el.addEventListener('error', () => {
      if (
        this.isDirectHtmlFallback &&
        !this.isNativeDirectPlaying &&
        !this.isWinNativePlaying &&
        !this.isBufferPlaying
      ) {
        void this.handleWindowsElementPlaybackError('direct');
      }
    });
  }

  private applyAudioSrcSafely(el: HTMLAudioElement, url: string) {
    if (!url) return;
    const normalizedUrl = convertNativeFilePathToUrl(url) || url;
    const isSpecialLocalScheme =
      normalizedUrl.startsWith('blob:') ||
      normalizedUrl.startsWith('data:') ||
      normalizedUrl.startsWith('content:');
    let isCrossOrigin = false;
    if (!isSpecialLocalScheme && typeof window !== 'undefined') {
      try {
        const parsed = new URL(normalizedUrl, window.location.href);
        isCrossOrigin = parsed.origin !== window.location.origin;
      } catch {
        isCrossOrigin =
          normalizedUrl.startsWith('http://') ||
          normalizedUrl.startsWith('https://') ||
          normalizedUrl.startsWith('auramedia://');
      }
    }
    if (isCrossOrigin) {
      el.crossOrigin = 'anonymous';
    } else {
      el.removeAttribute('crossorigin');
    }
    el.muted = false;
    el.src = normalizedUrl;
  }

  private setupDeckListeners(deck: HTMLAudioElement, deckId: 'A' | 'B') {
    deck.addEventListener('timeupdate', () => {
      if (
        this.activeDeck === deckId &&
        !this.isBufferPlaying &&
        !this.isWinNativePlaying &&
        !this.isDirectHtmlFallback
      ) {
        this.currentTime = deck.currentTime;
        this.duration = deck.duration || 0;
        this.checkBufferAheadAndCrossfade(deck.currentTime, this.duration);
        this.notify();
      }
    });

    deck.addEventListener('ended', () => {
      if (
        this.activeDeck === deckId &&
        !this.isTransitioning &&
        !this.isWinNativePlaying &&
        !this.isDirectHtmlFallback
      ) {
        if (this.nextTrack) {
          this.startTransition();
        } else if (this.mediaCallbacks.onNext) {
          this.mediaCallbacks.onNext();
        } else {
          this.isPlaying = false;
          this.currentTime = 0;
          this.notify();
        }
      }
    });

    deck.addEventListener('play', () => {
      if (this.activeDeck === deckId && !this.isWinNativePlaying) {
        this.isPlaying = true;
        this.notify();
      }
    });

    deck.addEventListener('pause', () => {
      if (
        this.activeDeck === deckId &&
        !this.isTransitioning &&
        !this.isBufferPlaying &&
        !this.isWinNativePlaying &&
        !this.isDirectHtmlFallback
      ) {
        this.isPlaying = false;
        this.notify();
      }
    });

    deck.addEventListener('error', () => {
      if (
        this.activeDeck === deckId &&
        !this.isNativeDirectPlaying &&
        !this.isBufferPlaying &&
        !this.isWinNativePlaying &&
        !this.isDirectHtmlFallback
      ) {
        void this.handleWindowsElementPlaybackError('deck');
      }
    });
  }

  public get activeAudioElement(): HTMLAudioElement | null {
    return this.activeDeck === 'A' ? this.deckA : this.deckB;
  }

  public get standbyAudioElement(): HTMLAudioElement | null {
    return this.activeDeck === 'A' ? this.deckB : this.deckA;
  }

  public get activeGainNode(): GainNode | null {
    return this.activeDeck === 'A' ? this.deckAGain : this.deckBGain;
  }

  public get standbyGainNode(): GainNode | null {
    return this.activeDeck === 'A' ? this.deckBGain : this.deckAGain;
  }

  private mediaCallbacks: {
    onPlay?: () => void;
    onPause?: () => void;
    onNext?: () => void;
    onPrevious?: () => void;
    onSeek?: (sec: number) => void;
    onTrackTransition?: (track: AudioTrack) => void;
  } = {};

  public setMediaCallbacks(callbacks: {
    onPlay: () => void;
    onPause: () => void;
    onNext: () => void;
    onPrevious: () => void;
    onSeek: (sec: number) => void;
    onTrackTransition?: (track: AudioTrack) => void;
  }) {
    this.mediaCallbacks = callbacks;
    this.attachMediaSessionHandlers();
  }

  public setDriveHandlers(handlers: {
    onDriveAuthRequired?: (track: AudioTrack, reason: 'missing' | 'expired') => void;
    onTrackMetadataEnriched?: (trackId: string, patch: Partial<AudioTrack>) => void;
  }) {
    this.onDriveAuthRequiredCb = handlers.onDriveAuthRequired;
    this.onTrackMetadataEnrichedCb = handlers.onTrackMetadataEnriched;
  }

  private async resolveDriveTrackUrl(
    track: AudioTrack,
    silentPreload = false
  ): Promise<string> {
    if (track.sourceType !== 'gdrive' || !track.driveFileId) {
      return track.objectUrl || '';
    }

    const cached = track.objectUrl || this.driveObjectUrlCache.get(track.driveFileId);
    if (cached) {
      track.objectUrl = cached;
      return cached;
    }

    if (!getDriveAccessTokenSync()) {
      if (!silentPreload) {
        this.onDriveAuthRequiredCb?.(track, 'missing');
      }
      return '';
    }

    const fileId = track.driveFileId;
    const inflight = this.driveInflightFetches.get(fileId);
    if (inflight) {
      try {
        const url = await inflight;
        if (url) track.objectUrl = url;
        return url;
      } catch (err) {
        if (!silentPreload && err instanceof DriveAuthError) {
          this.onDriveAuthRequiredCb?.(
            track,
            err.code === 'TOKEN_EXPIRED' ? 'expired' : 'missing'
          );
        }
        return '';
      }
    }

    const fetchPromise = (async () => {
      const blob = await fetchDriveFileBlob(
        fileId,
        track.driveMimeType || 'audio/mpeg'
      );
      const ext = (track.format || 'mp3').toLowerCase();
      const safeFileName = track.title
        ? `${track.title}.${ext}`
        : `drive-track.${ext}`;
      const memFile = new File([blob], safeFileName, {
        type: blob.type || track.driveMimeType || 'audio/mpeg',
      });
      const objectUrl = URL.createObjectURL(memFile);
      this.driveObjectUrlCache.set(fileId, objectUrl);
      track.file = memFile;
      track.objectUrl = objectUrl;

      // Opportunistically extract embedded cover art & embedded lyrics asynchronously
      void extractMetadataFromFile(memFile)
        .then((meta) => {
          const patch: Partial<AudioTrack> = {};
          if (meta.coverUrl) {
            patch.coverUrl = meta.coverUrl;
          }
          if (meta.lyrics && !track.lyrics) {
            patch.lyrics = meta.lyrics;
            patch.syncedLyrics = parseLrcLyrics(meta.lyrics);
          }
          if (Object.keys(patch).length > 0) {
            this.updateCurrentTrackMetadata(track.id, patch);
            this.onTrackMetadataEnrichedCb?.(track.id, patch);
          }
        })
        .catch(() => {});

      return objectUrl;
    })();

    this.driveInflightFetches.set(fileId, fetchPromise);
    try {
      return await fetchPromise;
    } catch (err) {
      if (!silentPreload) {
        if (err instanceof DriveAuthError) {
          this.onDriveAuthRequiredCb?.(
            track,
            err.code === 'TOKEN_EXPIRED' ? 'expired' : 'missing'
          );
        } else {
          console.warn('Google Drive track fetch failed:', err);
        }
      }
      return '';
    } finally {
      this.driveInflightFetches.delete(fileId);
    }
  }

  private attachMediaSessionHandlers() {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (this.mediaCallbacks.onPlay) this.mediaCallbacks.onPlay();
        else this.play();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (this.mediaCallbacks.onPause) this.mediaCallbacks.onPause();
        else this.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        if (this.mediaCallbacks.onPrevious) this.mediaCallbacks.onPrevious();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        if (this.mediaCallbacks.onNext) this.mediaCallbacks.onNext();
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime != null) {
          if (this.mediaCallbacks.onSeek) this.mediaCallbacks.onSeek(details.seekTime);
          else this.seek(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset || 10;
        const target = Math.max(0, this.currentTime - offset);
        if (this.mediaCallbacks.onSeek) this.mediaCallbacks.onSeek(target);
        else this.seek(target);
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset || 10;
        const target = Math.min(this.duration, this.currentTime + offset);
        if (this.mediaCallbacks.onSeek) this.mediaCallbacks.onSeek(target);
        else this.seek(target);
      });
    } catch (e) {
      console.warn('MediaSession handler registration:', e);
    }
  }

  public updateMediaSession(forcePositionSync = false) {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

    try {
      if (this.currentTrack) {
        const rawCover = this.currentTrack.coverUrl || '';
        const usableCover = isUsableCoverUrl(rawCover) ? rawCover : '';
        const safeCover =
          usableCover &&
          !(usableCover.startsWith('data:image/') && usableCover.length > 1_200_000)
            ? usableCover
            : '';
        const metaKey = `${this.currentTrack.id}|${this.currentTrack.title}|${this.currentTrack.artist}|${this.currentTrack.format}|${getCoverSignature(safeCover)}`;

        if (metaKey !== this.lastMediaMetadataKey) {
          this.lastMediaMetadataKey = metaKey;
          const coverMime = safeCover.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
          const artworkList: MediaImage[] = safeCover
            ? [
                { src: safeCover, sizes: '512x512', type: coverMime },
                { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
              ]
            : [
                { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
              ];

          navigator.mediaSession.metadata = new MediaMetadata({
            title: this.currentTrack.title,
            artist: this.currentTrack.artist,
            album: `${this.currentTrack.format} · AURA Hi RES Müzik Çalar`,
            artwork: artworkList,
          });
        }
      }

      const nextPlaybackState = this.isPlaying ? 'playing' : 'paused';
      if (this.lastMediaPlaybackState !== nextPlaybackState) {
        this.lastMediaPlaybackState = nextPlaybackState;
        navigator.mediaSession.playbackState = nextPlaybackState;
        forcePositionSync = true;
      }

      const now = Date.now();
      if (
        'setPositionState' in navigator.mediaSession &&
        this.duration > 0 &&
        Number.isFinite(this.duration) &&
        Number.isFinite(this.currentTime) &&
        (forcePositionSync || now - this.lastMediaPositionSyncMs >= 1000)
      ) {
        this.lastMediaPositionSyncMs = now;
        navigator.mediaSession.setPositionState({
          duration: Math.max(0.1, this.duration),
          playbackRate: 1,
          position: Math.min(this.duration, Math.max(0, this.currentTime)),
        });
      }
    } catch {
      // Ignored
    }
  }

  public subscribe(listener: () => void): () => void {
    this.updateListeners.push(listener);
    return () => {
      this.updateListeners = this.updateListeners.filter((l) => l !== listener);
    };
  }

  public subscribeProgress(listener: () => void): () => void {
    this.progressListeners.push(listener);
    return () => {
      this.progressListeners = this.progressListeners.filter((l) => l !== listener);
    };
  }

  private getOrCreateDemoBuffer(trackId: string, ctx: AudioContext): AudioBuffer {
    const cacheKey = `${trackId}|${ctx.sampleRate}`;
    const existing = this.demoBufferCache.get(cacheKey);
    if (existing) return existing;

    const generated =
      trackId === 'demo-sub'
        ? generateSubwooferTestTrack(ctx)
        : trackId === 'demo-cyber'
          ? generateCyberpunkSynthTrack(ctx)
          : generateAcousticBassTrack(ctx);

    this.demoBufferCache.set(cacheKey, generated);
    return generated;
  }

  private syncNativePlaybackNotification() {
    if (!this.currentTrack) return;
    const trackSnapshot = this.currentTrack;
    const dur = this.duration || trackSnapshot.duration || 0;
    const rawCover = trackSnapshot.coverUrl || '';
    const cover = isUsableCoverUrl(rawCover) ? rawCover : '';
    const activeBits =
      this.isNativeDirectPlaying && this.nativeDirectState?.pcmBits
        ? String(this.nativeDirectState.pcmBits)
        : this.dacConfig.bitDepth || trackSnapshot.bitDepth;
    const key = `${trackSnapshot.id}|${trackSnapshot.title}|${trackSnapshot.artist}|${activeBits}|${this.isPlaying}|${Math.round(dur)}|${getCoverSignature(cover)}`;
    if (key === this.lastNotificationStateKey) {
      const now = Date.now();
      if (this.isPlaying && now - this.lastPositionSyncMs >= 1000) {
        this.lastPositionSyncMs = now;
        NativeBridge.updatePlaybackPosition(this.currentTime, dur, this.isPlaying);
      }
      return;
    }
    this.lastNotificationStateKey = key;
    this.lastPositionSyncMs = Date.now();

    const spec = `${trackSnapshot.format} · ${activeBits}-Bit PCM · ${(
      trackSnapshot.sampleRate / 1000
    ).toFixed(1)} kHz`;
    const isPlayingSnapshot = this.isPlaying;
    const currentPosSnapshot = this.currentTime;

    if (cover.startsWith('blob:') && NativeBridge.isNativeApk()) {
      NativeBridge.showPlaybackNotification(
        trackSnapshot.title,
        trackSnapshot.artist,
        spec,
        isPlayingSnapshot,
        dur,
        currentPosSnapshot,
        ''
      );
      NativeBridge.updateWidgetState(
        trackSnapshot.title,
        trackSnapshot.artist,
        isPlayingSnapshot,
        ''
      );
      void NativeBridge.resolveNativeCoverUrl(cover).then((dataCover) => {
        if (!dataCover || this.currentTrack?.id !== trackSnapshot.id) return;
        NativeBridge.showPlaybackNotification(
          trackSnapshot.title,
          trackSnapshot.artist,
          spec,
          this.isPlaying,
          this.duration || trackSnapshot.duration || 0,
          this.currentTime,
          dataCover
        );
        NativeBridge.updateWidgetState(
          trackSnapshot.title,
          trackSnapshot.artist,
          this.isPlaying,
          dataCover
        );
      });
      return;
    }

    NativeBridge.showPlaybackNotification(
      trackSnapshot.title,
      trackSnapshot.artist,
      spec,
      isPlayingSnapshot,
      dur,
      currentPosSnapshot,
      cover
    );
    NativeBridge.updateWidgetState(
      trackSnapshot.title,
      trackSnapshot.artist,
      isPlayingSnapshot,
      cover
    );
  }

  private notifyProgress(force = false) {
    const now = performance.now();
    if (!force && now - this.lastProgressBroadcastMs < 200) {
      return;
    }
    this.lastProgressBroadcastMs = now;
    this.updateMediaSession(force);
    this.syncNativePlaybackNotification();
    for (const listener of this.progressListeners) {
      listener();
    }
  }

  private notify(forcePositionSync = false) {
    this.lastProgressBroadcastMs = performance.now();
    this.updateMediaSession(forcePositionSync);
    this.syncNativePlaybackNotification();
    for (const listener of this.progressListeners) {
      listener();
    }
    for (const listener of this.updateListeners) {
      listener();
    }
  }

  public async initContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtxClass({
        latencyHint: 'playback',
      });
      this.buildAudioGraph();
      if (this.selectedSinkId) {
        await this.applyOutputSinkToAudio(this.selectedSinkId);
      }
    }

    if (this.ctx.state !== 'running') {
      await Promise.race([
        this.ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 900)),
      ]);
    }
    return this.ctx;
  }

  private buildAudioGraph() {
    if (!this.ctx) return;

    // 1. Pre-amp Gain
    this.preAmpGain = this.ctx.createGain();
    this.preAmpGain.gain.value = Math.pow(10, this.preAmpGainDb / 20);

    // 2. Dual Deck Gain Nodes (Crossfade mixer)
    this.deckAGain = this.ctx.createGain();
    this.deckAGain.gain.value = 1.0;
    this.deckAGain.connect(this.preAmpGain);

    this.deckBGain = this.ctx.createGain();
    this.deckBGain.gain.value = 0.0;
    this.deckBGain.connect(this.preAmpGain);

    // Attach Deck A HTML audio element to Web Audio graph
    if (this.deckA && !this.mediaSourceA) {
      try {
        this.mediaSourceA = this.ctx.createMediaElementSource(this.deckA);
        this.mediaSourceA.connect(this.deckAGain);
      } catch (e) {
        console.warn('mediaSourceA initialization:', e);
      }
    }

    // Attach Deck B HTML audio element to Web Audio graph
    if (this.deckB && !this.mediaSourceB) {
      try {
        this.mediaSourceB = this.ctx.createMediaElementSource(this.deckB);
        this.mediaSourceB.connect(this.deckBGain);
      } catch (e) {
        console.warn('mediaSourceB initialization:', e);
      }
    }

    // 3. 10-Band Graphic Equalizer
    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = this.ctx!.createBiquadFilter();
      if (idx === 0) {
        filter.type = 'lowshelf';
      } else if (idx === EQ_FREQUENCIES.length - 1) {
        filter.type = 'highshelf';
      } else {
        filter.type = 'peaking';
      }
      filter.frequency.value = freq;
      filter.Q.value = 1.4;
      filter.gain.value = this.eqBands[idx].gain;
      return filter;
    });

    // Chain EQ filters
    let lastNode: AudioNode = this.preAmpGain;
    for (const filter of this.eqFilters) {
      lastNode.connect(filter);
      lastNode = filter;
    }
    const eqOutputNode = lastNode;

    // 3.5 Parametric Equalizer (PEQ) & AutoEQ Filters
    this.peqFilters = this.parametricEqConfig.bands
      .filter((b) => b.enabled)
      .map((band) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = band.type;
        filter.frequency.value = band.frequency;
        filter.Q.value = band.q;
        filter.gain.value = band.gain;
        return filter;
      });

    let peqLastNode: AudioNode = eqOutputNode;
    if (this.parametricEqConfig.enabled) {
      for (const filter of this.peqFilters) {
        peqLastNode.connect(filter);
        peqLastNode = filter;
      }
    }
    const peqOutputNode = peqLastNode;

    // 4. Main Branch Gain (leave headroom when subwoofer branch is active to prevent limiter pumping)
    this.mainBranchGain = this.ctx.createGain();
    this.mainBranchGain.gain.value = this.subConfig.enabled ? 0.78 : 1.0;
    peqOutputNode.connect(this.mainBranchGain);

    // 5. Subwoofer Branch (Linkwitz-Riley 24dB/octave low-pass)
    this.subFilter1 = this.ctx.createBiquadFilter();
    this.subFilter1.type = 'lowpass';
    this.subFilter1.frequency.value = this.subConfig.cutoffHz;
    this.subFilter1.Q.value = this.subConfig.resonanceQ;

    this.subFilter2 = this.ctx.createBiquadFilter();
    this.subFilter2.type = 'lowpass';
    this.subFilter2.frequency.value = this.subConfig.cutoffHz;
    this.subFilter2.Q.value = this.subConfig.resonanceQ;

    // Pre-Shaper Drive Gain so sub-bass enters harmonic saturation knee reliably
    this.subPreDriveGain = this.ctx.createGain();
    const punchFactor = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassPunch / 100 : 0;
    this.subPreDriveGain.gain.value = 1.0 + punchFactor * 3.5;

    // Dynamic Bass WaveShaper (2nd + 3rd Harmonic Tube Exciter)
    this.subWaveShaper = this.ctx.createWaveShaper();
    this.subWaveShaper.oversample = '2x';
    this.updateWaveShaperCurve();

    // Dedicated Subwoofer Compressor (fast punch shaping without crushing dynamics)
    this.subCompressor = this.ctx.createDynamicsCompressor();
    this.subCompressor.threshold.value = this.subConfig.dynamicThresholdDb;
    this.subCompressor.knee.value = 10;
    this.subCompressor.ratio.value = 1.8 + punchFactor * 2.2;
    this.subCompressor.attack.value = 0.004;
    this.subCompressor.release.value = 0.09;

    // Dynamic Bass Level Gain Node (0 to +18 dB boost)
    this.subDynamicLevelGain = this.ctx.createGain();
    const dynamicLevelDb = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassLevel : 0;
    this.subDynamicLevelGain.gain.value = Math.pow(10, dynamicLevelDb / 20);

    // Subwoofer Gain Node
    this.subGain = this.ctx.createGain();
    const effectiveSubGain = this.subConfig.enabled
      ? Math.pow(10, this.subConfig.gainDb / 20) * (this.subConfig.phaseInvert ? -1 : 1)
      : 0;
    this.subGain.gain.value = effectiveSubGain;

    // Subwoofer dedicated Analyser
    this.subAnalyser = this.ctx.createAnalyser();
    this.subAnalyser.fftSize = 512;
    this.subAnalyser.smoothingTimeConstant = 0.7;

    // Chain Subwoofer Branch
    eqOutputNode.connect(this.subFilter1);
    this.subFilter1.connect(this.subFilter2);
    this.subFilter2.connect(this.subPreDriveGain);
    this.subPreDriveGain.connect(this.subWaveShaper);
    this.subWaveShaper.connect(this.subCompressor);
    this.subCompressor.connect(this.subDynamicLevelGain);
    this.subDynamicLevelGain.connect(this.subGain);
    this.subGain.connect(this.subAnalyser);

    // 6. Summing Node -> Dolby Audio Acoustic DSP Chain -> Master Limiter
    this.sumNode = this.ctx.createGain();
    this.sumNode.gain.value = 1.0;
    this.mainBranchGain.connect(this.sumNode);
    this.subGain.connect(this.sumNode);

    // 6b. Dolby Audio Intelligent Acoustic EQ (Bass Contour + Dialogue Enhancer + High Air)
    this.dolbyBassShelf = this.ctx.createBiquadFilter();
    this.dolbyBassShelf.type = 'lowshelf';
    this.dolbyBassShelf.frequency.value = 78;

    this.dolbyDialoguePeak = this.ctx.createBiquadFilter();
    this.dolbyDialoguePeak.type = 'peaking';
    this.dolbyDialoguePeak.frequency.value = 2400;
    this.dolbyDialoguePeak.Q.value = 1.05;

    this.dolbyAirShelf = this.ctx.createBiquadFilter();
    this.dolbyAirShelf.type = 'highshelf';
    this.dolbyAirShelf.frequency.value = 10500;

    // 6c. Dolby Audio Surround Virtualizer (True M/S Stereo Width + Filtered Cross-Spatial Field)
    this.dolbySplitter = this.ctx.createChannelSplitter(2);
    this.dolbyMerger = this.ctx.createChannelMerger(2);
    this.dolbyDirectGainL = this.ctx.createGain();
    this.dolbyDirectGainR = this.ctx.createGain();
    this.dolbyCrossGainRtoL = this.ctx.createGain();
    this.dolbyCrossGainLtoR = this.ctx.createGain();

    this.dolbySpatialBandpass = this.ctx.createBiquadFilter();
    this.dolbySpatialBandpass.type = 'bandpass';
    this.dolbySpatialBandpass.frequency.value = 1650;
    this.dolbySpatialBandpass.Q.value = 0.55;

    this.dolbyDelayL = this.ctx.createDelay(0.05);
    this.dolbyDelayL.delayTime.value = 0.011;
    this.dolbyDelayR = this.ctx.createDelay(0.05);
    this.dolbyDelayR.delayTime.value = 0.015;
    this.dolbySpatialWetL = this.ctx.createGain();
    this.dolbySpatialWetR = this.ctx.createGain();

    // 6d. Dolby Audio Volume Leveler (Broadcast Loudness Normalizer + Makeup Gain)
    this.dolbyLeveler = this.ctx.createDynamicsCompressor();
    this.dolbyMakeupGain = this.ctx.createGain();

    this.sumNode.connect(this.dolbyBassShelf);
    this.dolbyBassShelf.connect(this.dolbyDialoguePeak);
    this.dolbyDialoguePeak.connect(this.dolbyAirShelf);
    this.dolbyAirShelf.connect(this.dolbySplitter);

    // Direct + M/S cross-feed wiring
    this.dolbySplitter.connect(this.dolbyDirectGainL, 0);
    this.dolbyDirectGainL.connect(this.dolbyMerger, 0, 0);
    this.dolbySplitter.connect(this.dolbyDirectGainR, 1);
    this.dolbyDirectGainR.connect(this.dolbyMerger, 0, 1);

    this.dolbySplitter.connect(this.dolbyCrossGainRtoL, 1);
    this.dolbyCrossGainRtoL.connect(this.dolbyMerger, 0, 0);
    this.dolbySplitter.connect(this.dolbyCrossGainLtoR, 0);
    this.dolbyCrossGainLtoR.connect(this.dolbyMerger, 0, 1);

    // Spatial acoustic reflection wiring
    this.dolbyAirShelf.connect(this.dolbySpatialBandpass);
    this.dolbySpatialBandpass.connect(this.dolbyDelayL);
    this.dolbyDelayL.connect(this.dolbySpatialWetL);
    this.dolbySpatialWetL.connect(this.dolbyMerger, 0, 0);

    this.dolbySpatialBandpass.connect(this.dolbyDelayR);
    this.dolbyDelayR.connect(this.dolbySpatialWetR);
    this.dolbySpatialWetR.connect(this.dolbyMerger, 0, 1);

    this.dolbyMerger.connect(this.dolbyLeveler);
    this.dolbyLeveler.connect(this.dolbyMakeupGain);

    // 6e. ViPER4Android FX DSP Engine (VIPER Bass, Clarity, Dynamic System, 6N1J Tube, Convolver IR, Field/Diff Surround, Cure Tech+)
    this.viperBassShelf = this.ctx.createBiquadFilter();
    this.viperBassShelf.type = 'lowshelf';
    this.viperBassShelf.frequency.value = this.viperConfig.viperBassFreqHz;

    this.viperBassPunchPeak = this.ctx.createBiquadFilter();
    this.viperBassPunchPeak.type = 'peaking';
    this.viperBassPunchPeak.frequency.value = this.viperConfig.viperBassFreqHz;
    this.viperBassPunchPeak.Q.value = 1.45;

    // ViPER Dynamic Bass parallel branch (Low-Pass -> Harmonic Punch Saturator -> Tight Compressor -> Sum)
    this.viperDynBassLp = this.ctx.createBiquadFilter();
    this.viperDynBassLp.type = 'lowpass';
    this.viperDynBassLp.frequency.value = this.viperConfig.viperDynamicBassCutoffHz;
    this.viperDynBassLp.Q.value = 0.85;

    this.viperDynBassShaper = this.ctx.createWaveShaper();
    this.viperDynBassShaper.oversample = '2x';
    this.updateViperDynBassCurve();

    this.viperDynBassComp = this.ctx.createDynamicsCompressor();
    this.viperDynBassComp.threshold.value = -20;
    this.viperDynBassComp.knee.value = 14;
    this.viperDynBassComp.ratio.value = 3.1;
    this.viperDynBassComp.attack.value = 0.004;
    this.viperDynBassComp.release.value = 0.095;

    this.viperDynBassGain = this.ctx.createGain();
    this.viperDynBassGain.gain.value = 0;

    this.viperDynBassSum = this.ctx.createGain();
    this.viperDynBassSum.gain.value = 1.0;

    this.viperClarityFilter = this.ctx.createBiquadFilter();
    this.viperClarityFilter.type = 'peaking';
    this.viperClarityFilter.frequency.value = 3400;
    this.viperClarityFilter.Q.value = 1.1;

    this.viperClarityAirFilter = this.ctx.createBiquadFilter();
    this.viperClarityAirFilter.type = 'highshelf';
    this.viperClarityAirFilter.frequency.value = 9500;

    this.viperDynamicLowShelf = this.ctx.createBiquadFilter();
    this.viperDynamicLowShelf.type = 'lowshelf';
    this.viperDynamicLowShelf.frequency.value = 85;

    this.viperDynamicHighShelf = this.ctx.createBiquadFilter();
    this.viperDynamicHighShelf.type = 'highshelf';
    this.viperDynamicHighShelf.frequency.value = 8200;

    this.viperCureFilter = this.ctx.createBiquadFilter();
    this.viperCureFilter.type = 'peaking';
    this.viperCureFilter.frequency.value = 4600;
    this.viperCureFilter.Q.value = 1.2;

    this.viperTubeShaper = this.ctx.createWaveShaper();
    this.viperTubeShaper.oversample = '2x';
    this.updateViperTubeCurve();

    this.viperDryGain = this.ctx.createGain();
    this.viperConvolver = this.ctx.createConvolver();
    this.viperConvolver.normalize = true;
    this.viperWetGain = this.ctx.createGain();
    this.viperConvSum = this.ctx.createGain();
    this.viperConvSum.gain.value = 1.0;

    this.viperSplitter = this.ctx.createChannelSplitter(2);
    this.viperMerger = this.ctx.createChannelMerger(2);
    this.viperDirectGainL = this.ctx.createGain();
    this.viperDirectGainR = this.ctx.createGain();
    this.viperCrossGainRtoL = this.ctx.createGain();
    this.viperCrossGainLtoR = this.ctx.createGain();
    this.viperDiffDelayR = this.ctx.createDelay(0.05);
    this.viperOutGain = this.ctx.createGain();
    this.viperOutGain.gain.value = 1.0;

    // Wire ViPER serial stages -> Convolver Dry/Wet -> Spatial Matrix -> Master Limiter
    this.dolbyMakeupGain.connect(this.viperBassShelf);
    this.viperBassShelf.connect(this.viperBassPunchPeak);
    this.viperBassPunchPeak.connect(this.viperDynBassSum);
    this.viperBassPunchPeak.connect(this.viperDynBassLp);
    this.viperDynBassLp.connect(this.viperDynBassShaper);
    this.viperDynBassShaper.connect(this.viperDynBassComp);
    this.viperDynBassComp.connect(this.viperDynBassGain);
    this.viperDynBassGain.connect(this.viperDynBassSum);
    this.viperDynBassSum.connect(this.viperClarityFilter);
    this.viperClarityFilter.connect(this.viperClarityAirFilter);
    this.viperClarityAirFilter.connect(this.viperDynamicLowShelf);
    this.viperDynamicLowShelf.connect(this.viperDynamicHighShelf);
    this.viperDynamicHighShelf.connect(this.viperCureFilter);
    this.viperCureFilter.connect(this.viperTubeShaper);

    this.viperTubeShaper.connect(this.viperDryGain);
    this.viperDryGain.connect(this.viperConvSum);

    this.viperTubeShaper.connect(this.viperConvolver);
    this.viperConvolver.connect(this.viperWetGain);
    this.viperWetGain.connect(this.viperConvSum);

    this.viperConvSum.connect(this.viperSplitter);
    this.viperSplitter.connect(this.viperDirectGainL, 0);
    this.viperDirectGainL.connect(this.viperMerger, 0, 0);

    this.viperSplitter.connect(this.viperDirectGainR, 1);
    this.viperDirectGainR.connect(this.viperDiffDelayR);
    this.viperDiffDelayR.connect(this.viperMerger, 0, 1);

    this.viperSplitter.connect(this.viperCrossGainRtoL, 1);
    this.viperCrossGainRtoL.connect(this.viperMerger, 0, 0);

    this.viperSplitter.connect(this.viperCrossGainLtoR, 0);
    this.viperCrossGainLtoR.connect(this.viperMerger, 0, 1);

    this.viperMerger.connect(this.viperOutGain);

    // 6f. Binaural Crossfeed & Oda Akustiği (Room Acoustics) Stage
    this.binauralSplitter = this.ctx.createChannelSplitter(2);
    this.binauralMerger = this.ctx.createChannelMerger(2);
    this.binauralDirectL = this.ctx.createGain();
    this.binauralDirectR = this.ctx.createGain();
    this.binauralCrossRtoL = this.ctx.createGain();
    this.binauralCrossLtoR = this.ctx.createGain();

    this.binauralCrossFilterL = this.ctx.createBiquadFilter();
    this.binauralCrossFilterL.type = 'lowpass';
    this.binauralCrossFilterL.frequency.value = 700;
    this.binauralCrossFilterL.Q.value = 0.707;

    this.binauralCrossFilterR = this.ctx.createBiquadFilter();
    this.binauralCrossFilterR.type = 'lowpass';
    this.binauralCrossFilterR.frequency.value = 700;
    this.binauralCrossFilterR.Q.value = 0.707;

    this.binauralDelayRtoL = this.ctx.createDelay(0.02);
    this.binauralDelayRtoL.delayTime.value = 0.0003;
    this.binauralDelayLtoR = this.ctx.createDelay(0.02);
    this.binauralDelayLtoR.delayTime.value = 0.0003;

    this.binauralDryGain = this.ctx.createGain();
    this.binauralRoomConvolver = this.ctx.createConvolver();
    this.binauralRoomConvolver.normalize = true;
    this.binauralWetGain = this.ctx.createGain();
    this.binauralRoomSum = this.ctx.createGain();
    this.binauralRoomSum.gain.value = 1.0;

    this.viperOutGain.connect(this.binauralSplitter);

    this.binauralSplitter.connect(this.binauralDirectL, 0);
    this.binauralDirectL.connect(this.binauralMerger, 0, 0);
    this.binauralSplitter.connect(this.binauralDirectR, 1);
    this.binauralDirectR.connect(this.binauralMerger, 0, 1);

    this.binauralSplitter.connect(this.binauralCrossFilterL, 1);
    this.binauralCrossFilterL.connect(this.binauralDelayRtoL);
    this.binauralDelayRtoL.connect(this.binauralCrossRtoL);
    this.binauralCrossRtoL.connect(this.binauralMerger, 0, 0);

    this.binauralSplitter.connect(this.binauralCrossFilterR, 0);
    this.binauralCrossFilterR.connect(this.binauralDelayLtoR);
    this.binauralDelayLtoR.connect(this.binauralCrossLtoR);
    this.binauralCrossLtoR.connect(this.binauralMerger, 0, 1);

    this.binauralMerger.connect(this.binauralDryGain);
    this.binauralDryGain.connect(this.binauralRoomSum);

    this.binauralMerger.connect(this.binauralRoomConvolver);
    this.binauralRoomConvolver.connect(this.binauralWetGain);
    this.binauralWetGain.connect(this.binauralRoomSum);

    // 6g. Mid/Side (Orta/Yan) Studio Stereo Matrix Stage
    this.msSplitter = this.ctx.createChannelSplitter(2);
    this.msMidL = this.ctx.createGain();
    this.msMidL.gain.value = 0.5;
    this.msMidR = this.ctx.createGain();
    this.msMidR.gain.value = 0.5;
    this.msSideL = this.ctx.createGain();
    this.msSideL.gain.value = 0.5;
    this.msSideR = this.ctx.createGain();
    this.msSideR.gain.value = -0.5;
    this.msMidGain = this.ctx.createGain();
    this.msSideGain = this.ctx.createGain();
    this.msSideToL = this.ctx.createGain();
    this.msSideToL.gain.value = 1.0;
    this.msSideToR = this.ctx.createGain();
    this.msSideToR.gain.value = -1.0;
    this.msMerger = this.ctx.createChannelMerger(2);

    this.binauralRoomSum.connect(this.msSplitter);
    this.msSplitter.connect(this.msMidL, 0);
    this.msSplitter.connect(this.msMidR, 1);
    this.msMidL.connect(this.msMidGain);
    this.msMidR.connect(this.msMidGain);
    this.msSplitter.connect(this.msSideL, 0);
    this.msSplitter.connect(this.msSideR, 1);
    this.msSideL.connect(this.msSideGain);
    this.msSideR.connect(this.msSideGain);

    this.msMidGain.connect(this.msMerger, 0, 0);
    this.msMidGain.connect(this.msMerger, 0, 1);
    this.msSideGain.connect(this.msSideToL);
    this.msSideToL.connect(this.msMerger, 0, 0);
    this.msSideGain.connect(this.msSideToR);
    this.msSideToR.connect(this.msMerger, 0, 1);

    // 7. Master Brickwall Limiter
    this.limiterNode = this.ctx.createDynamicsCompressor();
    this.limiterNode.threshold.value = this.limiterEnabled ? -0.4 : 0;
    this.limiterNode.knee.value = 2;
    this.limiterNode.ratio.value = 20;
    this.limiterNode.attack.value = 0.001;
    this.limiterNode.release.value = 0.05;

    // 8. Master Gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : Math.pow(this.volume, 2);

    this.msMerger.connect(this.limiterNode);
    this.limiterNode.connect(this.masterGain);
    this.applyDolbyDspToNodes(true);
    this.applyViperDspToNodes(true);
    this.applyBinauralDspToNodes(true);
    this.applyMidSideDspToNodes(true);

    // 9. Stereo Splitter & Analysers
    this.splitterNode = this.ctx.createChannelSplitter(2);
    this.leftAnalyser = this.ctx.createAnalyser();
    this.leftAnalyser.fftSize = 1024;
    this.leftAnalyser.smoothingTimeConstant = 0.8;

    this.rightAnalyser = this.ctx.createAnalyser();
    this.rightAnalyser.fftSize = 1024;
    this.rightAnalyser.smoothingTimeConstant = 0.8;

    this.masterAnalyser = this.ctx.createAnalyser();
    this.masterAnalyser.fftSize = 2048;
    this.masterAnalyser.smoothingTimeConstant = 0.82;

    this.masterGain.connect(this.splitterNode);
    this.splitterNode.connect(this.leftAnalyser, 0);
    this.splitterNode.connect(this.rightAnalyser, 1);
    this.masterGain.connect(this.masterAnalyser);

    // 10. Destination
    this.masterGain.connect(this.ctx.destination);
    this.syncNativeDspConfig();
  }

  private updateWaveShaperCurve() {
    if (!this.subWaveShaper) return;
    const n = 2048;
    const curve = new Float32Array(n);
    const punch = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassPunch / 100 : 0;
    const drive = 1 + punch * 3.0;

    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      if (punch <= 0.03) {
        curve[i] = x;
      } else {
        // Odd + even warm tube harmonics so sub frequencies generate audible punch
        const saturated = Math.tanh(x * drive + 0.22 * punch * x * x) / Math.tanh(drive);
        curve[i] = Math.max(-1, Math.min(1, saturated));
      }
    }
    this.subWaveShaper.curve = curve;
  }

  public getDsdStatus() {
    const isDsd = isDsdTrack(this.currentTrack);
    const configuredMode = this.dacConfig.dsdPlaybackMode || 'auto';
    const usbOrBypass =
      Boolean(this.dacConfig.usbDacMode) ||
      Boolean(this.dacConfig.hardwareBypassEnabled) ||
      Boolean(this.nativeDirectState?.usbConnected);
    const resolvedMode = resolveEffectiveDsdMode(configuredMode, usbOrBypass);
    const effectsLockedByDoP =
      (isDsd && resolvedMode === 'dop') || Boolean(this.nativeDirectState?.dsdDopLocked);
    const container: 'DSF' | 'DFF' | null = this.dsdStreamInfo?.container
      ? this.dsdStreamInfo.container
      : isDsd
        ? this.currentTrack?.format === 'DFF' || /\.dff(\b|$|\?)/i.test(this.currentTrack?.nativePath || '')
          ? 'DFF'
          : 'DSF'
        : null;
    const dsdRateHz = this.dsdStreamInfo?.dsdSampleRateHz || (isDsd ? this.currentTrack?.sampleRate || 2822400 : 0);
    const dsdMultiplierLabel = isDsd
      ? this.dsdStreamInfo?.dsdMultiplierLabel || formatDsdMultiplierLabel(dsdRateHz)
      : '';

    return {
      isDsdTrack: isDsd,
      configuredMode,
      resolvedMode,
      effectsLockedByDoP,
      container,
      dsdRateHz,
      dsdMultiplierLabel,
    };
  }

  public syncNativeDspConfig() {
    const dsdStatus = this.getDsdStatus();
    const dopLocked = dsdStatus.effectsLockedByDoP;
    NativeBridge.nativeSetDspConfig({
      subEnabled: dopLocked ? false : this.subConfig.enabled,
      subGainDb: this.subConfig.gainDb,
      cutoffHz: this.subConfig.cutoffHz,
      resonanceQ: this.subConfig.resonanceQ,
      phaseInvert: this.subConfig.phaseInvert,
      dynamicBassEnabled: dopLocked ? false : this.subConfig.dynamicBassEnabled,
      dynamicBassLevel: this.subConfig.dynamicBassLevel,
      dynamicBassPunch: this.subConfig.dynamicBassPunch,
      dynamicThresholdDb: this.subConfig.dynamicThresholdDb,
      preAmpDb: dopLocked ? 0 : this.preAmpGainDb,
      limiterEnabled: dopLocked ? false : this.limiterEnabled,
      targetBitDepth: Number(this.dacConfig.bitDepth) || 24,
      outputDriver: this.dacConfig.outputDriver || 'audiotrack',
      sampleFormatMode: this.dacConfig.sampleFormatMode || 'auto',
      sampleRateMode: this.dacConfig.sampleRateMode || 'follow',
      targetSampleRate: this.dacConfig.targetSampleRate,
      pipeline64Bit: this.dacConfig.pipeline64Bit || 'disabled',
      dsdMode: this.dacConfig.dsdPlaybackMode || 'auto',
      audioDuckingEnabled: this.dacConfig.audioDuckingEnabled !== false,
      audioDuckingLevelPct:
        typeof this.dacConfig.audioDuckingLevelPct === 'number'
          ? Math.max(10, Math.min(50, Math.round(this.dacConfig.audioDuckingLevelPct)))
          : 20,
      crossfeedMode: dopLocked
        ? 'off'
        : this.binauralConfig.crossfeedMode || (this.binauralConfig.crossfeedEnabled ? 'bs2b' : 'off'),
      ditherEnabled: dopLocked ? false : this.dacConfig.dither === 'tpdf',
      noiseShapingEnabled: dopLocked ? false : Boolean(this.dacConfig.noiseShapingEnabled),
      sincResamplerEnabled: !dopLocked && this.dacConfig.upsamplingTargetRate !== 'original',
      midSideEnabled: dopLocked ? false : this.midSideConfig.enabled,
      midGainDb: dopLocked ? 0 : this.midSideConfig.midGainDb,
      sideGainDb: dopLocked ? 0 : this.midSideConfig.sideGainDb,
      eqGains: dopLocked ? this.eqBands.map(() => 0) : this.eqBands.map((b) => b.gain),
      dolbyEnabled: dopLocked ? false : this.dolbyConfig.enabled,
      dolbyProfile: this.dolbyConfig.profile,
      dolbySurroundVirtualizer: this.dolbyConfig.surroundVirtualizer,
      dolbyDialogueEnhancer: this.dolbyConfig.dialogueEnhancer,
      dolbyBassEnhancer: this.dolbyConfig.bassEnhancer,
      dolbyVolumeLeveler: dopLocked ? false : this.dolbyConfig.volumeLeveler,
      dolbyIntelligentEq: dopLocked ? false : this.dolbyConfig.intelligentEq,
      viperEnabled: dopLocked ? false : this.viperConfig.enabled,
      viperProfile: this.viperConfig.profile,
      viperConvolverEnabled: this.viperConfig.convolverEnabled,
      viperConvolverPreset: this.viperConfig.convolverPreset,
      viperConvolverMix: this.viperConfig.convolverMix,
      viperBassEnabled: this.viperConfig.viperBassEnabled,
      viperBassMode: this.viperConfig.viperBassMode,
      viperBassFreqHz: this.viperConfig.viperBassFreqHz,
      viperBassGainDb: this.viperConfig.viperBassGainDb,
      viperClarityEnabled: this.viperConfig.viperClarityEnabled,
      viperClarityMode: this.viperConfig.viperClarityMode,
      viperClarityGainDb: this.viperConfig.viperClarityGainDb,
      viperFieldSurroundEnabled: this.viperConfig.fieldSurroundEnabled,
      viperFieldSurroundDepth: this.viperConfig.fieldSurroundDepth,
      viperFieldSurroundMidImage: this.viperConfig.fieldSurroundMidImage,
      viperDiffSurroundEnabled: this.viperConfig.differentialSurroundEnabled,
      viperDiffDelayMs: this.viperConfig.differentialDelayMs,
      viperDynamicSystemEnabled: this.viperConfig.dynamicSystemEnabled,
      viperDynamicSystemStrength: this.viperConfig.dynamicSystemStrength,
      viperTubeSimulatorEnabled: this.viperConfig.tubeSimulatorEnabled,
      viperCureTechEnabled: this.viperConfig.cureTechEnabled,
      viperDynamicBassEnabled: this.viperConfig.viperDynamicBassEnabled,
      viperDynamicBassGainDb: this.viperConfig.viperDynamicBassGainDb,
      viperDynamicBassPunch: this.viperConfig.viperDynamicBassPunch,
      viperDynamicBassCutoffHz: this.viperConfig.viperDynamicBassCutoffHz,
    });
  }

  // --- Playlist Context & Buffer-Ahead Preloading ---

  public setPlaylistContext(
    tracks: AudioTrack[],
    currentTrackId: string | null,
    options?: { isShuffle?: boolean; repeatMode?: 'off' | 'all' | 'one' }
  ) {
    this.playlistTracks = tracks;
    if (options) {
      if (options.isShuffle !== undefined) this.isShuffle = options.isShuffle;
      if (options.repeatMode !== undefined) this.repeatMode = options.repeatMode;
    }
    this.computeNextTrack(currentTrackId);
    this.preloadNextTrack(this.nextTrack);
  }

  private computeNextTrack(activeId?: string | null) {
    if (this.playlistTracks.length === 0) {
      this.nextTrack = null;
      return;
    }

    const targetId = activeId || this.currentTrack?.id;
    const currentIndex = this.playlistTracks.findIndex((t) => t.id === targetId);

    if (this.repeatMode === 'one' && this.currentTrack) {
      this.nextTrack = this.currentTrack;
      return;
    }

    if (this.isShuffle && this.playlistTracks.length > 1) {
      let nextIdx = Math.floor(Math.random() * this.playlistTracks.length);
      if (nextIdx === currentIndex) {
        nextIdx = (currentIndex + 1) % this.playlistTracks.length;
      }
      this.nextTrack = this.playlistTracks[nextIdx];
      return;
    }

    if (currentIndex === -1) {
      this.nextTrack = this.playlistTracks[0] || null;
      return;
    }

    if (this.repeatMode === 'off' && currentIndex === this.playlistTracks.length - 1) {
      this.nextTrack = null; // End of queue
      return;
    }

    const nextIndex = (currentIndex + 1) % this.playlistTracks.length;
    this.nextTrack = this.playlistTracks[nextIndex];
  }

  /**
   * Pre-loads the next track into the standby deck or decodes its buffer in advance.
   * Ensures 0ms latency when transition starts (Buffer-Ahead).
   */
  public preloadNextTrack(track: AudioTrack | null) {
    this.nextTrack = track;
    this.isNextTrackBuffered = false;
    this.nextTrackBpm = track ? track.bpm || getCachedTrackBpm(track.id) : null;
    if (!track) return;

    // Pre-analyze incoming track BPM in the background for Tempo Sync (±8%)
    void this.analyzeTrackBpmAsync(track, 'next');

    if (!this.transitionConfig.bufferAheadEnabled) return;

    const standbyEl = this.standbyAudioElement;

    if (track.sourceType === 'demo') {
      if (this.ctx) {
        this.nextBuffer = this.getOrCreateDemoBuffer(track.id, this.ctx);
        this.isNextTrackBuffered = true;
        void this.analyzeTrackBpmAsync(track, 'next', this.nextBuffer);
      }
    } else if (track.sourceType === 'gdrive' && track.driveFileId && standbyEl) {
      const existingUrl =
        track.objectUrl || this.driveObjectUrlCache.get(track.driveFileId) || '';
      if (existingUrl) {
        track.objectUrl = existingUrl;
        if (standbyEl.src !== existingUrl) {
          this.applyAudioSrcSafely(standbyEl, existingUrl);
          standbyEl.preload = 'auto';
          standbyEl.load();
        }
        this.isNextTrackBuffered = true;
      } else if (getDriveAccessTokenSync()) {
        void this.resolveDriveTrackUrl(track, true).then((resolvedUrl) => {
          if (
            resolvedUrl &&
            this.nextTrack?.id === track.id &&
            this.standbyAudioElement
          ) {
            const el = this.standbyAudioElement;
            if (el.src !== resolvedUrl) {
              this.applyAudioSrcSafely(el, resolvedUrl);
              el.preload = 'auto';
              el.load();
            }
            this.isNextTrackBuffered = true;
          }
        });
      }
    } else if (standbyEl) {
      // Native direct tracks are decoded natively in Java; skip HTMLAudio preloading so huge FLAC files aren't read twice
      if (NativeBridge.nativeSupportsDirectAudioTrack() && (track.nativePath || track.contentUri)) {
        this.isNextTrackBuffered = true;
        return;
      }
      const srcUrl = track.objectUrl || (track.file ? URL.createObjectURL(track.file) : '');
      if (srcUrl) {
        track.objectUrl = srcUrl;
        if (standbyEl.src !== srcUrl) {
          this.applyAudioSrcSafely(standbyEl, srcUrl);
          standbyEl.preload = 'auto';
          standbyEl.load();
        }
        this.isNextTrackBuffered = true;
      }
    }
  }

  private async analyzeTrackBpmAsync(
    track: AudioTrack,
    role: 'current' | 'next',
    existingBuffer?: AudioBuffer | null
  ) {
    const targetId = track.id;
    const seq = role === 'current' ? ++this.bpmAnalysisSeq : this.bpmAnalysisSeq;
    const cached = track.bpm || getCachedTrackBpm(targetId);

    if (cached) {
      if (role === 'current' && this.currentTrack?.id === targetId) {
        this.currentTrackBpm = cached;
        this.currentTrack.bpm = cached;
        this.isAnalyzingBpm = false;
        this.notify();
      } else if (role === 'next' && this.nextTrack?.id === targetId) {
        this.nextTrackBpm = cached;
        this.nextTrack.bpm = cached;
        this.notify();
      }
      return;
    }

    if (role === 'current') {
      this.isAnalyzingBpm = true;
      this.notify();
    }

    const bpm = await detectTrackBpm(track, this.ctx, existingBuffer);
    if (role === 'current') {
      if (seq === this.bpmAnalysisSeq && this.currentTrack?.id === targetId) {
        this.isAnalyzingBpm = false;
        if (bpm) {
          this.currentTrackBpm = bpm;
          this.currentTrack.bpm = bpm;
        }
        this.notify();
      }
    } else if (role === 'next' && this.nextTrack?.id === targetId && bpm) {
      this.nextTrackBpm = bpm;
      this.nextTrack.bpm = bpm;
      this.notify();
    }
  }

  public getEffectiveCrossfadeDuration(trackDurationSec = this.duration): number {
    if (!this.transitionConfig.crossfadeEnabled) return 0;
    const dur = trackDurationSec > 0 ? trackDurationSec : 180;
    if (this.transitionConfig.smartDjEnabled) {
      const activeBpm = this.currentTrackBpm || this.currentTrack?.bpm || null;
      return calculateSmartDjCrossfadeSeconds(
        activeBpm,
        this.transitionConfig.djCrossfadeBars || 4,
        dur,
        this.transitionConfig.crossfadeDuration
      );
    }
    return Math.min(this.transitionConfig.crossfadeDuration, dur * 0.45);
  }

  public getSmartDjStatus() {
    const activeBpm = this.currentTrackBpm || this.currentTrack?.bpm || null;
    const nextBpm = this.nextTrackBpm || this.nextTrack?.bpm || null;
    const bars = this.transitionConfig.djCrossfadeBars || 4;
    const smartDuration = this.getEffectiveCrossfadeDuration(this.duration);
    const previewSync =
      this.transitionConfig.smartDjEnabled && this.transitionConfig.tempoSyncEnabled
        ? computeTempoSyncRatio(activeBpm, nextBpm, 0.08)
        : { ratio: 1.0, isMatched: false, effectiveIncomingBpm: null };
    return {
      currentBpm: activeBpm,
      nextBpm,
      isAnalyzingBpm: this.isAnalyzingBpm,
      smartDjEnabled: Boolean(this.transitionConfig.smartDjEnabled),
      tempoSyncEnabled: Boolean(this.transitionConfig.tempoSyncEnabled),
      bars,
      smartCrossfadeSeconds: smartDuration,
      activeTempoSyncRatio: this.activeTempoSyncRatio,
      nextSyncPreviewRatio: previewSync.isMatched ? previewSync.ratio : null,
    };
  }

  // --- High-Resolution Playback Monitoring & Crossfade Trigger ---

  private startHighResTicker() {
    if (this.highResTicker) clearInterval(this.highResTicker);
    this.highResTicker = window.setInterval(() => {
      if (!this.isPlaying) return;

      if (this.isWinNativePlaying) {
        const now = performance.now();
        if (!this.winStatePollInflight && now - this.lastWinStatePollMs >= 250) {
          this.winStatePollInflight = true;
          this.lastWinStatePollMs = now;
          NativeBridge.winAudioState()
            .then((st) => {
              if (!st || !this.isWinNativePlaying) return;
              if (typeof st.pos === 'number' && Number.isFinite(st.pos)) {
                this.currentTime = st.pos;
              }
              if (typeof st.dur === 'number' && st.dur > 0) {
                this.duration = st.dur;
              }
              if (st.ended) {
                this.isWinNativePlaying = false;
                this.winNativeLoadedTrackId = '';
                this.isPlaying = false;
                if (this.repeatMode === 'one' && this.currentTrack) {
                  this.currentTime = 0;
                  void this.play();
                  return;
                }
                if (this.mediaCallbacks.onNext) {
                  this.mediaCallbacks.onNext();
                } else {
                  this.notify();
                }
                return;
              }
              this.notifyProgress();
            })
            .catch(() => {})
            .finally(() => {
              this.winStatePollInflight = false;
            });
        }
        return;
      }

      if (this.isNativeDirectPlaying) {
        if (typeof document !== 'undefined' && document.hidden && this.duration > 0 && this.duration - this.currentTime > 6) {
          return;
        }
        const st = NativeBridge.nativeGetPlaybackState();
        if (st) {
          this.nativeDirectState = st;
          this.currentTime = st.currentTime;
          if (st.duration > 0) this.duration = st.duration;
          if (st.ended) {
            this.nativeLoadedTrackId = '';
            this.isPlaying = false;
            if (this.repeatMode === 'one' && this.currentTrack) {
              this.currentTime = 0;
              this.play();
              return;
            }
            if (this.mediaCallbacks.onNext) {
              this.mediaCallbacks.onNext();
            } else {
              this.notify();
            }
            return;
          }
          if (!st.active && !st.isPlaying) {
            this.nativeLoadedTrackId = '';
            this.isPlaying = false;
            this.notify();
            return;
          }
          this.notifyProgress();
        }
        return;
      }

      if (this.isBufferPlaying && this.ctx && this.currentBuffer) {
        const elapsed = this.ctx.currentTime - this.bufferStartTime;
        this.currentTime = elapsed % this.currentBuffer.duration;
        this.checkBufferAheadAndCrossfade(this.currentTime, this.currentBuffer.duration);
        this.notifyProgress();
      } else if (this.isDirectHtmlFallback && this.directFallbackAudio) {
        const directEl = this.directFallbackAudio;
        if (!isNaN(directEl.duration) && directEl.duration > 0) {
          this.currentTime = directEl.currentTime;
          this.duration = directEl.duration;
          this.notifyProgress();
        }
      } else {
        const activeEl = this.activeAudioElement;
        if (activeEl && !isNaN(activeEl.duration) && activeEl.duration > 0) {
          this.currentTime = activeEl.currentTime;
          this.duration = activeEl.duration;
          this.checkBufferAheadAndCrossfade(this.currentTime, this.duration);
          this.notifyProgress();
        }
      }
    }, 125);
  }

  private checkBufferAheadAndCrossfade(currentTime: number, duration: number) {
    if (!this.isPlaying || duration <= 0 || this.isTransitioning) return;
    const remaining = duration - currentTime;

    // 1. Buffer Ahead Trigger: If 20 seconds remaining (or 60% of track), ensure next track is buffered
    const bufferAheadThreshold = Math.min(25, duration * 0.7);
    if (this.transitionConfig.bufferAheadEnabled && remaining <= bufferAheadThreshold && !this.isNextTrackBuffered) {
      if (!this.nextTrack) {
        this.computeNextTrack();
      }
      if (this.nextTrack) {
        this.preloadNextTrack(this.nextTrack);
      }
    }

    // 2. Crossfade / Smart DJ / Gapless Trigger
    if (this.nextTrack) {
      const fadeDuration = this.getEffectiveCrossfadeDuration(duration);

      const triggerThreshold = Math.max(0.08, fadeDuration);
      if (remaining <= triggerThreshold && remaining > 0) {
        this.startTransition();
      }
    }
  }

  /**
   * Executes an equal-power crossfade between Deck A and Deck B (or buffer sources),
   * providing sample-accurate, beat-bar aligned Smart DJ transitions with ±8% Tempo Sync.
   */
  public async startTransition() {
    if (this.isTransitioning || !this.nextTrack || !this.ctx) return;
    this.isTransitioning = true;

    const outgoingDeckId = this.activeDeck;
    const incomingDeckId = outgoingDeckId === 'A' ? 'B' : 'A';
    const outgoingElement = outgoingDeckId === 'A' ? this.deckA : this.deckB;
    const incomingElement = incomingDeckId === 'A' ? this.deckA : this.deckB;
    const outgoingGain = outgoingDeckId === 'A' ? this.deckAGain : this.deckBGain;
    const incomingGain = incomingDeckId === 'A' ? this.deckAGain : this.deckBGain;

    const outgoingBpm = this.currentTrackBpm || this.currentTrack?.bpm || null;
    const incomingTrack = this.nextTrack;
    const incomingBpm = this.nextTrackBpm || incomingTrack.bpm || getCachedTrackBpm(incomingTrack.id);
    const currentDur = this.duration || 10;
    const fadeDuration = this.getEffectiveCrossfadeDuration(currentDur);

    const syncEval =
      this.transitionConfig.smartDjEnabled && this.transitionConfig.tempoSyncEnabled
        ? computeTempoSyncRatio(outgoingBpm, incomingBpm, 0.08)
        : { ratio: 1.0, isMatched: false, effectiveIncomingBpm: null };
    const startPlaybackRate = syncEval.isMatched ? syncEval.ratio : 1.0;
    this.activeTempoSyncRatio = syncEval.isMatched ? syncEval.ratio : null;

    if (this.tempoSyncTimer) {
      clearInterval(this.tempoSyncTimer);
      this.tempoSyncTimer = null;
    }

    const now = this.ctx.currentTime;

    // 1. Prepare incoming deck gain
    if (incomingGain) {
      incomingGain.gain.cancelScheduledValues(now);
      incomingGain.gain.setValueAtTime(0, now);
    }

    // 2. Start incoming track with Tempo Sync (±8%)
    if (incomingTrack.sourceType === 'demo') {
      this.isBufferPlaying = true;
      const buf =
        this.nextBuffer ||
        (incomingTrack.id === 'demo-sub'
          ? generateSubwooferTestTrack(this.ctx)
          : incomingTrack.id === 'demo-cyber'
            ? generateCyberpunkSynthTrack(this.ctx)
            : generateAcousticBassTrack(this.ctx));
      this.currentBuffer = buf;
      this.duration = buf.duration;
      this.currentTime = 0;
      this.bufferStartTime = this.ctx.currentTime;

      const source = this.ctx.createBufferSource();
      source.buffer = buf;
      source.loop = this.repeatMode === 'one';
      source.playbackRate.setValueAtTime(startPlaybackRate, now);
      if (syncEval.isMatched && fadeDuration > 0.2) {
        // Gradually glide back to natural 1.0x tempo after beat-mix completes
        source.playbackRate.linearRampToValueAtTime(1.0, now + fadeDuration + 4.0);
      }

      if (incomingDeckId === 'A') {
        if (this.bufferSourceA) {
          try {
            this.bufferSourceA.stop();
            this.bufferSourceA.disconnect();
          } catch {}
        }
        this.bufferSourceA = source;
        if (this.deckAGain) source.connect(this.deckAGain);
      } else {
        if (this.bufferSourceB) {
          try {
            this.bufferSourceB.stop();
            this.bufferSourceB.disconnect();
          } catch {}
        }
        this.bufferSourceB = source;
        if (this.deckBGain) source.connect(this.deckBGain);
      }
      source.start(now);
    } else {
      this.isBufferPlaying = false;
      this.currentBuffer = null;
      if (incomingElement) {
        let srcUrl =
          incomingTrack.objectUrl ||
          (incomingTrack.file ? URL.createObjectURL(incomingTrack.file) : '');
        if (!srcUrl && incomingTrack.sourceType === 'gdrive') {
          srcUrl = await this.resolveDriveTrackUrl(incomingTrack, true);
        }
        if (srcUrl && incomingElement.src !== srcUrl) {
          this.applyAudioSrcSafely(incomingElement, srcUrl);
          incomingElement.load();
        }
        incomingElement.currentTime = 0;
        try {
          if ('preservesPitch' in incomingElement) {
            (incomingElement as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
          }
          incomingElement.playbackRate = startPlaybackRate;
        } catch {}
        try {
          if (srcUrl) {
            await incomingElement.play();
          }
        } catch (e) {
          console.warn('Incoming deck play error:', e);
        }

        if (syncEval.isMatched) {
          const settleDelayMs = Math.max(800, fadeDuration * 1000);
          const steps = 20;
          let stepIdx = 0;
          window.setTimeout(() => {
            if (this.tempoSyncTimer) clearInterval(this.tempoSyncTimer);
            this.tempoSyncTimer = window.setInterval(() => {
              stepIdx++;
              const alpha = Math.min(1, stepIdx / steps);
              const eased = startPlaybackRate + (1.0 - startPlaybackRate) * alpha;
              try {
                if (this.activeAudioElement === incomingElement) {
                  incomingElement.playbackRate = eased;
                }
              } catch {}
              if (alpha >= 1) {
                if (this.tempoSyncTimer) clearInterval(this.tempoSyncTimer);
                this.tempoSyncTimer = null;
                this.activeTempoSyncRatio = null;
                this.notify();
              }
            }, 200);
          }, settleDelayMs);
        }
      }
    }

    // 3. Automate Gains (Cosine Equal-Power DJ Crossfade Curve)
    if (fadeDuration > 0.05) {
      const curveSteps = 64;
      const outCurve = new Float32Array(curveSteps);
      const inCurve = new Float32Array(curveSteps);
      for (let i = 0; i < curveSteps; i++) {
        const p = i / (curveSteps - 1);
        outCurve[i] = Math.cos(p * Math.PI * 0.5);
        inCurve[i] = Math.sin(p * Math.PI * 0.5);
      }

      if (outgoingGain) {
        outgoingGain.gain.cancelScheduledValues(now);
        outgoingGain.gain.setValueAtTime(1.0, now);
        try {
          outgoingGain.gain.setValueCurveAtTime(outCurve, now, fadeDuration);
        } catch {
          outgoingGain.gain.linearRampToValueAtTime(0.0, now + fadeDuration);
        }
      }
      if (incomingGain) {
        incomingGain.gain.cancelScheduledValues(now);
        incomingGain.gain.setValueAtTime(0.0, now);
        try {
          incomingGain.gain.setValueCurveAtTime(inCurve, now, fadeDuration);
        } catch {
          incomingGain.gain.linearRampToValueAtTime(1.0, now + fadeDuration);
        }
      }
    } else {
      // Gapless instantaneous cut (0ms silence)
      if (outgoingGain) outgoingGain.gain.setValueAtTime(0.0, now);
      if (incomingGain) incomingGain.gain.setValueAtTime(1.0, now);
    }

    // 4. Switch active deck & notify
    this.activeDeck = incomingDeckId;
    this.currentTrack = incomingTrack;
    this.currentTrackBpm = incomingBpm || null;
    this.isNextTrackBuffered = false;
    void this.analyzeTrackBpmAsync(incomingTrack, 'current', this.currentBuffer);

    if (this.mediaCallbacks.onTrackTransition) {
      this.mediaCallbacks.onTrackTransition(incomingTrack);
    }
    this.notify();

    // 5. Cleanup when fade completes
    if (this.transitionTimer) clearTimeout(this.transitionTimer);
    this.transitionTimer = window.setTimeout(() => {
      if (outgoingElement) {
        try {
          outgoingElement.pause();
          outgoingElement.currentTime = 0;
          outgoingElement.playbackRate = 1.0;
        } catch {}
      }
      if (outgoingDeckId === 'A' && this.bufferSourceA) {
        try {
          this.bufferSourceA.stop();
          this.bufferSourceA.disconnect();
        } catch {}
        this.bufferSourceA = null;
      } else if (outgoingDeckId === 'B' && this.bufferSourceB) {
        try {
          this.bufferSourceB.stop();
          this.bufferSourceB.disconnect();
        } catch {}
        this.bufferSourceB = null;
      }
      if (outgoingGain) {
        outgoingGain.gain.setValueAtTime(0.0, this.ctx!.currentTime);
      }
      this.isTransitioning = false;
      if (!syncEval.isMatched) {
        this.activeTempoSyncRatio = null;
      }

      // Immediately buffer & analyze the NEXT track for this newly active deck!
      this.computeNextTrack();
      this.preloadNextTrack(this.nextTrack);
    }, Math.max(50, fadeDuration * 1000 + 40));
  }

  // --- Track Selection & Playback Controls ---

  public async setTrack(track: AudioTrack, options?: { crossfade?: boolean }) {
    const seq = ++this.currentSetTrackSeq;
    await this.initContext();
    if (seq !== this.currentSetTrackSeq) return;

    if (this.transitionTimer) {
      clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    this.isTransitioning = false;

    // If currently playing and crossfade requested, perform seamless crossfade
    if (options?.crossfade && this.isPlaying && this.currentTrack && this.currentTrack.id !== track.id) {
      this.nextTrack = track;
      await this.startTransition();
      return;
    }

    this.stopAllAudio();
    this.currentTrack = track;
    this.currentTime = 0;
    this.isNextTrackBuffered = false;
    this.isDirectHtmlFallback = false;
    this.dsdStreamInfo = null;

    const activeEl = this.activeAudioElement;
    const activeGain = this.activeGainNode;
    const standbyGain = this.standbyGainNode;

    if (activeGain && this.ctx) activeGain.gain.setValueAtTime(1.0, this.ctx.currentTime);
    if (standbyGain && this.ctx) standbyGain.gain.setValueAtTime(0.0, this.ctx.currentTime);

    const trackIsDsd = isDsdTrack(track);

    if (track.sourceType === 'demo') {
      this.isNativeDirectPlaying = false;
      this.isBufferPlaying = true;
      this.currentBuffer = this.getOrCreateDemoBuffer(track.id, this.ctx!);
      this.duration = this.currentBuffer.duration;
    } else if (track.sourceType === 'gdrive') {
      this.isNativeDirectPlaying = false;
      this.isBufferPlaying = false;
      this.currentBuffer = null;
      this.duration = track.duration || 0;
      const driveUrl = await this.resolveDriveTrackUrl(track, false);
      if (seq !== this.currentSetTrackSeq) return;
      if (driveUrl && activeEl) {
        this.applyAudioSrcSafely(activeEl, driveUrl);
        activeEl.load();
      }
    } else if (
      NativeBridge.nativeSupportsDirectAudioTrack() &&
      (track.nativePath || track.contentUri)
    ) {
      this.isBufferPlaying = false;
      this.currentBuffer = null;
      this.isNativeDirectPlaying = true;
      this.nativeLoadedTrackId = '';
      this.duration = track.duration || 0;
      if (trackIsDsd) {
        const container: 'DSF' | 'DFF' =
          track.format === 'DFF' || /\.dff(\b|$|\?)/i.test(track.nativePath || '') ? 'DFF' : 'DSF';
        const dsdRate = track.sampleRate && track.sampleRate >= 2822400 ? track.sampleRate : 2822400;
        this.dsdStreamInfo = {
          container,
          dsdSampleRateHz: dsdRate,
          dsdMultiplierLabel: formatDsdMultiplierLabel(dsdRate),
        };
      }
    } else if (trackIsDsd) {
      // Browser / Desktop Web Audio DSD (.dsf / .dff) 64-bit IEEE 754 +6 dB decoder
      this.isNativeDirectPlaying = false;
      this.isBufferPlaying = false;
      this.currentBuffer = null;
      let resolvedUrl =
        (NativeBridge.isWindowsExe() && track.nativePath
          ? convertNativeFilePathToUrl(track.nativePath)
          : '') ||
        convertNativeFilePathToUrl(track.objectUrl || '') ||
        track.objectUrl ||
        '';
      if (!resolvedUrl && track.file) {
        resolvedUrl = URL.createObjectURL(track.file);
        track.objectUrl = resolvedUrl;
      }
      try {
        const rawBuf = track.file
          ? await track.file.arrayBuffer()
          : resolvedUrl
            ? await (await fetch(resolvedUrl)).arrayBuffer()
            : null;
        if (seq !== this.currentSetTrackSeq) return;
        if (rawBuf && this.ctx) {
          const rawBytes = new Uint8Array(rawBuf);
          const headerInfo = parseDsdHeader(rawBytes);
          const decoded = decodeDsdBufferToPcm64(
            rawBytes,
            Math.min(192000, this.ctx.sampleRate || 48000)
          );
          if (decoded && decoded.left.length > 0) {
            const buf = this.ctx.createBuffer(2, decoded.left.length, decoded.sampleRate);
            buf.copyToChannel(new Float32Array(decoded.left), 0);
            buf.copyToChannel(new Float32Array(decoded.right), 1);
            this.currentBuffer = buf;
            this.isBufferPlaying = true;
            this.duration = buf.duration;
            this.dsdStreamInfo = {
              container: decoded.info.container,
              dsdSampleRateHz: decoded.info.dsdSampleRateHz,
              dsdMultiplierLabel: decoded.info.dsdMultiplierLabel,
            };
          } else if (headerInfo) {
            this.dsdStreamInfo = {
              container: headerInfo.container,
              dsdSampleRateHz: headerInfo.dsdSampleRateHz,
              dsdMultiplierLabel: headerInfo.dsdMultiplierLabel,
            };
          }
        }
      } catch (err) {
        console.warn('Web Audio DSD decode failed:', err);
      }
    } else {
      this.isNativeDirectPlaying = false;
      this.isBufferPlaying = false;
      this.currentBuffer = null;
      let resolvedUrl =
        (NativeBridge.isWindowsExe() && track.nativePath
          ? convertNativeFilePathToUrl(track.nativePath)
          : '') ||
        convertNativeFilePathToUrl(track.objectUrl || '') ||
        track.objectUrl ||
        '';
      if (!resolvedUrl && track.file) {
        resolvedUrl = URL.createObjectURL(track.file);
        track.objectUrl = resolvedUrl;
      }
      if (resolvedUrl) {
        track.objectUrl = resolvedUrl;
      }
      if (resolvedUrl.startsWith('content://') && this.directFallbackAudio) {
        this.isDirectHtmlFallback = true;
        this.applyAudioSrcSafely(this.directFallbackAudio, resolvedUrl);
        this.directFallbackAudio.volume = this.isMuted ? 0 : Math.pow(this.volume, 2);
        this.directFallbackAudio.load();
      } else if (activeEl && resolvedUrl) {
        this.applyAudioSrcSafely(activeEl, resolvedUrl);
        activeEl.load();
      }
    }

    this.applyDsdBypassStateToNodes();
    this.syncNativeDspConfig();
    this.configVersion++;

    this.currentTrackBpm = track.bpm || getCachedTrackBpm(track.id);
    this.activeTempoSyncRatio = null;
    void this.analyzeTrackBpmAsync(track, 'current', this.currentBuffer);

    this.computeNextTrack();
    this.preloadNextTrack(this.nextTrack);
    this.notify();
  }

  public updateCurrentTrackMetadata(trackId: string, updates: Partial<AudioTrack>) {
    if (this.currentTrack && this.currentTrack.id === trackId) {
      this.currentTrack = { ...this.currentTrack, ...updates };
      this.notify();
    }
  }

  public async play() {
    if (!this.currentTrack) return;
    await this.initContext();

    if (
      this.currentTrack?.sourceType === 'gdrive' &&
      !this.currentTrack.objectUrl &&
      this.currentTrack.driveFileId
    ) {
      const targetId = this.currentTrack.id;
      const driveUrl = await this.resolveDriveTrackUrl(this.currentTrack, false);
      if (!driveUrl || this.currentTrack?.id !== targetId) {
        this.isPlaying = false;
        this.notify();
        return;
      }
      const activeEl = this.activeAudioElement;
      if (activeEl && activeEl.src !== driveUrl) {
        this.applyAudioSrcSafely(activeEl, driveUrl);
        activeEl.load();
      }
    }

    if (this.isNativeDirectPlaying && (this.currentTrack?.nativePath || this.currentTrack?.contentUri)) {
      if (this.nativeLoadedTrackId === this.currentTrack.id) {
        NativeBridge.nativeResume();
        this.isPlaying = true;
        this.notify(true);
        this.startHighResTicker();
        return;
      }

      this.syncNativeDspConfig();
      const started = NativeBridge.nativeLoadAndPlay(
        this.currentTrack.nativePath || '',
        this.dacConfig.usbDacMode,
        this.bluetoothConfig.isHardwareBypassed || this.bluetoothConfig.codec !== 'AAC',
        this.dacConfig.hardwareBypassEnabled,
        this.currentTrack.contentUri || ''
      );

      if (started) {
        NativeBridge.nativeSetVolume(this.isMuted ? 0 : Math.pow(this.volume, 2));
        this.nativeLoadedTrackId = this.currentTrack.id;
        this.isPlaying = true;
        this.nativeDirectState = NativeBridge.nativeGetPlaybackState();
        this.notify(true);
        this.startHighResTicker();
        return;
      }

      // Fallback cleanly to HTML audio element if native extractor declines the format
      this.isNativeDirectPlaying = false;
      if (this.ctx && this.ctx.state === 'suspended') {
        await Promise.race([
          this.ctx.resume().catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, 150)),
        ]);
      }
      const fallbackUrl = this.currentTrack.objectUrl || this.currentTrack.contentUri || '';
      const mustBypassWebAudio =
        fallbackUrl.startsWith('content://') || !this.ctx || this.ctx.state !== 'running';

      if (mustBypassWebAudio && this.directFallbackAudio && fallbackUrl) {
        this.isDirectHtmlFallback = true;
        this.applyAudioSrcSafely(this.directFallbackAudio, fallbackUrl);
        this.directFallbackAudio.volume = this.isMuted ? 0 : Math.pow(this.volume, 2);
        this.directFallbackAudio.load();
      } else {
        this.isDirectHtmlFallback = false;
        const activeEl = this.activeAudioElement;
        if (activeEl && fallbackUrl) {
          this.applyAudioSrcSafely(activeEl, fallbackUrl);
          activeEl.load();
        }
      }
    }

    if (
      NativeBridge.isWindowsExe() &&
      this.currentTrack?.sourceType === 'file' &&
      this.currentTrack?.nativePath
    ) {
      if (this.isWinNativePlaying && this.winNativeLoadedTrackId === this.currentTrack.id) {
        await NativeBridge.winAudioResume();
        this.isPlaying = true;
        this.notify(true);
        this.startHighResTicker();
        return;
      }
      if (this.winAudioMode === 'winnative') {
        const startedWin = await this.tryWindowsNativePlayback(this.currentTime);
        if (startedWin) return;
      }
      await this.syncWindowsAudioOutput(undefined, undefined, false);
    }

    if (this.isBufferPlaying) {
      if (this.isPlaying) return;
      if (this.ctx && this.ctx.state !== 'running') {
        await Promise.race([
          this.ctx.resume().catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, 900)),
        ]);
      }
      if (NativeBridge.isWindowsExe() && !this.selectedSinkId && this.lastWinDefaultDeviceName) {
        const autoSink = await NativeBridge.findMatchingChromiumSinkId(this.lastWinDefaultDeviceName);
        if (autoSink) await this.applyOutputSinkToAudio(autoSink);
      }
      this.startBufferPlayback(this.currentTime);
      this.isPlaying = true;
      this.notify();
    } else if (this.isDirectHtmlFallback && this.directFallbackAudio) {
      try {
        this.directFallbackAudio.muted = false;
        this.directFallbackAudio.volume = this.isMuted ? 0 : Math.pow(this.volume, 2);
        const sinkToUse =
          this.selectedSinkId ||
          (NativeBridge.isWindowsExe() && this.lastWinDefaultDeviceName
            ? await NativeBridge.findMatchingChromiumSinkId(this.lastWinDefaultDeviceName)
            : '');
        await this.applyOutputSinkToAudio(sinkToUse);
        await this.directFallbackAudio.play();
        this.isPlaying = true;
        this.notify();
      } catch (err) {
        console.error('Direct HTML fallback playback error:', err);
        if (NativeBridge.isWindowsExe()) {
          await this.tryWindowsNativePlayback(this.currentTime);
        }
      }
    } else {
      const activeEl = this.activeAudioElement;
      if (activeEl) {
        const tryDirectFallback = async () => {
          if (!this.directFallbackAudio) return false;
          const fallbackSrc =
            (NativeBridge.isWindowsExe() && this.currentTrack?.nativePath
              ? convertNativeFilePathToUrl(this.currentTrack.nativePath)
              : '') ||
            convertNativeFilePathToUrl(
              this.currentTrack?.objectUrl || this.currentTrack?.nativePath || activeEl.currentSrc || activeEl.src || ''
            ) ||
            activeEl.src;
          if (!fallbackSrc) return false;
          try {
            const resumeAt = activeEl.currentTime || this.currentTime || 0;
            activeEl.pause();
            this.isDirectHtmlFallback = true;
            this.applyAudioSrcSafely(this.directFallbackAudio, fallbackSrc);
            this.directFallbackAudio.muted = false;
            this.directFallbackAudio.volume = this.isMuted ? 0 : Math.pow(this.volume, 2);
            const sinkToUse =
              this.selectedSinkId ||
              (NativeBridge.isWindowsExe() && this.lastWinDefaultDeviceName
                ? await NativeBridge.findMatchingChromiumSinkId(this.lastWinDefaultDeviceName)
                : '');
            await this.applyOutputSinkToAudio(sinkToUse);
            this.directFallbackAudio.load();
            if (resumeAt > 0.05) {
              try {
                this.directFallbackAudio.currentTime = resumeAt;
              } catch {}
            }
            await this.directFallbackAudio.play();
            this.isPlaying = true;
            this.notify();
            return true;
          } catch (fbErr) {
            console.error('Direct fallback error:', fbErr);
            return false;
          }
        };

        try {
          activeEl.muted = false;
          activeEl.volume = 1.0;
          if (this.ctx && this.ctx.state !== 'running') {
            await Promise.race([
              this.ctx.resume().catch(() => {}),
              new Promise<void>((resolve) => setTimeout(resolve, 900)),
            ]);
          }
          if (NativeBridge.isWindowsExe() && !this.selectedSinkId && this.lastWinDefaultDeviceName) {
            const autoSink = await NativeBridge.findMatchingChromiumSinkId(this.lastWinDefaultDeviceName);
            if (autoSink) await this.applyOutputSinkToAudio(autoSink);
          }
          // If WebAudio AudioContext fails to reach 'running' (e.g. Windows WASAPI BT driver stall)
          // or mediaSource wasn't bound cleanly, bypass via direct HTMLAudio or WinRT MediaPlayer
          const ctxStillNotRunning = !this.ctx || this.ctx.state !== 'running';
          if (ctxStillNotRunning || activeEl.error) {
            const fellBack = await tryDirectFallback();
            if (fellBack) {
              this.startHighResTicker();
              return;
            }
            if (NativeBridge.isWindowsExe()) {
              const winOk = await this.tryWindowsNativePlayback(this.currentTime);
              if (winOk) return;
            }
          }
          if (this.masterGain && this.ctx) {
            const targetVol = this.isMuted ? 0 : Math.pow(this.volume, 2);
            this.masterGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.01);
          }
          await activeEl.play();
          if (activeEl.error) {
            throw new Error('Active deck media error');
          }
          this.isPlaying = true;
          this.notify();
        } catch (err) {
          console.error('Playback error, trying HTML / Windows native fallback:', err);
          const fellBack = await tryDirectFallback();
          if (!fellBack && NativeBridge.isWindowsExe()) {
            await this.tryWindowsNativePlayback(this.currentTime);
          }
        }
      } else if (NativeBridge.isWindowsExe()) {
        await this.tryWindowsNativePlayback(this.currentTime);
      }
    }
    this.startHighResTicker();
  }

  private startBufferPlayback(startOffset = 0) {
    if (!this.ctx || !this.currentBuffer) return;

    if (this.activeDeck === 'A') {
      if (this.bufferSourceA) {
        try {
          this.bufferSourceA.stop();
          this.bufferSourceA.disconnect();
        } catch {}
      }
      this.bufferSourceA = this.ctx.createBufferSource();
      this.bufferSourceA.buffer = this.currentBuffer;
      this.bufferSourceA.loop = this.repeatMode === 'one';
      if (this.deckAGain) this.bufferSourceA.connect(this.deckAGain);
      this.bufferStartTime = this.ctx.currentTime - startOffset;
      this.bufferSourceA.start(0, startOffset % this.currentBuffer.duration);
    } else {
      if (this.bufferSourceB) {
        try {
          this.bufferSourceB.stop();
          this.bufferSourceB.disconnect();
        } catch {}
      }
      this.bufferSourceB = this.ctx.createBufferSource();
      this.bufferSourceB.buffer = this.currentBuffer;
      this.bufferSourceB.loop = this.repeatMode === 'one';
      if (this.deckBGain) this.bufferSourceB.connect(this.deckBGain);
      this.bufferStartTime = this.ctx.currentTime - startOffset;
      this.bufferSourceB.start(0, startOffset % this.currentBuffer.duration);
    }

    // Anchor Android native Notification panel & Lock Screen controls
    const activeEl = this.activeAudioElement;
    if (activeEl) {
      const SILENT_CARRIER =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      if (!activeEl.src.startsWith('data:audio/wav')) {
        activeEl.src = SILENT_CARRIER;
        activeEl.loop = true;
      }
      activeEl.play().catch(() => {});
    }
  }

  public pause() {
    if (this.isNativeDirectPlaying) {
      NativeBridge.nativePause();
    }
    if (this.isWinNativePlaying) {
      void NativeBridge.winAudioPause();
    }
    if (this.deckA) this.deckA.pause();
    if (this.deckB) this.deckB.pause();
    if (this.directFallbackAudio) this.directFallbackAudio.pause();

    if (this.bufferSourceA) {
      try {
        this.bufferSourceA.stop();
      } catch {}
    }
    if (this.bufferSourceB) {
      try {
        this.bufferSourceB.stop();
      } catch {}
    }

    if (this.highResTicker) {
      clearInterval(this.highResTicker);
      this.highResTicker = null;
    }

    this.isPlaying = false;
    this.notify();
  }

  public stop() {
    this.stopAllAudio();
    this.notify();
  }

  public clearTrack() {
    this.currentSetTrackSeq++;
    this.stopAllAudio();
    this.currentTrack = null;
    this.nextTrack = null;
    this.currentBuffer = null;
    this.nextBuffer = null;
    this.isBufferPlaying = false;
    this.isNativeDirectPlaying = false;
    this.isNextTrackBuffered = false;
    this.duration = 0;
    this.currentTime = 0;
    this.notify();
  }

  private stopAllAudio() {
    this.pause();
    NativeBridge.nativeStop();
    if (this.isWinNativePlaying || this.winNativeLoadedTrackId) {
      void NativeBridge.winAudioStop();
    }
    this.nativeLoadedTrackId = '';
    this.winNativeLoadedTrackId = '';
    this.isWinNativePlaying = false;
    this.isDirectHtmlFallback = false;
    this.currentTime = 0;
    this.activeTempoSyncRatio = null;
    if (this.tempoSyncTimer) {
      clearInterval(this.tempoSyncTimer);
      this.tempoSyncTimer = null;
    }
    if (this.deckA) {
      this.deckA.currentTime = 0;
      this.deckA.playbackRate = 1.0;
    }
    if (this.deckB) {
      this.deckB.currentTime = 0;
      this.deckB.playbackRate = 1.0;
    }
    if (this.directFallbackAudio) {
      this.directFallbackAudio.currentTime = 0;
      this.directFallbackAudio.playbackRate = 1.0;
    }
  }

  public seek(seconds: number) {
    this.currentTime = Math.max(0, Math.min(seconds, this.duration));
    if (this.isNativeDirectPlaying) {
      NativeBridge.nativeSeek(this.currentTime);
    } else if (this.isWinNativePlaying) {
      void NativeBridge.winAudioSeek(this.currentTime);
    } else if (this.isBufferPlaying) {
      if (this.isPlaying) {
        this.startBufferPlayback(this.currentTime);
      }
    } else if (this.isDirectHtmlFallback && this.directFallbackAudio) {
      this.directFallbackAudio.currentTime = this.currentTime;
    } else {
      const activeEl = this.activeAudioElement;
      if (activeEl) {
        activeEl.currentTime = this.currentTime;
      }
    }
    this.notify(true);
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    saveStoredConfig(STORAGE_KEYS.VOLUME, this.volume);
    const val = this.isMuted ? 0 : Math.pow(this.volume, 2);
    if (this.isNativeDirectPlaying) {
      NativeBridge.nativeSetVolume(val);
    }
    if (this.isWinNativePlaying) {
      void NativeBridge.winAudioVolume(val);
    }
    if (this.directFallbackAudio) {
      this.directFallbackAudio.volume = val;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    }
    this.configVersion++;
    this.notify();
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    this.setVolume(this.volume);
  }

  public setPreAmp(gainDb: number) {
    this.preAmpGainDb = gainDb;
    saveStoredConfig(STORAGE_KEYS.PREAMP, this.preAmpGainDb);
    if (this.preAmpGain && this.ctx) {
      const linear = Math.pow(10, gainDb / 20);
      this.preAmpGain.gain.setTargetAtTime(linear, this.ctx.currentTime, 0.02);
    }
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  public setEqualizerGain(bandIndex: number, gainDb: number) {
    if (this.eqBands[bandIndex]) {
      this.eqBands[bandIndex].gain = gainDb;
      saveStoredConfig(STORAGE_KEYS.EQ, this.eqBands);
      const filter = this.eqFilters[bandIndex];
      if (filter && this.ctx) {
        filter.gain.setTargetAtTime(gainDb, this.ctx.currentTime, 0.02);
      }
      this.configVersion++;
      this.syncNativeDspConfig();
      this.notify();
    }
  }

  public applyEqPreset(presetId: string) {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    preset.gains.forEach((gain, idx) => {
      if (this.eqBands[idx]) {
        this.eqBands[idx].gain = gain;
        const filter = this.eqFilters[idx];
        if (filter && this.ctx) {
          filter.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.02);
        }
      }
    });
    saveStoredConfig(STORAGE_KEYS.EQ, this.eqBands);
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  public resetEq() {
    this.applyEqPreset('flat');
  }

  public setTransitionConfig(updates: Partial<PlaybackTransitionConfig>) {
    this.transitionConfig = { ...this.transitionConfig, ...updates };
    saveStoredConfig(STORAGE_KEYS.TRANSITION, this.transitionConfig);
    this.configVersion++;
    this.notify();
  }

  private applySubwooferDspToNodes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dopLocked = this.getDsdStatus().effectsLockedByDoP;
    const subOn = !dopLocked && this.subConfig.enabled;
    const dynOn = !dopLocked && this.subConfig.dynamicBassEnabled;

    if (this.mainBranchGain) {
      this.mainBranchGain.gain.setTargetAtTime(subOn ? 0.78 : 1.0, t, 0.02);
    }

    if (this.subFilter1 && this.subFilter2) {
      this.subFilter1.frequency.setTargetAtTime(this.subConfig.cutoffHz, t, 0.02);
      this.subFilter2.frequency.setTargetAtTime(this.subConfig.cutoffHz, t, 0.02);
      this.subFilter1.Q.setTargetAtTime(this.subConfig.resonanceQ, t, 0.02);
      this.subFilter2.Q.setTargetAtTime(this.subConfig.resonanceQ, t, 0.02);
    }

    if (this.subPreDriveGain) {
      const punchFactor = dynOn ? this.subConfig.dynamicBassPunch / 100 : 0;
      this.subPreDriveGain.gain.setTargetAtTime(1.0 + punchFactor * 3.5, t, 0.02);
    }

    if (this.subGain) {
      const factor = subOn
        ? Math.pow(10, this.subConfig.gainDb / 20) * (this.subConfig.phaseInvert ? -1 : 1)
        : 0;
      this.subGain.gain.setTargetAtTime(factor, t, 0.02);
    }

    if (this.subDynamicLevelGain) {
      const dynamicLevelDb = dynOn ? this.subConfig.dynamicBassLevel : 0;
      this.subDynamicLevelGain.gain.setTargetAtTime(Math.pow(10, dynamicLevelDb / 20), t, 0.02);
    }

    if (this.subCompressor) {
      this.subCompressor.threshold.setTargetAtTime(this.subConfig.dynamicThresholdDb, t, 0.02);
      const punchFactor = dynOn ? this.subConfig.dynamicBassPunch / 100 : 0;
      const dynamicRatio = 1.8 + punchFactor * 2.2;
      this.subCompressor.ratio.setTargetAtTime(dynamicRatio, t, 0.02);
    }

    this.updateWaveShaperCurve();
  }

  private applyDsdBypassStateToNodes() {
    if (this.ctx) {
      const dopLocked = this.getDsdStatus().effectsLockedByDoP;
      const t = this.ctx.currentTime;
      this.eqFilters.forEach((filter, idx) => {
        const gain = dopLocked ? 0 : (this.eqBands[idx]?.gain ?? 0);
        filter.gain.setTargetAtTime(gain, t, 0.02);
      });
      if (this.preAmpGain) {
        const pre = dopLocked ? 1.0 : Math.pow(10, this.preAmpGainDb / 20);
        this.preAmpGain.gain.setTargetAtTime(pre, t, 0.02);
      }
    }
    this.applySubwooferDspToNodes();
    this.applyDolbyDspToNodes(false);
    this.applyViperDspToNodes(false);
    this.applyBinauralDspToNodes(false);
    this.applyMidSideDspToNodes(false);
    if (this.limiterNode && this.ctx) {
      const limOn = !this.getDsdStatus().effectsLockedByDoP && this.limiterEnabled;
      this.limiterNode.threshold.setTargetAtTime(limOn ? -0.4 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public setSubwooferConfig(updates: Partial<SubwooferConfig>) {
    if (this.getDsdStatus().effectsLockedByDoP) {
      this.notify();
      return;
    }
    this.subConfig = { ...this.subConfig, ...updates };
    saveStoredConfig(STORAGE_KEYS.SUBWOOFER, this.subConfig);
    this.applySubwooferDspToNodes();
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  private getDolbyAcousticGains(): { bassDb: number; dialogueDb: number; airDb: number } {
    if (!this.dolbyConfig.enabled) {
      return { bassDb: 0, dialogueDb: 0, airDb: 0 };
    }
    const bassNorm = Math.max(0, Math.min(100, this.dolbyConfig.bassEnhancer)) / 100;
    const dlgNorm = Math.max(0, Math.min(100, this.dolbyConfig.dialogueEnhancer)) / 100;

    let contourBass = 0;
    let contourMid = 0;
    let contourAir = 0;

    if (this.dolbyConfig.intelligentEq) {
      switch (this.dolbyConfig.profile) {
        case 'movie':
          contourBass = 2.0;
          contourMid = 1.4;
          contourAir = 2.6;
          break;
        case 'music':
          contourBass = 1.6;
          contourMid = 0.4;
          contourAir = 3.0;
          break;
        case 'game':
          contourBass = 1.8;
          contourMid = 1.0;
          contourAir = 3.4;
          break;
        case 'voice':
          contourBass = -2.2;
          contourMid = 2.4;
          contourAir = 1.2;
          break;
        case 'dynamic':
        default:
          contourBass = 1.4;
          contourMid = 0.9;
          contourAir = 2.4;
          break;
      }
    }

    return {
      bassDb: contourBass + bassNorm * 4.5,
      dialogueDb: contourMid + dlgNorm * 5.2,
      airDb: contourAir + (this.dolbyConfig.surroundVirtualizer / 100) * 1.4,
    };
  }

  private applyDolbyDspToNodes(immediate = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const setParam = (param: AudioParam | undefined, value: number) => {
      if (!param) return;
      if (immediate) {
        param.value = value;
      } else {
        param.setTargetAtTime(value, t, 0.025);
      }
    };

    const dopLocked = this.getDsdStatus().effectsLockedByDoP;
    const dolbyActive = !dopLocked && this.dolbyConfig.enabled;
    const { bassDb, dialogueDb, airDb } = dolbyActive
      ? this.getDolbyAcousticGains()
      : { bassDb: 0, dialogueDb: 0, airDb: 0 };
    setParam(this.dolbyBassShelf?.gain, bassDb);
    setParam(this.dolbyDialoguePeak?.gain, dialogueDb);
    setParam(this.dolbyAirShelf?.gain, airDb);

    const surroundNorm = dolbyActive
      ? Math.max(0, Math.min(100, this.dolbyConfig.surroundVirtualizer)) / 100
      : 0;
    const width = surroundNorm * 0.42;
    const wet = surroundNorm * 0.14;

    setParam(this.dolbyDirectGainL?.gain, 1.0 + width);
    setParam(this.dolbyDirectGainR?.gain, 1.0 + width);
    setParam(this.dolbyCrossGainRtoL?.gain, -width);
    setParam(this.dolbyCrossGainLtoR?.gain, -width);
    setParam(this.dolbySpatialWetL?.gain, wet);
    setParam(this.dolbySpatialWetR?.gain, -wet);

    const levelerActive = dolbyActive && this.dolbyConfig.volumeLeveler;
    setParam(this.dolbyLeveler?.threshold, levelerActive ? -21 : 0);
    setParam(this.dolbyLeveler?.knee, levelerActive ? 16 : 0);
    setParam(this.dolbyLeveler?.ratio, levelerActive ? 3.2 : 1);
    setParam(this.dolbyLeveler?.attack, 0.015);
    setParam(this.dolbyLeveler?.release, 0.22);
    setParam(this.dolbyMakeupGain?.gain, levelerActive ? 1.24 : 1.0);
  }

  public setDolbyConfig(updates: Partial<DolbyAudioConfig>) {
    if (this.getDsdStatus().effectsLockedByDoP) {
      this.notify();
      return;
    }
    const isTuningSliders =
      updates.surroundVirtualizer !== undefined ||
      updates.dialogueEnhancer !== undefined ||
      updates.bassEnhancer !== undefined;
    this.dolbyConfig = {
      ...this.dolbyConfig,
      ...updates,
      profile:
        updates.profile !== undefined
          ? updates.profile
          : isTuningSliders
            ? 'custom'
            : this.dolbyConfig.profile,
    };
    saveStoredConfig(STORAGE_KEYS.DOLBY, this.dolbyConfig);
    this.applyDolbyDspToNodes(false);
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  public applyDolbyProfile(profile: Exclude<DolbyAudioProfile, 'custom'>) {
    const preset = DOLBY_PROFILES[profile];
    if (!preset) return;
    this.setDolbyConfig({
      enabled: true,
      profile,
      ...preset,
    });
  }

  public resetDolbyConfig() {
    this.setDolbyConfig({
      enabled: false,
      profile: 'music',
      ...DOLBY_PROFILES.music,
    });
  }

  private updateViperTubeCurve() {
    if (!this.viperTubeShaper) return;
    const n = 2048;
    const curve = new Float32Array(n);
    const tubeOn = this.viperConfig.enabled && this.viperConfig.tubeSimulatorEnabled;
    if (!tubeOn) {
      for (let i = 0; i < n; i++) {
        curve[i] = (i * 2) / n - 1;
      }
      this.viperTubeShaper.curve = curve;
      return;
    }

    // 6N1J Triode Vacuum Tube asymmetric even+odd warm saturation
    const normFactor = Math.tanh(1.45);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      const triode = Math.tanh(x * 1.45 + 0.14 * x * x - 0.04 * x * x * x) / normFactor;
      curve[i] = Math.max(-1, Math.min(1, triode));
    }
    this.viperTubeShaper.curve = curve;
  }

  private updateViperDynBassCurve() {
    if (!this.viperDynBassShaper) return;
    const n = 2048;
    const curve = new Float32Array(n);
    const active = this.viperConfig.enabled && this.viperConfig.viperDynamicBassEnabled;
    const punchNorm = active ? Math.max(0, Math.min(100, this.viperConfig.viperDynamicBassPunch)) / 100 : 0;

    if (!active || punchNorm < 0.02) {
      for (let i = 0; i < n; i++) {
        curve[i] = (i * 2) / n - 1;
      }
      this.viperDynBassShaper.curve = curve;
      return;
    }

    // Warm harmonic punch saturator for audible, tight sub-bass on headphones and speakers
    const drive = 1.0 + punchNorm * 2.8;
    const normFactor = Math.tanh(drive);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      const saturated = Math.tanh(x * drive + 0.2 * punchNorm * x * x) / normFactor;
      curve[i] = Math.max(-1, Math.min(1, saturated));
    }
    this.viperDynBassShaper.curve = curve;
  }

  private ensureViperConvolverBuffer() {
    if (!this.ctx || !this.viperConvolver) return;
    const preset = this.viperConfig.convolverPreset;
    const sr = this.ctx.sampleRate || 48000;
    if (this.activeViperConvolverPreset === preset && this.activeViperConvolverSr === sr) {
      return;
    }
    this.activeViperConvolverPreset = preset;
    this.activeViperConvolverSr = sr;

    const durationSec =
      preset === 'concert_hall'
        ? 0.24
        : preset === 'club_rig'
          ? 0.11
          : preset === 'studio_monitor'
            ? 0.032
            : 0.022;
    const len = Math.max(256, Math.floor(sr * durationSec));
    const ir = this.ctx.createBuffer(2, len, sr);
    const L = ir.getChannelData(0);
    const R = ir.getChannelData(1);

    // Deterministic pseudo-random generator for reproducible acoustic IR tails
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return ((seed - 1) / 2147483646) * 2 - 1;
    };

    L[0] = 0.85;
    R[0] = 0.85;

    let lpL = 0;
    let lpR = 0;
    const damp =
      preset === 'tube_preamp'
        ? 0.35
        : preset === 'vinyl_master'
          ? 0.42
          : preset === 'concert_hall'
            ? 0.52
            : 0.68;

    for (let i = 1; i < len; i++) {
      const t = i / sr;
      const progress = i / len;
      let env = Math.exp(-progress * (preset === 'concert_hall' ? 5.2 : 7.5));
      if (preset === 'club_rig') {
        env *= 0.85 + 0.15 * Math.cos(2 * Math.PI * 62 * t);
      } else if (preset === 'tube_preamp') {
        env *= 0.9 + 0.1 * Math.sin(2 * Math.PI * 140 * t);
      }

      const rawL = nextRand();
      const rawR = nextRand();
      lpL = lpL + damp * (rawL - lpL);
      lpR = lpR + damp * (rawR - lpR);

      let tapL = lpL * env * 0.16;
      let tapR = lpR * env * 0.16;

      // Distinct early reflection peaks for acoustic realism
      if (i === Math.floor(sr * 0.0045)) tapL += 0.28;
      if (i === Math.floor(sr * 0.0062)) tapR += 0.26;
      if (len > Math.floor(sr * 0.015) && i === Math.floor(sr * 0.012)) tapL += 0.15;
      if (len > Math.floor(sr * 0.018) && i === Math.floor(sr * 0.015)) tapR += 0.14;

      L[i] = tapL;
      R[i] = tapR;
    }

    this.viperConvolver.buffer = ir;
  }

  private applyViperDspToNodes(immediate = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const setParam = (param: AudioParam | undefined, value: number) => {
      if (!param) return;
      if (immediate) {
        param.value = value;
      } else {
        param.setTargetAtTime(value, t, 0.025);
      }
    };

    const on = !this.getDsdStatus().effectsLockedByDoP && this.viperConfig.enabled;

    // 1. VIPER Bass (Natural / Pure / Subwoofer)
    const bassOn = on && this.viperConfig.viperBassEnabled;
    const bassFreq = Math.max(40, Math.min(100, this.viperConfig.viperBassFreqHz));
    const bassGain = bassOn ? Math.max(0, Math.min(16, this.viperConfig.viperBassGainDb)) : 0;
    const bassMode: ViperBassMode = this.viperConfig.viperBassMode;

    setParam(this.viperBassShelf?.frequency, bassFreq);
    setParam(this.viperBassPunchPeak?.frequency, bassMode === 'pure' ? bassFreq * 1.15 : bassFreq * 0.92);

    if (!bassOn) {
      setParam(this.viperBassShelf?.gain, 0);
      setParam(this.viperBassPunchPeak?.gain, 0);
    } else if (bassMode === 'natural') {
      setParam(this.viperBassShelf?.gain, bassGain * 0.72);
      setParam(this.viperBassPunchPeak?.gain, bassGain * 0.25);
    } else if (bassMode === 'pure') {
      setParam(this.viperBassShelf?.gain, bassGain * 0.45);
      setParam(this.viperBassPunchPeak?.gain, bassGain * 0.65);
    } else {
      // subwoofer mode: heavy sub shelf + resonant punch peak
      setParam(this.viperBassShelf?.gain, bassGain * 0.92);
      setParam(this.viperBassPunchPeak?.gain, bassGain * 0.42);
    }

    // 1b. ViPER Dynamic Bass (Parallel Low-Pass -> Harmonic Punch Saturator -> Compressor)
    const dynBassOn = on && this.viperConfig.viperDynamicBassEnabled;
    const dynBassCutoff = Math.max(45, Math.min(150, this.viperConfig.viperDynamicBassCutoffHz));
    const dynBassGainDb = dynBassOn ? Math.max(0, Math.min(16, this.viperConfig.viperDynamicBassGainDb)) : 0;
    const dynBassPunchNorm = dynBassOn ? Math.max(0, Math.min(100, this.viperConfig.viperDynamicBassPunch)) / 100 : 0;
    setParam(this.viperDynBassLp?.frequency, dynBassCutoff);
    setParam(this.viperDynBassComp?.threshold, -20);
    setParam(this.viperDynBassComp?.knee, 14);
    setParam(this.viperDynBassComp?.ratio, 2.0 + dynBassPunchNorm * 2.2);
    setParam(this.viperDynBassComp?.attack, 0.004);
    setParam(this.viperDynBassComp?.release, 0.095);
    this.updateViperDynBassCurve();
    const dynBassWetGain =
      dynBassOn && dynBassGainDb > 0
        ? Math.min(2.2, (Math.pow(10, dynBassGainDb / 20) - 1) * 0.55)
        : 0;
    setParam(this.viperDynBassGain?.gain, dynBassWetGain);

    // 2. VIPER Clarity (Natural / OZone+ / XHiFi)
    const clarityOn = on && this.viperConfig.viperClarityEnabled;
    const clarityDb = clarityOn ? Math.max(0, Math.min(14, this.viperConfig.viperClarityGainDb)) : 0;
    const clarityMode: ViperClarityMode = this.viperConfig.viperClarityMode;
    if (!clarityOn) {
      setParam(this.viperClarityFilter?.gain, 0);
      setParam(this.viperClarityAirFilter?.gain, 0);
    } else if (clarityMode === 'natural') {
      setParam(this.viperClarityFilter?.frequency, 3600);
      setParam(this.viperClarityFilter?.gain, clarityDb * 0.35);
      setParam(this.viperClarityAirFilter?.frequency, 9000);
      setParam(this.viperClarityAirFilter?.gain, clarityDb * 0.55);
    } else if (clarityMode === 'ozone') {
      setParam(this.viperClarityFilter?.frequency, 5200);
      setParam(this.viperClarityFilter?.gain, clarityDb * 0.45);
      setParam(this.viperClarityAirFilter?.frequency, 11500);
      setParam(this.viperClarityAirFilter?.gain, clarityDb * 0.75);
    } else {
      // xhifi
      setParam(this.viperClarityFilter?.frequency, 2900);
      setParam(this.viperClarityFilter?.gain, clarityDb * 0.62);
      setParam(this.viperClarityAirFilter?.frequency, 10000);
      setParam(this.viperClarityAirFilter?.gain, clarityDb * 0.58);
    }

    // 3. Dynamic System (Psychoacoustic Headphone Contour)
    const dynStrength = on && this.viperConfig.dynamicSystemEnabled
      ? Math.max(0, Math.min(100, this.viperConfig.dynamicSystemStrength)) / 100
      : 0;
    setParam(this.viperDynamicLowShelf?.gain, dynStrength * 3.8);
    setParam(this.viperDynamicHighShelf?.gain, dynStrength * 3.2);

    // 4. Cure Tech+ Ear Fatigue Relief + Binaural Crossfeed
    const cureOn = on && this.viperConfig.cureTechEnabled;
    setParam(this.viperCureFilter?.gain, cureOn ? -1.8 : 0);

    // 5. 6N1J Tube Simulator
    this.updateViperTubeCurve();

    // 6. Convolver (IRS Dry/Wet Matrix)
    if (on && this.viperConfig.convolverEnabled) {
      this.ensureViperConvolverBuffer();
      const mix = Math.max(0, Math.min(100, this.viperConfig.convolverMix)) / 100;
      setParam(this.viperDryGain?.gain, 1.0 - mix * 0.32);
      setParam(this.viperWetGain?.gain, mix * 0.58);
    } else {
      setParam(this.viperDryGain?.gain, 1.0);
      setParam(this.viperWetGain?.gain, 0.0);
    }

    // 7. Field Surround (M/S Matrix) + Differential Surround (Haas Delay) + Cure Tech+ Crossfeed
    const fieldOn = on && this.viperConfig.fieldSurroundEnabled;
    const width = fieldOn ? (Math.max(0, Math.min(100, this.viperConfig.fieldSurroundDepth)) / 100) * 0.45 : 0;
    const midScale = fieldOn ? 0.75 + (Math.max(0, Math.min(100, this.viperConfig.fieldSurroundMidImage)) / 100) * 0.45 : 1.0;
    const crossfeed = cureOn ? 0.14 : 0;

    const gDirect = 0.5 * (midScale + 1.0 + width) * (1.0 - crossfeed * 0.45);
    const gCross = 0.5 * (midScale - 1.0 - width) + crossfeed * 0.45;

    setParam(this.viperDirectGainL?.gain, gDirect);
    setParam(this.viperDirectGainR?.gain, gDirect);
    setParam(this.viperCrossGainRtoL?.gain, gCross);
    setParam(this.viperCrossGainLtoR?.gain, gCross);

    const diffDelaySec =
      on && this.viperConfig.differentialSurroundEnabled
        ? Math.max(2, Math.min(20, this.viperConfig.differentialDelayMs)) / 1000
        : 0;
    setParam(this.viperDiffDelayR?.delayTime, diffDelaySec);
  }

  public setViperConfig(updates: Partial<ViperConfig>) {
    if (this.getDsdStatus().effectsLockedByDoP) {
      this.notify();
      return;
    }
    const isTuningModules =
      updates.convolverEnabled !== undefined ||
      updates.convolverPreset !== undefined ||
      updates.convolverMix !== undefined ||
      updates.viperBassEnabled !== undefined ||
      updates.viperBassMode !== undefined ||
      updates.viperBassFreqHz !== undefined ||
      updates.viperBassGainDb !== undefined ||
      updates.viperClarityEnabled !== undefined ||
      updates.viperClarityMode !== undefined ||
      updates.viperClarityGainDb !== undefined ||
      updates.fieldSurroundEnabled !== undefined ||
      updates.fieldSurroundDepth !== undefined ||
      updates.fieldSurroundMidImage !== undefined ||
      updates.differentialSurroundEnabled !== undefined ||
      updates.differentialDelayMs !== undefined ||
      updates.dynamicSystemEnabled !== undefined ||
      updates.dynamicSystemStrength !== undefined ||
      updates.tubeSimulatorEnabled !== undefined ||
      updates.cureTechEnabled !== undefined ||
      updates.viperDynamicBassEnabled !== undefined ||
      updates.viperDynamicBassGainDb !== undefined ||
      updates.viperDynamicBassPunch !== undefined ||
      updates.viperDynamicBassCutoffHz !== undefined;

    this.viperConfig = {
      ...this.viperConfig,
      ...updates,
      profile:
        updates.profile !== undefined
          ? updates.profile
          : isTuningModules
            ? 'custom'
            : this.viperConfig.profile,
    };
    saveStoredConfig(STORAGE_KEYS.VIPER, this.viperConfig);
    this.applyViperDspToNodes(false);
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  public applyViperProfile(profile: Exclude<ViperProfile, 'custom'>) {
    const preset = VIPER_PROFILES[profile];
    if (!preset) return;
    this.setViperConfig({
      enabled: true,
      profile,
      ...preset,
    });
  }

  public resetViperConfig() {
    this.setViperConfig({
      enabled: false,
      profile: 'audiophile',
      ...VIPER_PROFILES.audiophile,
    });
  }

  public setDacConfig(updates: Partial<DacConfig>) {
    this.dacConfig = { ...this.dacConfig, ...updates };

    if (updates.sampleFormatMode !== undefined) {
      if (updates.sampleFormatMode === '16') {
        this.dacConfig.bitDepth = '16';
      } else if (updates.sampleFormatMode === '32' || updates.sampleFormatMode === 'float32') {
        this.dacConfig.bitDepth = '32';
      } else {
        this.dacConfig.bitDepth = '24';
      }
    } else if (updates.bitDepth !== undefined) {
      this.dacConfig.sampleFormatMode = updates.bitDepth;
    }

    if (updates.upsamplingTargetRate !== undefined) {
      const upsRate: UpsamplingTargetRate = updates.upsamplingTargetRate;
      if (upsRate === 'original') {
        this.dacConfig.sampleRateMode = 'follow';
      } else {
        this.dacConfig.sampleRateMode = 'fixed';
        this.dacConfig.targetSampleRate = upsRate;
        this.dacConfig.pipeline64Bit = 'enabled';
      }
    }

    if (this.dacConfig.targetSampleRate === 748000) {
      this.dacConfig.oversamplingFactor = 16;
    } else if (this.dacConfig.targetSampleRate === 384000) {
      this.dacConfig.oversamplingFactor = 8;
    } else if (this.dacConfig.targetSampleRate === 192000 || this.dacConfig.targetSampleRate === 176400) {
      this.dacConfig.oversamplingFactor = 4;
    } else if (this.dacConfig.targetSampleRate === 96000 || this.dacConfig.targetSampleRate === 88200) {
      this.dacConfig.oversamplingFactor = 2;
    } else {
      this.dacConfig.oversamplingFactor = 1;
    }

    saveStoredConfig(STORAGE_KEYS.DAC, this.dacConfig);
    if (
      updates.dsdPlaybackMode !== undefined ||
      updates.usbDacMode !== undefined ||
      updates.hardwareBypassEnabled !== undefined
    ) {
      this.applyDsdBypassStateToNodes();
    }
    this.configVersion++;
    this.syncNativeDspConfig();
    if (
      this.isNativeDirectPlaying &&
      (updates.bitDepth ||
        updates.outputDriver ||
        updates.sampleFormatMode ||
        updates.sampleRateMode ||
        updates.targetSampleRate ||
        updates.upsamplingTargetRate ||
        updates.pipeline64Bit ||
        updates.dsdPlaybackMode ||
        updates.dither ||
        updates.noiseShapingEnabled !== undefined)
    ) {
      setTimeout(() => {
        const st = NativeBridge.nativeGetPlaybackState();
        if (st) {
          this.nativeDirectState = st;
          this.notify();
        }
      }, 120);
    }
    this.notify();
  }

  public setLimiter(enabled: boolean) {
    this.limiterEnabled = enabled;
    saveStoredConfig(STORAGE_KEYS.LIMITER, this.limiterEnabled);
    if (this.limiterNode && this.ctx) {
      this.limiterNode.threshold.setTargetAtTime(enabled ? -0.4 : 0, this.ctx.currentTime, 0.02);
    }
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  // --- Real-time Telemetry & Metering ---

  private getCachedNativeMeterTelemetry() {
    const now = performance.now();
    if (!this.cachedNativeTelemetry || now - this.cachedNativeTelemetryMs >= 33) {
      this.cachedNativeTelemetry = NativeBridge.getNativeMeterTelemetry();
      this.cachedNativeTelemetryMs = now;
    }
    return this.cachedNativeTelemetry;
  }

  public getSubExcursion(): number {
    if (!this.isPlaying || !this.subConfig.enabled) return 0;
    if (this.isNativeDirectPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m) {
        const subGainMultiplier = Math.pow(10, this.subConfig.gainDb / 40);
        return Math.min(16, (m.subEnergy || 0) * 14 * subGainMultiplier);
      }
    }
    if (!this.subAnalyser) return 0;
    if (!this.subExcursionBuf || this.subExcursionBuf.length !== this.subAnalyser.frequencyBinCount) {
      this.subExcursionBuf = new Uint8Array(this.subAnalyser.frequencyBinCount);
    }
    const data = this.subExcursionBuf;
    this.subAnalyser.getByteFrequencyData(data);

    let sum = 0;
    const bins = Math.min(16, data.length);
    for (let i = 0; i < bins; i++) {
      sum += data[i];
    }
    const avg = sum / (bins * 255);
    const punchMultiplier = 1 + (this.subConfig.dynamicBassPunch / 100) * 0.8;
    const subGainMultiplier = Math.pow(10, this.subConfig.gainDb / 40);
    return Math.min(16, avg * 11 * punchMultiplier * subGainMultiplier);
  }

  public getStereoLevels(): { leftRms: number; rightRms: number; leftPeak: number; rightPeak: number } {
    if (!this.isPlaying) {
      return { leftRms: 0, rightRms: 0, leftPeak: 0, rightPeak: 0 };
    }
    if (this.isNativeDirectPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m) {
        return {
          leftRms: Math.min(1, m.leftRms || 0),
          rightRms: Math.min(1, m.rightRms || 0),
          leftPeak: Math.min(1.2, m.leftPeak || 0),
          rightPeak: Math.min(1.2, m.rightPeak || 0),
        };
      }
    }
    if (!this.leftAnalyser || !this.rightAnalyser) {
      return { leftRms: 0, rightRms: 0, leftPeak: 0, rightPeak: 0 };
    }

    if (!this.leftTimeScratch || this.leftTimeScratch.length !== this.leftAnalyser.fftSize) {
      this.leftTimeScratch = new Float32Array(this.leftAnalyser.fftSize);
    }
    if (!this.rightTimeScratch || this.rightTimeScratch.length !== this.rightAnalyser.fftSize) {
      this.rightTimeScratch = new Float32Array(this.rightAnalyser.fftSize);
    }
    const leftData = this.leftTimeScratch;
    const rightData = this.rightTimeScratch;
    this.leftAnalyser.getFloatTimeDomainData(leftData);
    this.rightAnalyser.getFloatTimeDomainData(rightData);

    let leftSumSq = 0;
    let rightSumSq = 0;
    let leftPeak = 0;
    let rightPeak = 0;

    for (let i = 0; i < leftData.length; i++) {
      const l = Math.abs(leftData[i]);
      const r = Math.abs(rightData[i]);
      leftSumSq += l * l;
      rightSumSq += r * r;
      if (l > leftPeak) leftPeak = l;
      if (r > rightPeak) rightPeak = r;
    }

    const leftRms = Math.sqrt(leftSumSq / leftData.length);
    const rightRms = Math.sqrt(rightSumSq / rightData.length);

    return {
      leftRms: Math.min(1, leftRms * 1.4),
      rightRms: Math.min(1, rightRms * 1.4),
      leftPeak: Math.min(1.2, leftPeak),
      rightPeak: Math.min(1.2, rightPeak),
    };
  }

  public getFrequencyData(array: Uint8Array<ArrayBuffer>): void {
    if (this.isNativeDirectPlaying && this.isPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m && Array.isArray(m.spectrum) && m.spectrum.length > 0) {
        const len = array.length;
        const specLen = m.spectrum.length;
        for (let i = 0; i < len; i++) {
          const idx = Math.min(specLen - 1, Math.floor((i / len) * specLen));
          array[i] = Math.min(255, Math.max(0, Math.round(m.spectrum[idx])));
        }
        return;
      }
    }
    if (this.masterAnalyser) {
      this.masterAnalyser.getByteFrequencyData(array);
    }
  }

  public getTimeDomainData(array: Uint8Array<ArrayBuffer>): void {
    if (this.masterAnalyser) {
      this.masterAnalyser.getByteTimeDomainData(array);
    }
  }

  public getLimiterReductionDb(): number {
    if (!this.limiterEnabled || this.getDsdStatus().effectsLockedByDoP) return 0;
    if (this.isNativeDirectPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m && typeof m.limiterGrDb === 'number' && Number.isFinite(m.limiterGrDb)) {
        return Math.min(0, m.limiterGrDb);
      }
      return 0;
    }
    if (!this.limiterNode) return 0;
    return Math.min(0, this.limiterNode.reduction || 0);
  }

  public getLiveAudioTelemetry(): {
    drDb: number;
    lufs: number;
    peakDbfs: number;
    rmsDbfs: number;
  } {
    if (!this.isPlaying) {
      this.smoothLufs = this.smoothLufs * 0.8 + -70 * 0.2;
      this.smoothDrDb = this.smoothDrDb * 0.85;
      return {
        drDb: this.smoothDrDb < 0.2 ? 0 : Math.round(this.smoothDrDb * 10) / 10,
        lufs: this.smoothLufs <= -65 ? -70 : Math.round(this.smoothLufs * 10) / 10,
        peakDbfs: -70,
        rmsDbfs: -70,
      };
    }

    if (this.isNativeDirectPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m) {
        const lRms = Math.max(0, m.leftRms || 0) / 1.45;
        const rRms = Math.max(0, m.rightRms || 0) / 1.45;
        const meanSq = Math.max(1e-10, lRms * lRms + rRms * rRms);
        const peak = Math.max(m.leftPeak || 0, m.rightPeak || 0);
        const avgRms = Math.sqrt(meanSq * 0.5);
        const rawLufs =
          typeof m.lufs === 'number' && Number.isFinite(m.lufs) && m.lufs > -69
            ? m.lufs
            : Math.max(-70, -0.691 + 10 * Math.log10(meanSq));
        const rawDr =
          typeof m.drDb === 'number' && Number.isFinite(m.drDb) && m.drDb > 0
            ? m.drDb
            : avgRms > 1e-4 && peak > avgRms
              ? Math.min(24, Math.max(0, 20 * Math.log10(peak / avgRms)))
              : 0;
        this.smoothLufs = this.smoothLufs <= -65 ? rawLufs : this.smoothLufs * 0.65 + rawLufs * 0.35;
        this.smoothDrDb = this.smoothDrDb <= 0.1 ? rawDr : this.smoothDrDb * 0.78 + rawDr * 0.22;
        return {
          drDb: Math.round(this.smoothDrDb * 10) / 10,
          lufs: Math.round(this.smoothLufs * 10) / 10,
          peakDbfs: peak > 1e-4 ? Math.max(-70, Math.round(20 * Math.log10(peak) * 10) / 10) : -70,
          rmsDbfs: avgRms > 1e-4 ? Math.max(-70, Math.round(20 * Math.log10(avgRms) * 10) / 10) : -70,
        };
      }
    }

    if (!this.leftAnalyser || !this.rightAnalyser) {
      return { drDb: 0, lufs: -70, peakDbfs: -70, rmsDbfs: -70 };
    }

    if (!this.leftTimeScratch || this.leftTimeScratch.length !== this.leftAnalyser.fftSize) {
      this.leftTimeScratch = new Float32Array(this.leftAnalyser.fftSize);
    }
    if (!this.rightTimeScratch || this.rightTimeScratch.length !== this.rightAnalyser.fftSize) {
      this.rightTimeScratch = new Float32Array(this.rightAnalyser.fftSize);
    }
    this.leftAnalyser.getFloatTimeDomainData(this.leftTimeScratch);
    this.rightAnalyser.getFloatTimeDomainData(this.rightTimeScratch);

    let lSq = 0;
    let rSq = 0;
    let peak = 0;
    const len = this.leftTimeScratch.length;
    for (let i = 0; i < len; i++) {
      const l = this.leftTimeScratch[i];
      const r = this.rightTimeScratch[i];
      lSq += l * l;
      rSq += r * r;
      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > peak) peak = al;
      if (ar > peak) peak = ar;
    }

    const meanSqSum = Math.max(1e-10, lSq / len + rSq / len);
    const avgRms = Math.sqrt(meanSqSum * 0.5);
    const rawLufs = Math.max(-70, -0.691 + 10 * Math.log10(meanSqSum));
    const rawDr =
      avgRms > 1e-4 && peak > avgRms
        ? Math.min(24, Math.max(0, 20 * Math.log10(peak / avgRms)))
        : 0;

    this.smoothLufs = this.smoothLufs <= -65 ? rawLufs : this.smoothLufs * 0.65 + rawLufs * 0.35;
    this.smoothDrDb = this.smoothDrDb <= 0.1 ? rawDr : this.smoothDrDb * 0.78 + rawDr * 0.22;

    return {
      drDb: Math.round(this.smoothDrDb * 10) / 10,
      lufs: Math.round(this.smoothLufs * 10) / 10,
      peakDbfs: peak > 1e-4 ? Math.max(-70, Math.round(20 * Math.log10(peak) * 10) / 10) : -70,
      rmsDbfs: avgRms > 1e-4 ? Math.max(-70, Math.round(20 * Math.log10(avgRms) * 10) / 10) : -70,
    };
  }

  public getHardwareSampleRate(): number {
    if (this.isNativeDirectPlaying && this.nativeDirectState?.sampleRate) {
      return this.nativeDirectState.sampleRate;
    }
    return this.ctx ? this.ctx.sampleRate : 48000;
  }

  public getNativeDirectStatus(): NativePlaybackState | null {
    return this.nativeDirectState;
  }

  public getContextDiagnostics(): { sampleRate: number; baseLatency: number; outputLatency: number } {
    return {
      sampleRate: this.ctx ? this.ctx.sampleRate : 48000,
      baseLatency: this.ctx && 'baseLatency' in this.ctx ? this.ctx.baseLatency || 0 : 0,
      outputLatency:
        this.ctx && 'outputLatency' in this.ctx
          ? (this.ctx as AudioContext & { outputLatency?: number }).outputLatency || 0
          : 0,
    };
  }

  public setBluetoothCodec(codec: BluetoothCodec) {
    let sampleRate: 48000 | 96000 | 192000 = 96000;
    let bitDepth: BitDepth = '24';
    let bitrateKbps = 990;

    switch (codec) {
      case 'LDAC':
        sampleRate = 96000;
        bitDepth = '24';
        bitrateKbps = 990;
        break;
      case 'LHDC':
        sampleRate = 192000;
        bitDepth = '24';
        bitrateKbps = 1000;
        break;
      case 'APTX_LOSSLESS':
        sampleRate = 96000;
        bitDepth = '24';
        bitrateKbps = 1200;
        break;
      case 'APTX_HD':
        sampleRate = 48000;
        bitDepth = '24';
        bitrateKbps = 576;
        break;
      case 'AAC':
        sampleRate = 48000;
        bitDepth = '24';
        bitrateKbps = 320;
        break;
      case 'DIRECT_BYPASS':
        sampleRate = 192000;
        bitDepth = '32';
        bitrateKbps = 9216;
        break;
    }

    this.bluetoothConfig = {
      ...this.bluetoothConfig,
      codec,
      sampleRate,
      bitDepth,
      bitrateKbps,
      isHardwareBypassed: codec === 'DIRECT_BYPASS' || this.bluetoothConfig.isHardwareBypassed,
    };
    saveStoredConfig(STORAGE_KEYS.BLUETOOTH, this.bluetoothConfig);

    this.setDacConfig({
      targetSampleRate: sampleRate,
      bitDepth,
      hardwareBypassEnabled: this.bluetoothConfig.isHardwareBypassed,
    });
  }

  public setHardwareBypass(enabled: boolean) {
    this.bluetoothConfig = {
      ...this.bluetoothConfig,
      isHardwareBypassed: enabled,
    };
    saveStoredConfig(STORAGE_KEYS.BLUETOOTH, this.bluetoothConfig);
    this.setDacConfig({
      hardwareBypassEnabled: enabled,
    });
    NativeBridge.nativeSetRoutingPreference(this.dacConfig.usbDacMode ? 'usbdac' : 'bluetooth', enabled);
  }

  public setUsbDacMode(enabled: boolean) {
    this.setDacConfig({
      usbDacMode: enabled,
      hardwareBypassEnabled: enabled || this.dacConfig.hardwareBypassEnabled,
      bitPerfectTransfer: enabled,
    });
    NativeBridge.nativeSetRoutingPreference(
      enabled ? 'usbdac' : 'bluetooth',
      enabled || this.dacConfig.hardwareBypassEnabled
    );
  }

  public setUsbDacDevice(device: UsbDacDevice) {
    this.setDacConfig({
      selectedUsbDac: device,
      usbDacMode: true,
      hardwareBypassEnabled: true,
      bitPerfectTransfer: true,
    });
    NativeBridge.nativeSetRoutingPreference('usbdac', true);
  }

  public setDynamicBassLevel(levelDb: number) {
    this.setSubwooferConfig({ dynamicBassLevel: Math.max(0, Math.min(18, levelDb)) });
  }

  public setDynamicBassMode(mode: DynamicBassMode) {
    let levelDb = 6;
    let punch = 65;
    let cutoff = this.subConfig.cutoffHz;

    switch (mode) {
      case 'subtle':
        levelDb = 3;
        punch = 40;
        cutoff = Math.min(cutoff, 70);
        break;
      case 'punch':
        levelDb = 6;
        punch = 65;
        cutoff = 80;
        break;
      case 'club':
        levelDb = 11;
        punch = 80;
        cutoff = 95;
        break;
      case 'seismic':
        levelDb = 16;
        punch = 95;
        cutoff = 110;
        break;
    }

    this.setSubwooferConfig({
      dynamicBassMode: mode,
      dynamicBassLevel: levelDb,
      dynamicBassPunch: punch,
      cutoffHz: cutoff,
    });
  }

  public getDynamicBassAnalysis(): DynamicBassAnalysis {
    if (!this.isPlaying || !this.subConfig.enabled) {
      return {
        subBassEnergy: 0,
        midBassEnergy: 0,
        upperBassEnergy: 0,
        bassCrestFactorDb: 0,
        dynamicCompressionDb: 0,
        harmonicSaturation: 0,
      };
    }

    if (this.isNativeDirectPlaying) {
      const m = this.getCachedNativeMeterTelemetry();
      if (m) {
        const subE = Math.min(100, Math.round((m.subEnergy || 0) * 100 * (1 + this.subConfig.dynamicBassLevel / 14)));
        const spec0 = m.spectrum?.[0] || 0;
        const spec2 = m.spectrum?.[2] || 0;
        const spec4 = m.spectrum?.[4] || 0;
        const midE = Math.min(100, Math.round((spec2 / 255) * 95 * (1 + this.subConfig.dynamicBassPunch / 120)));
        const upperE = Math.min(100, Math.round((spec4 / 255) * 90));
        const peak = Math.max(m.leftPeak || 0.01, m.rightPeak || 0.01);
        const rms = Math.max(0.01, ((m.leftRms || 0.01) + (m.rightRms || 0.01)) * 0.5);
        const crestDb = Math.min(24, Math.max(2, Math.round(20 * Math.log10(peak / rms) * 10) / 10));
        const punchNorm = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassPunch : 0;
        const sat = Math.min(100, Math.round(punchNorm * 0.85 + (this.subConfig.dynamicBassLevel / 18) * 25));
        const compEst =
          m.subEnergy > 0.35 && this.subConfig.dynamicBassEnabled
            ? Math.round(((m.subEnergy - 0.35) * 6 + spec0 / 255) * 10) / 10
            : 0;

        return {
          subBassEnergy: subE,
          midBassEnergy: midE,
          upperBassEnergy: upperE,
          bassCrestFactorDb: crestDb,
          dynamicCompressionDb: compEst,
          harmonicSaturation: sat,
        };
      }
    }

    if (!this.subAnalyser) {
      return {
        subBassEnergy: 0,
        midBassEnergy: 0,
        upperBassEnergy: 0,
        bassCrestFactorDb: 0,
        dynamicCompressionDb: 0,
        harmonicSaturation: 0,
      };
    }

    if (!this.subBassFreqScratch || this.subBassFreqScratch.length !== this.subAnalyser.frequencyBinCount) {
      this.subBassFreqScratch = new Uint8Array(this.subAnalyser.frequencyBinCount);
    }
    const data = this.subBassFreqScratch;
    this.subAnalyser.getByteFrequencyData(data);

    const subSum = (data[0] || 0) * 0.7 + (data[1] || 0) * 0.9;
    const subEnergy = Math.min(100, (subSum / 255) * 100 * (1 + this.subConfig.dynamicBassLevel / 12));

    const midSum = (data[1] || 0) * 0.5 + (data[2] || 0) * 0.9 + (data[3] || 0) * 0.6;
    const midEnergy = Math.min(100, (midSum / 350) * 100 * (1 + this.subConfig.dynamicBassPunch / 100));

    const upperSum = (data[3] || 0) * 0.4 + (data[4] || 0) * 0.8 + (data[5] || 0) * 0.8;
    const upperEnergy = Math.min(100, (upperSum / 400) * 100);

    if (!this.subBassTimeScratch || this.subBassTimeScratch.length !== this.subAnalyser.fftSize) {
      this.subBassTimeScratch = new Float32Array(this.subAnalyser.fftSize);
    }
    const floatData = this.subBassTimeScratch;
    this.subAnalyser.getFloatTimeDomainData(floatData);
    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < floatData.length; i++) {
      const v = Math.abs(floatData[i]);
      if (v > peak) peak = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / floatData.length) || 0.0001;
    const crestRatio = Math.max(1, peak / rms);
    const crestFactorDb = Math.min(24, Math.round(20 * Math.log10(crestRatio) * 10) / 10);

    const compDb = this.subCompressor ? Math.abs(this.subCompressor.reduction) : 0;
    const punchNorm = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassPunch : 0;
    const sat = Math.min(100, punchNorm * 0.85 + (this.subConfig.dynamicBassLevel / 18) * 25);

    return {
      subBassEnergy: Math.round(subEnergy),
      midBassEnergy: Math.round(midEnergy),
      upperBassEnergy: Math.round(upperEnergy),
      bassCrestFactorDb: crestFactorDb,
      dynamicCompressionDb: Math.round(compDb * 10) / 10,
      harmonicSaturation: Math.round(sat),
    };
  }

  public setParametricEqConfig(config: ParametricEqConfig) {
    this.parametricEqConfig = config;
    saveStoredConfig(STORAGE_KEYS.PEQ, config);
    if (this.ctx) {
      this.buildAudioGraph();
    }
    this.notify();
  }

  public applyHeadphoneProfile(profileId: string) {
    const dbProfile = findAutoEqEntryById(profileId);
    const profile =
      dbProfile ||
      HEADPHONE_PROFILES.find((p) => p.id === profileId) ||
      HEADPHONE_PROFILES[0];
    const newConfig: ParametricEqConfig = {
      ...this.parametricEqConfig,
      enabled: profileId !== 'flat',
      selectedProfileId: profileId,
      preAmpDb: profile.preAmp,
      bands: profile.bands.map((b, idx) => ({
        id: `peq-${idx}-${Date.now()}`,
        ...b,
        enabled: true,
      })),
    };
    this.setParametricEqConfig(newConfig);
    this.setPreAmp(profile.preAmp);
  }

  public applyAutoEqDatabaseProfile(entry: AutoEqDatabaseEntry) {
    const newConfig: ParametricEqConfig = {
      ...this.parametricEqConfig,
      enabled: true,
      selectedProfileId: entry.id,
      preAmpDb: entry.preAmp,
      bands: entry.bands.map((b, idx) => ({
        id: `autoeq-${entry.id}-${idx}-${Date.now()}`,
        ...b,
        enabled: true,
      })),
    };
    this.setParametricEqConfig(newConfig);
    this.setPreAmp(entry.preAmp);
  }

  public importAutoEqTxt(text: string): boolean {
    const { preAmp, bands } = parseAutoEqTxt(text);
    if (bands.length === 0) return false;
    const newConfig: ParametricEqConfig = {
      enabled: true,
      selectedProfileId: 'custom_imported',
      preAmpDb: preAmp,
      bands: bands.map((b, idx) => ({
        id: `imported-${idx}-${Date.now()}`,
        ...b,
        enabled: true,
      })),
    };
    this.setParametricEqConfig(newConfig);
    this.setPreAmp(preAmp);
    return true;
  }

  public updateParametricBand(index: number, patch: Partial<ParametricEqBand>) {
    if (!this.parametricEqConfig.bands[index]) return;
    const updatedBands = [...this.parametricEqConfig.bands];
    updatedBands[index] = { ...updatedBands[index], ...patch };
    const newConfig: ParametricEqConfig = {
      ...this.parametricEqConfig,
      bands: updatedBands,
    };
    this.setParametricEqConfig(newConfig);
  }

  public addParametricBand(band?: Partial<ParametricEqBand>) {
    const newBand: ParametricEqBand = {
      id: `peq-${Date.now()}`,
      type: band?.type || 'peaking',
      frequency: band?.frequency || 1000,
      gain: band?.gain || 0,
      q: band?.q || 1.41,
      enabled: band?.enabled ?? true,
    };
    const newConfig: ParametricEqConfig = {
      ...this.parametricEqConfig,
      bands: [...this.parametricEqConfig.bands, newBand],
    };
    this.setParametricEqConfig(newConfig);
  }

  public removeParametricBand(index: number) {
    const updatedBands = this.parametricEqConfig.bands.filter((_, idx) => idx !== index);
    const newConfig: ParametricEqConfig = {
      ...this.parametricEqConfig,
      bands: updatedBands,
    };
    this.setParametricEqConfig(newConfig);
  }

  private ensureBinauralConvolverBuffer() {
    if (!this.ctx || !this.binauralRoomConvolver) return;
    const preset = this.binauralConfig.roomPreset;
    if (preset === 'off') return;
    const sr = this.ctx.sampleRate || 48000;
    if (this.activeBinauralRoomPreset === preset && this.activeBinauralRoomSr === sr) {
      return;
    }

    const durationSec = preset === 'studio' ? 0.22 : preset === 'car' ? 0.28 : 1.15;
    const length = Math.max(256, Math.floor(sr * durationSec));
    const ir = this.ctx.createBuffer(2, length, sr);
    const left = ir.getChannelData(0);
    const right = ir.getChannelData(1);

    let seed = preset === 'studio' ? 1147 : preset === 'car' ? 3319 : 7901;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };

    const decayRate = preset === 'studio' ? 16 : preset === 'car' ? 12 : 4.2;
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      const env = Math.exp(-t * decayRate);
      let earlyL = 0;
      let earlyR = 0;

      if (preset === 'car') {
        if (i === Math.floor(0.0025 * sr)) earlyL += 0.65;
        if (i === Math.floor(0.0038 * sr)) earlyR += 0.58;
        if (i === Math.floor(0.0075 * sr)) {
          earlyL += 0.35;
          earlyR += 0.38;
        }
      } else if (preset === 'studio') {
        if (i === Math.floor(0.004 * sr)) earlyL += 0.45;
        if (i === Math.floor(0.005 * sr)) earlyR += 0.45;
      } else {
        if (i === Math.floor(0.014 * sr)) earlyL += 0.55;
        if (i === Math.floor(0.019 * sr)) earlyR += 0.52;
        if (i === Math.floor(0.032 * sr)) {
          earlyL += 0.32;
          earlyR += 0.3;
        }
      }

      const noiseScale = preset === 'studio' ? 0.14 : preset === 'car' ? 0.2 : 0.34;
      left[i] = Math.max(-1, Math.min(1, earlyL + rand() * env * noiseScale));
      right[i] = Math.max(-1, Math.min(1, earlyR + rand() * env * noiseScale));
    }

    this.binauralRoomConvolver.buffer = ir;
    this.activeBinauralRoomPreset = preset;
    this.activeBinauralRoomSr = sr;
  }

  private applyBinauralDspToNodes(immediate = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const tau = immediate ? 0.001 : 0.025;
    const dopLocked = this.getDsdStatus().effectsLockedByDoP;

    const mode: CrossfeedMode = dopLocked
      ? 'off'
      : this.binauralConfig.crossfeedMode ||
        (this.binauralConfig.crossfeedEnabled ? 'bs2b' : 'off');
    const preset = resolveCrossfeedParams(mode);

    this.binauralCrossFilterL?.frequency.setTargetAtTime(preset.cutoffHz, t, tau);
    this.binauralCrossFilterR?.frequency.setTargetAtTime(preset.cutoffHz, t, tau);
    this.binauralDelayRtoL?.delayTime.setTargetAtTime(preset.delayMs / 1000, t, tau);
    this.binauralDelayLtoR?.delayTime.setTargetAtTime(preset.delayMs / 1000, t, tau);

    const customActive = mode !== 'off' && this.binauralConfig.crossfeedLevel > 0;
    const crossGain =
      mode === 'off'
        ? 0
        : this.binauralConfig.crossfeedMode
          ? preset.crossGain
          : customActive
            ? Math.max(0, Math.min(1, this.binauralConfig.crossfeedLevel / 100)) * 0.42
            : preset.crossGain;
    const directGain = mode === 'off' ? 1.0 : preset.directGain;

    this.binauralDirectL?.gain.setTargetAtTime(directGain, t, tau);
    this.binauralDirectR?.gain.setTargetAtTime(directGain, t, tau);
    this.binauralCrossRtoL?.gain.setTargetAtTime(crossGain, t, tau);
    this.binauralCrossLtoR?.gain.setTargetAtTime(crossGain, t, tau);

    const room = dopLocked ? 'off' : this.binauralConfig.roomPreset;
    if (room === 'off') {
      this.binauralDryGain?.gain.setTargetAtTime(1.0, t, tau);
      this.binauralWetGain?.gain.setTargetAtTime(0.0, t, tau);
    } else {
      this.ensureBinauralConvolverBuffer();
      const wet = room === 'studio' ? 0.18 : room === 'car' ? 0.24 : 0.34;
      this.binauralDryGain?.gain.setTargetAtTime(1.0 - wet * 0.25, t, tau);
      this.binauralWetGain?.gain.setTargetAtTime(wet, t, tau);
    }
  }

  public setBinauralConfig(updates: Partial<BinauralAcousticConfig>) {
    const next: BinauralAcousticConfig = {
      ...this.binauralConfig,
      ...updates,
    };
    if (updates.crossfeedMode !== undefined) {
      const preset = resolveCrossfeedParams(updates.crossfeedMode);
      next.crossfeedEnabled = updates.crossfeedMode !== 'off';
      next.crossfeedLevel = preset.levelPercent;
    } else if (updates.crossfeedEnabled !== undefined && !updates.crossfeedEnabled) {
      next.crossfeedMode = 'off';
    } else if (updates.crossfeedEnabled && (!next.crossfeedMode || next.crossfeedMode === 'off')) {
      next.crossfeedMode = 'bs2b';
      next.crossfeedLevel = resolveCrossfeedParams('bs2b').levelPercent;
    }
    this.binauralConfig = next;
    saveStoredConfig(STORAGE_KEYS.BINAURAL, this.binauralConfig);
    this.applyBinauralDspToNodes(false);
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  private applyMidSideDspToNodes(immediate = false) {
    if (!this.ctx || !this.msMidGain || !this.msSideGain) return;
    const t = this.ctx.currentTime;
    const tau = immediate ? 0.001 : 0.025;
    const dopLocked = this.getDsdStatus().effectsLockedByDoP;
    const active = !dopLocked && this.midSideConfig.enabled;
    const midLin = active ? Math.pow(10, Math.max(-12, Math.min(12, this.midSideConfig.midGainDb)) / 20) : 1.0;
    const sideLin = active ? Math.pow(10, Math.max(-12, Math.min(12, this.midSideConfig.sideGainDb)) / 20) : 1.0;
    this.msMidGain.gain.setTargetAtTime(midLin, t, tau);
    this.msSideGain.gain.setTargetAtTime(sideLin, t, tau);
  }

  public setMidSideConfig(updates: Partial<MidSideConfig>) {
    const next: MidSideConfig = {
      ...this.midSideConfig,
      ...updates,
    };
    next.midGainDb = Math.max(-12, Math.min(12, Number(next.midGainDb) || 0));
    next.sideGainDb = Math.max(-12, Math.min(12, Number(next.sideGainDb) || 0));
    this.midSideConfig = next;
    saveStoredConfig(STORAGE_KEYS.MID_SIDE, this.midSideConfig);
    this.applyMidSideDspToNodes(false);
    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }

  public getDeviceAudioProfileSettings(): DeviceAudioProfileSettings {
    return {
      eqBands: this.eqBands.map((band) => ({ ...band })),
      parametricEqConfig: {
        ...this.parametricEqConfig,
        bands: this.parametricEqConfig.bands.map((band) => ({ ...band })),
      },
      preAmpGainDb: this.preAmpGainDb,
      subConfig: { ...this.subConfig },
      dolbyConfig: { ...this.dolbyConfig },
      viperConfig: { ...this.viperConfig },
      binauralConfig: { ...this.binauralConfig },
      midSideConfig: { ...this.midSideConfig },
      limiterEnabled: this.limiterEnabled,
    };
  }

  public applyDeviceAudioProfile(settings: DeviceAudioProfileSettings) {
    // 1. 10-Band Equalizer
    if (Array.isArray(settings.eqBands)) {
      this.eqBands = this.eqBands.map((existing, idx) => {
        const incoming = settings.eqBands[idx];
        const nextGain =
          incoming && typeof incoming.gain === 'number' && Number.isFinite(incoming.gain)
            ? Math.max(-12, Math.min(12, incoming.gain))
            : existing.gain;
        const filter = this.eqFilters[idx];
        if (filter && this.ctx) {
          filter.gain.setTargetAtTime(nextGain, this.ctx.currentTime, 0.02);
        }
        return { ...existing, gain: nextGain };
      });
      saveStoredConfig(STORAGE_KEYS.EQ, this.eqBands);
    }

    // 2. Parametric EQ & AutoEQ Profile
    if (settings.parametricEqConfig) {
      this.parametricEqConfig = {
        ...settings.parametricEqConfig,
        bands: Array.isArray(settings.parametricEqConfig.bands)
          ? settings.parametricEqConfig.bands.map((band) => ({ ...band }))
          : [],
      };
      saveStoredConfig(STORAGE_KEYS.PEQ, this.parametricEqConfig);
    }

    // 3. PreAmp & Limiter
    if (typeof settings.preAmpGainDb === 'number' && Number.isFinite(settings.preAmpGainDb)) {
      this.preAmpGainDb = settings.preAmpGainDb;
      saveStoredConfig(STORAGE_KEYS.PREAMP, this.preAmpGainDb);
      if (this.preAmpGain && this.ctx) {
        this.preAmpGain.gain.setTargetAtTime(
          Math.pow(10, this.preAmpGainDb / 20),
          this.ctx.currentTime,
          0.02
        );
      }
    }

    if (typeof settings.limiterEnabled === 'boolean') {
      this.limiterEnabled = settings.limiterEnabled;
      saveStoredConfig(STORAGE_KEYS.LIMITER, this.limiterEnabled);
      if (this.limiterNode && this.ctx) {
        this.limiterNode.threshold.setTargetAtTime(
          this.limiterEnabled ? -0.4 : 0,
          this.ctx.currentTime,
          0.02
        );
      }
    }

    // 4. Subwoofer & Dynamic Bass
    if (settings.subConfig) {
      this.subConfig = { ...this.subConfig, ...settings.subConfig };
      saveStoredConfig(STORAGE_KEYS.SUBWOOFER, this.subConfig);
      if (this.ctx) {
        const t = this.ctx.currentTime;
        this.mainBranchGain?.gain.setTargetAtTime(this.subConfig.enabled ? 0.78 : 1.0, t, 0.02);
        this.subFilter1?.frequency.setTargetAtTime(this.subConfig.cutoffHz, t, 0.02);
        this.subFilter2?.frequency.setTargetAtTime(this.subConfig.cutoffHz, t, 0.02);
        this.subFilter1?.Q.setTargetAtTime(this.subConfig.resonanceQ, t, 0.02);
        this.subFilter2?.Q.setTargetAtTime(this.subConfig.resonanceQ, t, 0.02);
        const punchFactor = this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassPunch / 100 : 0;
        this.subPreDriveGain?.gain.setTargetAtTime(1.0 + punchFactor * 3.5, t, 0.02);
        this.subDynamicLevelGain?.gain.setTargetAtTime(
          Math.pow(10, (this.subConfig.dynamicBassEnabled ? this.subConfig.dynamicBassLevel : 0) / 20),
          t,
          0.02
        );
        this.subGain?.gain.setTargetAtTime(
          this.subConfig.enabled
            ? Math.pow(10, this.subConfig.gainDb / 20) * (this.subConfig.phaseInvert ? -1 : 1)
            : 0,
          t,
          0.02
        );
        this.updateWaveShaperCurve();
      }
    }

    // 5. Dolby Audio
    if (settings.dolbyConfig) {
      this.dolbyConfig = { ...this.dolbyConfig, ...settings.dolbyConfig };
      saveStoredConfig(STORAGE_KEYS.DOLBY, this.dolbyConfig);
      this.applyDolbyDspToNodes(false);
    }

    // 6. ViPER4Android FX
    if (settings.viperConfig) {
      this.viperConfig = { ...this.viperConfig, ...settings.viperConfig };
      saveStoredConfig(STORAGE_KEYS.VIPER, this.viperConfig);
      this.applyViperDspToNodes(false);
    }

    // 7. Oda Akustiği & Binaural Crossfeed
    if (settings.binauralConfig) {
      this.binauralConfig = { ...this.binauralConfig, ...settings.binauralConfig };
      saveStoredConfig(STORAGE_KEYS.BINAURAL, this.binauralConfig);
      this.applyBinauralDspToNodes(false);
    }

    // 8. Mid/Side (Orta/Yan) Sahne Kontrolü
    if (settings.midSideConfig) {
      this.midSideConfig = {
        enabled: Boolean(settings.midSideConfig.enabled),
        midGainDb: Math.max(-12, Math.min(12, Number(settings.midSideConfig.midGainDb) || 0)),
        sideGainDb: Math.max(-12, Math.min(12, Number(settings.midSideConfig.sideGainDb) || 0)),
      };
      saveStoredConfig(STORAGE_KEYS.MID_SIDE, this.midSideConfig);
      this.applyMidSideDspToNodes(false);
    }

    // Rebuild audio graph once if PEQ filter topology changed while AudioContext is initialized
    if (this.ctx) {
      this.buildAudioGraph();
    }

    this.configVersion++;
    this.syncNativeDspConfig();
    this.notify();
  }
}

export const audioEngine = new AudioEngine();
