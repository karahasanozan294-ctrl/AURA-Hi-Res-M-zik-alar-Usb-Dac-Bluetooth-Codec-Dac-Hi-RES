import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ParametricEqPanel } from './ParametricEqPanel';
import { DeviceAudioProfilesPanel } from './DeviceAudioProfilesPanel';
import type { DeviceAudioProfileState } from '../audio/deviceAudioProfileManager';
import {
  AcousticRoomPreset,
  BinauralAcousticConfig,
  CrossfeedMode,
  MidSideConfig,
  ParametricEqBand,
  ParametricEqConfig,
  UpsamplingTargetRate,
} from '../types/audio';
import { CROSSFEED_PRESETS, UPSAMPLING_OPTIONS } from '../audio/dspProcessors';
import type { RealAudioQualitySnapshot } from '../utils/audioQuality';
import { formatSampleRateKhz } from '../utils/audioQuality';

import {
  X,
  Settings,
  Palette,
  Maximize,
  Minimize,
  Sliders,
  Waves,
  Radio,
  Usb,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Share2,
  Layers,
  Headphones,
  Speaker,
  Flame,
  Zap,
  Activity,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Moon,
  Clock,
  Disc3,
  Cpu,
  Bell,
  HardDrive,
  Smartphone,
  RefreshCw,
  FolderSearch,
  FolderPlus,
  PlaySquare,
  Sun,
  Globe,
  Search,
  AlertTriangle,
  Bluetooth,
  Info,
  Shield,
  Volume2,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../i18n/translations';
import {
  AudioOutputDriver,
  AudioTrack,
  BluetoothCodec,
  BluetoothCodecConfig,
  ColorMode,
  DacConfig,
  DesignSkinId,
  DolbyAudioConfig,
  DolbyAudioProfile,
  DsdPlaybackMode,
  EqualizerBand,
  Pipeline64Mode,
  PlaybackTransitionConfig,
  SampleFormatMode,
  SampleRateMode,
  SleepTimerConfig,
  SubwooferConfig,
  TargetSampleRate,
  ThemeId,
  UsbDacDevice,
  ViperBassMode,
  ViperClarityMode,
  ViperConfig,
  ViperConvolverPreset,
  ViperProfile,
} from '../types/audio';
import {
  APP_DESIGN_PRESETS,
  APP_THEMES,
  getLocalizedDesignPreset,
  getLocalizedThemeName,
} from '../utils/appDesigns';
import { audioEngine, DOLBY_PROFILES, EQ_PRESETS, VIPER_PROFILES } from '../audio/audioEngine';
import {
  AudioHardwareInfo,
  NativeBridge,
  NativePermissionStatus,
} from '../utils/nativeBridge';
import { MusicDatabase } from '../utils/musicDatabase';

export { APP_THEMES };

export type SettingsTabId =
  | 'subwoofer'
  | 'dynamicbass'
  | 'dolby'
  | 'viper'
  | 'output'
  | 'hardware'
  | 'equalizer'
  | 'transitions'
  | 'sleeptimer'
  | 'theme_rgb'
  | 'share'
  | 'about';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  designSkin?: DesignSkinId;
  onSelectDesignSkin?: (skinId: DesignSkinId, applyRecommendedTheme?: boolean) => void;
  coverAuraSync?: boolean;
  onToggleCoverAuraSync?: (enabled: boolean) => void;
  cdSpinEnabled?: boolean;
  onToggleCdSpin?: (enabled: boolean) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  subConfig: SubwooferConfig;
  onSubConfigChange: (updates: Partial<SubwooferConfig>) => void;
  dolbyConfig?: DolbyAudioConfig;
  onDolbyConfigChange?: (updates: Partial<DolbyAudioConfig>) => void;
  onApplyDolbyProfile?: (profile: Exclude<DolbyAudioProfile, 'custom'>) => void;
  onResetDolby?: () => void;
  viperConfig?: ViperConfig;
  onViperConfigChange?: (updates: Partial<ViperConfig>) => void;
  onApplyViperProfile?: (profile: Exclude<ViperProfile, 'custom'>) => void;
  onResetViper?: () => void;
  dacConfig: DacConfig;
  onDacConfigChange: (updates: Partial<DacConfig>) => void;
  bluetoothConfig: BluetoothCodecConfig;
  onSelectBluetoothCodec: (codec: BluetoothCodec) => void;
  onToggleHardwareBypass: (enabled: boolean) => void;
  onToggleUsbDacMode: (enabled: boolean) => void;
  onSelectUsbDevice: (device: UsbDacDevice) => void;
  hardwareSampleRate: number;
  audioDiagnostics?: { sampleRate: number; baseLatency: number; outputLatency: number };
  transitionConfig: PlaybackTransitionConfig;
  onTransitionConfigChange: (updates: Partial<PlaybackTransitionConfig>) => void;
  eqBands?: EqualizerBand[];
  onBandChange?: (idx: number, gain: number) => void;
  onApplyPreset?: (id: string) => void;
  onResetEq?: () => void;
  preAmpDb?: number;
  onPreAmpChange?: (db: number) => void;
  limiterEnabled?: boolean;
  onLimiterToggle?: () => void;
  initialTab?: SettingsTabId;
  sleepTimerConfig?: SleepTimerConfig;
  onStartSleepTimer?: (minutes: number, options?: { stopOnTrackEnd?: boolean; fadeOut?: boolean; powerSaveOnComplete?: boolean }) => void;
  onCancelSleepTimer?: () => void;
  onExtendSleepTimer?: (additionalMinutes: number) => void;
  onUpdateSleepTimerOptions?: (options: Partial<SleepTimerConfig>) => void;
  onTriggerPowerSavingNow?: () => void;
  onOpenMusicScanner?: () => void;
  onInternalTracksAdded?: (newTracks: AudioTrack[]) => void;
  onAddFiles?: (files: FileList) => void;
  onOpenMobileTest?: () => void;
  parametricEqConfig?: ParametricEqConfig;
  onParametricEqChange?: (config: ParametricEqConfig) => void;
  onApplyHeadphoneProfile?: (profileId: string) => void;
  onImportAutoEqTxt?: (text: string) => boolean;
  onUpdateParametricBand?: (index: number, patch: Partial<ParametricEqBand>) => void;
  onAddParametricBand?: () => void;
  onRemoveParametricBand?: (index: number) => void;
  binauralConfig?: BinauralAcousticConfig;
  onBinauralConfigChange?: (updates: Partial<BinauralAcousticConfig>) => void;
  midSideConfig?: MidSideConfig;
  onMidSideConfigChange?: (updates: Partial<MidSideConfig>) => void;
  realAudioQuality?: RealAudioQualitySnapshot;
  currentTrack?: AudioTrack | null;
  deviceProfileState?: DeviceAudioProfileState;
  onSaveDeviceProfile?: () => void;
  onAutoSwitchDeviceProfile?: (enabled: boolean) => void;
  onDeleteDeviceProfile?: (deviceId: string) => void;
  onApplySavedDeviceProfile?: (deviceId: string) => void;
  onRefreshAudioDevices?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  colorMode,
  onChangeColorMode,
  currentTheme,
  onSelectTheme,
  designSkin = 'obsidian_studio',
  onSelectDesignSkin,
  coverAuraSync = true,
  onToggleCoverAuraSync,
  cdSpinEnabled = true,
  onToggleCdSpin,
  isFullscreen,
  onToggleFullscreen,
  subConfig,
  onSubConfigChange,
  dolbyConfig = audioEngine.dolbyConfig,
  onDolbyConfigChange = (updates) => audioEngine.setDolbyConfig(updates),
  onApplyDolbyProfile = (profile) => audioEngine.applyDolbyProfile(profile),
  onResetDolby = () => audioEngine.resetDolbyConfig(),
  viperConfig = audioEngine.viperConfig,
  onViperConfigChange = (updates) => audioEngine.setViperConfig(updates),
  onApplyViperProfile = (profile) => audioEngine.applyViperProfile(profile),
  onResetViper = () => audioEngine.resetViperConfig(),
  dacConfig,
  onDacConfigChange,
  bluetoothConfig,
  onSelectBluetoothCodec,
  onToggleHardwareBypass,
  onToggleUsbDacMode,
  onSelectUsbDevice,
  hardwareSampleRate,
  audioDiagnostics,
  transitionConfig,
  onTransitionConfigChange,
  eqBands = [],
  onBandChange,
  onApplyPreset,
  onResetEq,
  preAmpDb = 0,
  onPreAmpChange,
  limiterEnabled = true,
  onLimiterToggle,
  initialTab = 'subwoofer',
  sleepTimerConfig,
  onStartSleepTimer,
  onCancelSleepTimer,
  onExtendSleepTimer,
  onUpdateSleepTimerOptions,
  onTriggerPowerSavingNow,
  onOpenMusicScanner,
  onInternalTracksAdded,
  onAddFiles,
  onOpenMobileTest,
  parametricEqConfig,
  onParametricEqChange,
  onApplyHeadphoneProfile,
  onImportAutoEqTxt,
  onUpdateParametricBand,
  onAddParametricBand,
  onRemoveParametricBand,
  binauralConfig = audioEngine.binauralConfig,
  onBinauralConfigChange = (updates) => audioEngine.setBinauralConfig(updates),
  midSideConfig = audioEngine.midSideConfig,
  onMidSideConfigChange = (updates) => audioEngine.setMidSideConfig(updates),
  realAudioQuality,
  currentTrack,
  deviceProfileState,
  onSaveDeviceProfile,
  onAutoSwitchDeviceProfile,
  onDeleteDeviceProfile,
  onApplySavedDeviceProfile,
  onRefreshAudioDevices,
}) => {
  const { t, language, setLanguage, languageInfo } = useLanguage();
  const settingsFileInputRef = React.useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [langSearch, setLangSearch] = useState('');
  const [selectedDurationMins, setSelectedDurationMins] = useState<number>(() => {
    return sleepTimerConfig?.durationMinutes || 30;
  });
  const [, setDsdLiveTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    return audioEngine.subscribe(() => {
      setDsdLiveTick((v) => (v + 1) % 1000000);
    });
  }, [isOpen]);

  const dsdStatus = audioEngine.getDsdStatus();

  // Audio Hardware & Android Permissions state
  const [hardwareInfo, setHardwareInfo] = useState<AudioHardwareInfo | null>(null);
  const [isLoadingHw, setIsLoadingHw] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<NativePermissionStatus>(() =>
    NativeBridge.getPermissionStatus()
  );
  const [hwStatusMessage, setHwStatusMessage] = useState<string | null>(null);
  const [isScanningInternalFromSettings, setIsScanningInternalFromSettings] = useState(false);

  const refreshHardwareAndPermissions = async () => {
    setIsLoadingHw(true);
    try {
      const perms = NativeBridge.getPermissionStatus();
      setPermissionStatus(perms);
      const info = await NativeBridge.getAudioHardwareInfo(
        audioDiagnostics?.sampleRate || hardwareSampleRate,
        audioDiagnostics?.baseLatency
      );
      setHardwareInfo(info);
    } catch (e) {
      console.warn('Hardware inspection failed:', e);
    } finally {
      setIsLoadingHw(false);
    }
  };

  const [batteryOptIgnored, setBatteryOptIgnored] = useState<boolean>(() =>
    NativeBridge.isBatteryOptimizationIgnored()
  );

  useEffect(() => {
    if (isOpen && (activeTab === 'hardware' || activeTab === 'output')) {
      refreshHardwareAndPermissions();
      setBatteryOptIgnored(NativeBridge.isBatteryOptimizationIgnored());
      const onHwChanged = () => {
        refreshHardwareAndPermissions();
        setBatteryOptIgnored(NativeBridge.isBatteryOptimizationIgnored());
      };
      const onFocus = () => {
        setBatteryOptIgnored(NativeBridge.isBatteryOptimizationIgnored());
      };
      window.addEventListener('aurasub-hw-changed', onHwChanged);
      window.addEventListener('focus', onFocus);
      return () => {
        window.removeEventListener('aurasub-hw-changed', onHwChanged);
        window.removeEventListener('focus', onFocus);
      };
    }
  }, [isOpen, activeTab, hardwareSampleRate]);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (sleepTimerConfig?.durationMinutes) {
      setSelectedDurationMins(sleepTimerConfig.durationMinutes);
    }
  }, [sleepTimerConfig?.durationMinutes]);

  const [limiterGrDb, setLimiterGrDb] = useState(0);
  const [limiterPeakGrDb, setLimiterPeakGrDb] = useState(0);
  const [liveTelemetry, setLiveTelemetry] = useState({ drDb: 0, lufs: -70, peakDbfs: -70, rmsDbfs: -70 });
  const [profileQuickSaved, setProfileQuickSaved] = useState(false);

  useEffect(() => {
    if (!isOpen || (activeTab !== 'output' && activeTab !== 'subwoofer' && activeTab !== 'dynamicbass')) {
      return;
    }
    let lastPeak = 0;
    const sample = () => {
      const gr = Math.min(0, audioEngine.getLimiterReductionDb() || 0);
      setLimiterGrDb(gr);
      if (gr < lastPeak) {
        lastPeak = gr;
      } else {
        lastPeak = lastPeak * 0.92 + gr * 0.08;
        if (Math.abs(lastPeak) < 0.05) lastPeak = 0;
      }
      setLimiterPeakGrDb(lastPeak);
      if (activeTab === 'output') {
        setLiveTelemetry(audioEngine.getLiveAudioTelemetry());
      }
    };
    sample();
    const timer = window.setInterval(sample, 90);
    return () => window.clearInterval(timer);
  }, [isOpen, activeTab]);

  const activeCrossfeedMode: CrossfeedMode =
    binauralConfig.crossfeedMode || (binauralConfig.crossfeedEnabled ? 'bs2b' : 'off');
  const activeUpsamplingRate: UpsamplingTargetRate =
    dacConfig.upsamplingTargetRate !== undefined ? dacConfig.upsamplingTargetRate : 'original';
  const tpdfEnabled = dacConfig.dither === 'tpdf';
  const noiseShapingEnabled = Boolean(dacConfig.noiseShapingEnabled);

  const renderAntiClippingStrip = (compact = false) => {
    const grAbs = Math.min(18, Math.abs(limiterGrDb));
    const peakAbs = Math.min(18, Math.abs(limiterPeakGrDb));
    const barPct = Math.min(100, (grAbs / 18) * 100);
    const peakPct = Math.min(100, (peakAbs / 18) * 100);
    const isProtecting = limiterEnabled && !dsdStatus.effectsLockedByDoP && grAbs >= 0.1;

    return (
      <div
        className={`bg-[#17171a] rounded-2xl border border-amber-500/30 flex flex-col gap-3 ${
          compact ? 'p-3.5' : 'p-4 sm:p-5'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Otomatik Anti-Clipping Limiter</span>
            </h3>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Subwoofer &amp; Dinamik Bas kazancı arttığında 0 dBFS üstü kırpılmayı yumuşakça sınırlar
            </p>
          </div>
          {onLimiterToggle && (
            <button
              type="button"
              disabled={dsdStatus.effectsLockedByDoP}
              onClick={onLimiterToggle}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                limiterEnabled && !dsdStatus.effectsLockedByDoP
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 shadow-md shadow-amber-500/20'
                  : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-amber-500/40'
              }`}
            >
              {dsdStatus.effectsLockedByDoP ? 'DoP Kilitli' : limiterEnabled ? 'Aktif' : 'Kapalı'}
            </button>
          )}
        </div>

        <div className="bg-neutral-950/90 border border-neutral-800/90 rounded-xl p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="text-neutral-400 flex items-center gap-1.5">
              <Activity className={`w-3.5 h-3.5 ${isProtecting ? 'text-orange-400' : 'text-amber-400/70'}`} />
              <span>Canlı Kazanç Düşüşü (GR)</span>
            </span>
            <div className="flex items-center gap-3 tabular-nums">
              <span className="text-[11px] text-neutral-500">
                Tepe:{' '}
                <strong className={peakAbs >= 0.1 ? 'text-orange-400' : 'text-neutral-300'}>
                  {peakAbs >= 0.1 ? `-${peakAbs.toFixed(1)}` : '0.0'} dB
                </strong>
              </span>
              <span
                className={`text-sm font-bold ${
                  grAbs >= 6 ? 'text-red-400' : grAbs >= 0.1 ? 'text-amber-400' : 'text-neutral-200'
                }`}
              >
                {grAbs >= 0.1 ? `-${grAbs.toFixed(1)}` : '0.0'} dB
              </span>
            </div>
          </div>

          <div className="relative h-3 w-full rounded-full bg-neutral-900 border border-neutral-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 transition-[width] duration-75"
              style={{ width: `${limiterEnabled && !dsdStatus.effectsLockedByDoP ? barPct : 0}%` }}
            />
            {limiterEnabled && !dsdStatus.effectsLockedByDoP && peakPct > 1 && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-200/90"
                style={{ left: `${peakPct}%` }}
              />
            )}
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 tabular-nums">
            <span>0 dB</span>
            <span>-3 dB</span>
            <span>-6 dB</span>
            <span>-12 dB</span>
            <span>-18 dB</span>
          </div>
        </div>
      </div>
    );
  };

  const formatRemainingTime = (totalSeconds: number) => {
    if (totalSeconds <= 0) return '00:00';
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hours > 0) {
      return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedDiagnostics, setCopiedDiagnostics] = useState(false);
  const [audioRouting, setAudioRouting] = useState<'speaker' | 'headphones' | 'bluetooth' | 'usbdac'>('bluetooth');

  const publicSharedUrl = 'https://ais-pre-p2mj6ujiauv62ctqrhicfj-978613712952.europe-west2.run.app';

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(publicSharedUrl, {
      width: 260,
      margin: 1.5,
      color: {
        dark: '#f59e0b',
        light: '#171717',
      },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [isOpen]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicSharedUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {}
  };

  const handleCopyDiagnostics = async () => {
    const activeDriver = dacConfig.outputDriver || 'audiotrack';
    const activeRate = hardwareInfo?.nativeSampleRateHz || audioDiagnostics?.sampleRate || hardwareSampleRate;
    const summary = [
      `${t.brandShort} ${t.brandSuffix} v1.2.0`,
      `Package ID: app.aurasub.hiresplayer`,
      `Developer: Ozan Karahasan (karahasanozan294@gmail.com)`,
      `Audio: ${activeDriver} · ${activeRate} Hz · ${dacConfig.bitDepth}-Bit · ${bluetoothConfig.codec}`,
      `Dolby Audio: ${dolbyConfig.enabled ? `${dolbyConfig.profile} (Surround ${dolbyConfig.surroundVirtualizer}%, Dialogue ${dolbyConfig.dialogueEnhancer}%)` : 'Off'}`,
      `ViPER4Android FX: ${viperConfig.enabled ? `${viperConfig.profile} (Bass +${viperConfig.viperBassGainDb}dB, DynBass ${viperConfig.viperDynamicBassEnabled ? `+${viperConfig.viperDynamicBassGainDb}dB/${viperConfig.viperDynamicBassPunch}%@${viperConfig.viperDynamicBassCutoffHz}Hz` : 'Off'}, Clarity +${viperConfig.viperClarityGainDb}dB, Tube ${viperConfig.tubeSimulatorEnabled ? 'On' : 'Off'})` : 'Off'}`,
      `UI: ${designSkin} · ${colorMode} · ${language.toUpperCase()}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedDiagnostics(true);
      setTimeout(() => setCopiedDiagnostics(false), 2400);
    } catch {}
  };

  const handleRequestNotifPermission = async () => {
    const granted = await NativeBridge.requestNotificationPermission();
    const updated = NativeBridge.getPermissionStatus();
    setPermissionStatus(updated);
    if (granted) {
      NativeBridge.showPlaybackNotification(
        `${t.brandShort} ${t.notifPermTitle}`,
        'Hi-Res Audio Engine',
        `${hardwareInfo?.nativeSampleRateHz || hardwareSampleRate} Hz · ${dacConfig.bitDepth}-Bit PCM`,
        true
      );
      setHwStatusMessage(t.notifTestOk);
    } else {
      setHwStatusMessage(t.notifTestFail);
    }
  };

  const handleRequestBluetoothPermission = async () => {
    const granted = await NativeBridge.requestBluetoothPermission();
    await refreshHardwareAndPermissions();
    if (granted) {
      setHwStatusMessage(t.btPermOk);
    } else {
      setHwStatusMessage(t.btPermFail);
    }
  };

  const handleRequestStorageAndScan = async () => {
    if (NativeBridge.isWindowsExe()) {
      setIsScanningInternalFromSettings(true);
      setHwStatusMessage(null);
      try {
        let result = await NativeBridge.scanWindowsDefaultMusic(true);
        if (!result.tracks.length) {
          result = await NativeBridge.pickWindowsMusicFolder(true);
        }
        setIsScanningInternalFromSettings(false);
        if (result.canceled) return;
        if (result.tracks.length > 0) {
          await MusicDatabase.saveTracks(result.tracks);
          if (onInternalTracksAdded) {
            onInternalTracksAdded(result.tracks);
          }
          setHwStatusMessage(
            `${result.tracks.length} (${result.matchedLyricsCount} .LRC) — ${t.winScanOk}`
          );
        } else {
          setHwStatusMessage(t.winScanEmpty);
        }
      } catch {
        setIsScanningInternalFromSettings(false);
        setHwStatusMessage(t.winScanErr);
      }
      return;
    }

    if (!NativeBridge.isNativeApk()) {
      onClose();
      if (onOpenMusicScanner) onOpenMusicScanner();
      return;
    }

    setIsScanningInternalFromSettings(true);
    setHwStatusMessage(null);
    const result = await NativeBridge.scanInternalStorageMusic();
    setIsScanningInternalFromSettings(false);
    setPermissionStatus(NativeBridge.getPermissionStatus());

    if (result.permissionDenied) {
      setHwStatusMessage(t.storageDeniedErr);
      return;
    }

    if (result.tracks.length > 0) {
      await MusicDatabase.saveTracks(result.tracks);
      if (onInternalTracksAdded) {
        onInternalTracksAdded(result.tracks);
      }
      setHwStatusMessage(
        `${result.tracks.length} (${result.matchedLyricsCount} .LRC) — ${t.phoneScanOk}`
      );
    } else {
      setHwStatusMessage(t.phoneScanEmpty);
    }
  };

  if (!isOpen) return null;

  const cutoffPresets = [30, 40, 60, 80, 100, 120, 140];

  const sampleRates: Array<{
    rate: TargetSampleRate;
    label: string;
    sublabel: string;
    badge: string;
  }> = [
    { rate: 44100, label: '44.1 kHz', sublabel: t.srRedBook, badge: 'CD' },
    { rate: 48000, label: '48.0 kHz', sublabel: t.srStudio, badge: t.driverStandardBadge },
    { rate: 88200, label: '88.2 kHz', sublabel: t.sr2xCd, badge: '2x CD' },
    { rate: 96000, label: '96.0 kHz', sublabel: t.srHiRes, badge: 'Hi-Res' },
    { rate: 176400, label: '176.4 kHz', sublabel: t.sr4xCd, badge: '4x CD' },
    { rate: 192000, label: '192.0 kHz', sublabel: t.srUltra, badge: 'Ultra' },
    { rate: 384000, label: '384.0 kHz', sublabel: t.srDxd, badge: 'DXD' },
    { rate: 748000, label: '748.0 kHz', sublabel: t.srDsd, badge: 'DSD' },
  ];

  const bluetoothCodecs: Array<{
    id: BluetoothCodec;
    name: string;
    rate: string;
    bitrate: string;
  }> = [
    { id: 'LDAC', name: 'Sony LDAC', rate: '96 kHz / 24-bit', bitrate: '990 kbps' },
    { id: 'LHDC', name: 'LHDC v5', rate: '192 kHz / 24-bit', bitrate: '1000 kbps' },
    { id: 'APTX_LOSSLESS', name: 'aptX Lossless', rate: '96 kHz / 24-bit', bitrate: '1200 kbps' },
    { id: 'DIRECT_BYPASS', name: 'Direct DAC Bypass', rate: '192 kHz / 32-bit', bitrate: 'Bit-Perfect' },
    { id: 'APTX_HD', name: 'aptX HD', rate: '48 kHz / 24-bit', bitrate: '576 kbps' },
    { id: 'AAC', name: 'AAC Audio', rate: '48 kHz / 24-bit', bitrate: '320 kbps' },
  ];

  const getEqPresetLabel = (id: string, fallback: string) => {
    switch (id) {
      case 'flat': return t.eqPresetFlat;
      case 'mega-sub': return t.eqPresetMegaSub;
      case 'deep-bass': return t.eqPresetDeepBass;
      case 'edm': return t.eqPresetEdm;
      case 'rock': return t.eqPresetRock;
      case 'jazz': return t.eqPresetJazz;
      case 'vocal': return t.eqPresetVocal;
      case 'night': return t.eqPresetNight;
      default: return fallback;
    }
  };

  const currentThemeObj = APP_THEMES.find((t) => t.id === currentTheme) || APP_THEMES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#111113] border border-[#f2efeb]/20 rounded-2xl max-w-4xl w-full h-[90vh] max-h-[880px] shadow-2xl relative flex flex-col overflow-hidden text-[#f2efeb]">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between gap-2 px-3.5 sm:px-6 py-3.5 border-b border-[#f2efeb]/15 bg-[#17171a]">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
              <Settings className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#f2efeb] truncate">
                {t.settingsTitle}
              </h2>
              <p className="text-[11px] text-[#f2efeb]/60 truncate">
                {t.settingsSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <input
              ref={settingsFileInputRef}
              type="file"
              accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.dsf,.dff,audio/*,video/mp4"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0 && onAddFiles) {
                  onAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />

            {onAddFiles && (
              <button
                type="button"
                onClick={() => settingsFileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#f2efeb] text-[#111113] hover:bg-amber-400 transition-colors cursor-pointer"
                title={t.addFileBtn}
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.addFiles}</span>
              </button>
            )}

            {onOpenMobileTest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMobileTest();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors cursor-pointer"
                title="Android APK & Play Store"
              >
                <Smartphone className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">APK</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                activeTab === 'about'
                  ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                  : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border-neutral-700'
              }`}
              title={t.tabAbout}
              aria-label={t.tabAbout}
            >
              <Info className={`w-3.5 h-3.5 ${activeTab === 'about' ? 'text-neutral-950' : 'text-amber-400'}`} />
              <span className="hidden md:inline">{t.tabAbout}</span>
            </button>

            <button
              onClick={onToggleFullscreen}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 transition-colors cursor-pointer"
              title={isFullscreen ? t.exitFullscreen : t.fullscreen}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{t.exitFullscreen}</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{t.fullscreen}</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
              title={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation Ribbon - Explicitly Categorized */}
        <div className="flex overflow-x-auto p-1.5 bg-[#0e0e10] border-b border-[#f2efeb]/10 text-xs font-semibold scrollbar-none gap-1">
          {/* TAB: SUBWOOFER BASS */}
          <button
            onClick={() => setActiveTab('subwoofer')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'subwoofer'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Waves className="w-3.5 h-3.5" />
            <span>{t.tabSubwoofer}</span>
          </button>

          {/* TAB: DYNAMIC BASS */}
          <button
            onClick={() => setActiveTab('dynamicbass')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'dynamicbass'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.tabDynamicBass}</span>
          </button>

          {/* TAB: DOLBY AUDIO */}
          <button
            onClick={() => setActiveTab('dolby')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'dolby'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Volume2 className={`w-3.5 h-3.5 ${activeTab === 'dolby' ? 'text-neutral-950' : dolbyConfig.enabled ? 'text-sky-400' : ''}`} />
            <span>{t.tabDolby}</span>
          </button>

          {/* TAB: VIPER4ANDROID FX */}
          <button
            onClick={() => setActiveTab('viper')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'viper'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${activeTab === 'viper' ? 'text-neutral-950' : viperConfig.enabled ? 'text-emerald-400' : ''}`} />
            <span>{t.tabViper}</span>
          </button>

          {/* TAB: ALL AUDIO OUTPUTS */}
          <button
            onClick={() => setActiveTab('output')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'output'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t.tabOutputs}</span>
          </button>

          {/* TAB: PHONE AUDIO HARDWARE & PERMISSIONS */}
          <button
            onClick={() => setActiveTab('hardware')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'hardware'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-cyan-400/90 hover:text-cyan-300 hover:bg-neutral-900'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{t.tabHardware}</span>
          </button>

          {/* TAB: EQUALIZER */}
          <button
            onClick={() => setActiveTab('equalizer')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'equalizer'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{t.tabEqualizer}</span>
          </button>

          {/* TAB: TRANSITIONS / GAPLESS */}
          <button
            onClick={() => setActiveTab('transitions')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'transitions'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.tabTransitions}</span>
          </button>

          {/* TAB: SLEEP TIMER & POWER SAVING */}
          <button
            onClick={() => setActiveTab('sleeptimer')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'sleeptimer'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Moon className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.tabSleepTimer}</span>
            {sleepTimerConfig?.isActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
            )}
          </button>

          {/* TAB: THEME & 24-BIT RGB */}
          <button
            onClick={() => setActiveTab('theme_rgb')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'theme_rgb'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{t.tabAppearance}</span>
          </button>

          {/* TAB: SHARE & QR */}
          <button
            onClick={() => setActiveTab('share')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'share'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-amber-400/80 hover:text-amber-300 hover:bg-neutral-900'
            }`}
          >
            <Share2 className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.tabShare}</span>
          </button>

          {/* TAB: ABOUT */}
          <button
            onClick={() => setActiveTab('about')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all ${
              activeTab === 'about'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>{t.tabAbout}</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto flex flex-col gap-6">
          {/* ========================================================= */}
          {/* 1. SUBWOOFER BASS AYARLARI */}
          {/* ========================================================= */}
          {activeTab === 'subwoofer' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {dsdStatus.effectsLockedByDoP && (
                <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-amber-300">
                      DoP (Bit-Perfect) Aktif · Subwoofer ve Bas İşleme Kilitlendi
                    </span>
                    <span className="text-[11px] text-amber-200/80">
                      {dsdStatus.container || 'DSD'} ({dsdStatus.dsdMultiplierLabel || 'DSD64'}) 0x05/0xFA DoP akışı baypas modunda çalıştığı için efektler otomatik kilitlenip devre dışı bırakıldı.
                    </span>
                  </div>
                </div>
              )}

              {/* Master Power Card */}
              <div className={`flex flex-col gap-5 ${dsdStatus.effectsLockedByDoP ? 'opacity-50 pointer-events-none select-none' : ''}`}>
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Waves className="w-4 h-4 text-amber-400" />
                    {t.subFilterTitle}
                  </h3>
                  <p className="text-xs text-[#f2efeb]/60 mt-0.5">
                    {t.subFilterDesc}
                  </p>
                </div>
                <button
                  disabled={dsdStatus.effectsLockedByDoP}
                  onClick={() => onSubConfigChange({ enabled: !subConfig.enabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    subConfig.enabled && !dsdStatus.effectsLockedByDoP
                      ? 'bg-amber-400 text-neutral-950 shadow-md shadow-amber-500/20'
                      : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                  }`}
                >
                  {dsdStatus.effectsLockedByDoP ? 'DoP Kilitli' : subConfig.enabled ? t.subStatusOn : t.subStatusOff}
                </button>
              </div>

              {/* Sliders Grid: Cutoff Hz & Gain dB */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cutoff Frequency Slider */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.subCutoffLabel}</span>
                    <span className="font-bold text-amber-400 text-sm">{subConfig.cutoffHz} Hz</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={200}
                    step={1}
                    value={subConfig.cutoffHz}
                    onChange={(e) => onSubConfigChange({ cutoffHz: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                  <div className="flex justify-between gap-1 pt-1 overflow-x-auto">
                    {cutoffPresets.map((hz) => (
                      <button
                        key={hz}
                        onClick={() => onSubConfigChange({ cutoffHz: hz })}
                        className={`px-2 py-1 text-[10px] font-mono rounded transition-colors ${
                          subConfig.cutoffHz === hz
                            ? 'bg-amber-400 text-neutral-950 font-bold'
                            : 'bg-neutral-900 text-neutral-400 border border-neutral-800 hover:text-white'
                        }`}
                      >
                        {hz}Hz
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subwoofer Gain dB Slider */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.subGainLabel}</span>
                    <span className="font-bold text-amber-400 text-sm">+{subConfig.gainDb} dB</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={0.5}
                    value={subConfig.gainDb}
                    onChange={(e) => onSubConfigChange({ gainDb: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-[#f2efeb]/40">
                    <span>{t.subGainNatural}</span>
                    <span>+8 dB</span>
                    <span>{t.subGainStrong}</span>
                    <span>+24 dB</span>
                  </div>
                </div>
              </div>

              {/* Resonance Q & Phase Invert */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Resonance Q Slider */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.subQLabel}</span>
                    <span className="font-bold text-amber-400">{subConfig.resonanceQ.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={subConfig.resonanceQ}
                    onChange={(e) => onSubConfigChange({ resonanceQ: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
                    <span>{t.subQFlat}</span>
                    <span>{t.subQPunchy}</span>
                    <span>2.5 Q</span>
                  </div>
                </div>

                {/* Phase Invert Control */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-neutral-300">Phase Invert</span>
                    <p className="text-[10px] text-neutral-400 mt-0.5">
                      {t.subAcousticNote}
                    </p>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => onSubConfigChange({ phaseInvert: false })}
                      className={`flex-1 py-1.5 text-xs font-mono rounded-lg transition-colors ${
                        !subConfig.phaseInvert
                          ? 'bg-amber-400 text-neutral-950 font-bold'
                          : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                      }`}
                    >
                      0° Normal
                    </button>
                    <button
                      onClick={() => onSubConfigChange({ phaseInvert: true })}
                      className={`flex-1 py-1.5 text-xs font-mono rounded-lg transition-colors ${
                        subConfig.phaseInvert
                          ? 'bg-amber-400 text-neutral-950 font-bold'
                          : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                      }`}
                    >
                      180° Invert
                    </button>
                  </div>
                </div>
              </div>
              {renderAntiClippingStrip(true)}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2. DYNAMIC BASS */}
          {/* ========================================================= */}
          {activeTab === 'dynamicbass' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {dsdStatus.effectsLockedByDoP && (
                <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-amber-300">
                      DoP (Bit-Perfect) Aktif · Dinamik Bas Kilitlendi ve Baypas Edildi
                    </span>
                    <span className="text-[11px] text-amber-200/80">
                      {dsdStatus.container || 'DSD'} ({dsdStatus.dsdMultiplierLabel || 'DSD64'}) 0x05/0xFA DoP akışı bit-perfect gönderilirken Dinamik Bas otomatik kilitlenir.
                    </span>
                  </div>
                </div>
              )}

              {/* Dynamic Bass Power Card */}
              <div className={`flex flex-col gap-5 ${dsdStatus.effectsLockedByDoP ? 'opacity-50 pointer-events-none select-none' : ''}`}>
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-purple-500/30 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    {t.dynBassTitle}
                  </h3>
                  <p className="text-xs text-[#f2efeb]/60 mt-0.5">
                    {t.dynBassDesc}
                  </p>
                </div>
                <button
                  disabled={dsdStatus.effectsLockedByDoP}
                  onClick={() => onSubConfigChange({ dynamicBassEnabled: !subConfig.dynamicBassEnabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    subConfig.dynamicBassEnabled && !dsdStatus.effectsLockedByDoP
                      ? 'bg-purple-500 text-neutral-950 shadow-md shadow-purple-500/20'
                      : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                  }`}
                >
                  {dsdStatus.effectsLockedByDoP ? 'DoP Kilitli' : subConfig.dynamicBassEnabled ? t.dynBassOn : t.dynBassOff}
                </button>
              </div>

              {/* Dynamic Bass Sliders */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Dynamic Boost Level */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.dynBassBoostLabel}</span>
                    <span className="font-bold text-purple-400 text-sm">+{subConfig.dynamicBassLevel} dB</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={18}
                    step={0.5}
                    value={subConfig.dynamicBassLevel}
                    onChange={(e) => onSubConfigChange({ dynamicBassLevel: Number(e.target.value) })}
                    className="w-full accent-purple-500"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-[#f2efeb]/40">
                    <span>0 dB</span>
                    <span>+6 dB</span>
                    <span>{t.dynBassClub}</span>
                    <span>+18 dB</span>
                  </div>
                </div>

                {/* Dynamic Punch Saturation */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.dynBassPunchLabel}</span>
                    <span className="font-bold text-amber-400 text-sm">{subConfig.dynamicBassPunch}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={subConfig.dynamicBassPunch}
                    onChange={(e) => onSubConfigChange({ dynamicBassPunch: Number(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                  <span className="text-[10px] text-neutral-400">
                    {t.dynBassTransientNote}
                  </span>
                </div>
              </div>

              {/* Dynamic Compression Threshold Slider */}
              <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                <div className="flex justify-between text-xs font-mono">
                  <span className="font-semibold text-neutral-300">{t.dynBassThresholdLabel}</span>
                  <span className="font-bold text-cyan-400">{subConfig.dynamicThresholdDb} dB</span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={-6}
                  step={1}
                  value={subConfig.dynamicThresholdDb}
                  onChange={(e) => onSubConfigChange({ dynamicThresholdDb: Number(e.target.value) })}
                  className="w-full accent-cyan-400"
                />
                <div className="flex justify-between text-[10px] font-mono text-[#f2efeb]/40">
                  <span>{t.dynBassTight}</span>
                  <span>{t.dynBassStandard}</span>
                  <span>{t.dynBassWide}</span>
                </div>
              </div>

              {/* Quick DSP Character Presets */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  {t.dynBassPresetsTitle}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'punch', label: 'PUNCH', gain: 6, punch: 65, cutoff: 80, desc: t.dynPresetPunchDesc },
                    { id: 'subtle', label: 'SUBTLE', gain: 3, punch: 35, cutoff: 70, desc: t.dynPresetSubtleDesc },
                    { id: 'club', label: 'CLUB', gain: 11, punch: 80, cutoff: 85, desc: t.dynPresetClubDesc },
                    { id: 'seismic', label: 'SEISMIC', gain: 16, punch: 95, cutoff: 95, desc: t.dynPresetSeismicDesc },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() =>
                        onSubConfigChange({
                          dynamicBassMode: preset.id as any,
                          dynamicBassLevel: preset.gain,
                          dynamicBassPunch: preset.punch,
                          cutoffHz: preset.cutoff,
                        })
                      }
                      className="p-3 rounded-xl bg-neutral-900 border border-neutral-800 text-left hover:border-purple-500/50 transition-colors flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-neutral-100">{preset.label}</span>
                        <span className="text-purple-400 font-mono text-xs font-bold">+{preset.gain}dB</span>
                      </div>
                      <span className="text-[10px] text-neutral-400 mt-1">{preset.desc}</span>
                      <span className="text-[9px] font-mono text-amber-400 mt-1">{preset.cutoff} Hz</span>
                    </button>
                  ))}
                </div>
              </div>
              {renderAntiClippingStrip(true)}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2b. DOLBY AUDIO AKUSTİK SES MOTORU                        */}
          {/* ========================================================= */}
          {activeTab === 'dolby' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {dsdStatus.effectsLockedByDoP && (
                <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-amber-300">
                      DoP (Bit-Perfect) Aktif · Dolby Audio Kilitlendi ve Baypas Edildi
                    </span>
                    <span className="text-[11px] text-amber-200/80">
                      {dsdStatus.container || 'DSD'} ({dsdStatus.dsdMultiplierLabel || 'DSD64'}) 0x05/0xFA DoP akışını bozmamak için Dolby Audio otomatik kilitlenip devre dışı bırakıldı.
                    </span>
                  </div>
                </div>
              )}

              {/* Dolby Audio Master Power Card */}
              <div className={`flex flex-col gap-5 ${dsdStatus.effectsLockedByDoP ? 'opacity-50 pointer-events-none select-none' : ''}`}>
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-sky-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{t.dolbyTitle}</span>
                  </h3>
                  <p className="text-xs text-[#f2efeb]/65 mt-1 leading-relaxed">
                    {t.dolbyDesc}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={dsdStatus.effectsLockedByDoP}
                    onClick={() => onDolbyConfigChange({ enabled: !dolbyConfig.enabled })}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      dolbyConfig.enabled && !dsdStatus.effectsLockedByDoP
                        ? 'bg-sky-400 text-neutral-950 shadow-md shadow-sky-500/20'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white'
                    }`}
                  >
                    {dsdStatus.effectsLockedByDoP ? 'DoP Kilitli' : dolbyConfig.enabled ? t.dolbyOn : t.dolbyOff}
                  </button>
                  <button
                    type="button"
                    disabled={dsdStatus.effectsLockedByDoP}
                    onClick={onResetDolby}
                    className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title={t.resetLabel}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.resetLabel}</span>
                  </button>
                </div>
              </div>

              {/* Dolby Audio Acoustic Profiles */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    {t.dolbyProfilesTitle}
                  </span>
                  {dolbyConfig.profile === 'custom' && (
                    <span className="text-xs font-mono text-sky-400 font-semibold">
                      {t.dolbyProfileCustom}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(
                    [
                      { id: 'dynamic', title: t.dolbyProfileDynamic, desc: t.dolbyProfileDynamicDesc },
                      { id: 'movie', title: t.dolbyProfileMovie, desc: t.dolbyProfileMovieDesc },
                      { id: 'music', title: t.dolbyProfileMusic, desc: t.dolbyProfileMusicDesc },
                      { id: 'game', title: t.dolbyProfileGame, desc: t.dolbyProfileGameDesc },
                      { id: 'voice', title: t.dolbyProfileVoice, desc: t.dolbyProfileVoiceDesc },
                    ] as const
                  ).map((item) => {
                    const isSelected = dolbyConfig.enabled && dolbyConfig.profile === item.id;
                    const presetVals = DOLBY_PROFILES[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onApplyDolbyProfile(item.id)}
                        className={`min-h-[68px] p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-sky-400 text-neutral-950 border-sky-300 font-bold shadow-md shadow-sky-500/20'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-sky-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{item.title}</span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-neutral-950" />}
                        </div>
                        <span
                          className={`text-[10px] leading-tight ${
                            isSelected ? 'text-neutral-900/80 font-medium' : 'text-neutral-400'
                          }`}
                        >
                          {item.desc}
                        </span>
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            isSelected ? 'text-neutral-950/80' : 'text-sky-400/90'
                          }`}
                        >
                          {presetVals.surroundVirtualizer}% · {presetVals.dialogueEnhancer}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Acoustic Shaping Sliders */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Surround Virtualizer */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="font-semibold text-neutral-200">{t.dolbySurroundLabel}</span>
                    <span className="font-bold text-sky-400 text-sm">{dolbyConfig.surroundVirtualizer}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={dolbyConfig.surroundVirtualizer}
                    onChange={(e) =>
                      onDolbyConfigChange({
                        enabled: true,
                        surroundVirtualizer: Number(e.target.value),
                      })
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <span className="text-[11px] text-neutral-400 leading-relaxed">
                    {t.dolbySurroundDesc}
                  </span>
                </div>

                {/* Dialogue Enhancer */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="font-semibold text-neutral-200">{t.dolbyDialogueLabel}</span>
                    <span className="font-bold text-amber-400 text-sm">{dolbyConfig.dialogueEnhancer}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={dolbyConfig.dialogueEnhancer}
                    onChange={(e) =>
                      onDolbyConfigChange({
                        enabled: true,
                        dialogueEnhancer: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <span className="text-[11px] text-neutral-400 leading-relaxed">
                    {t.dolbyDialogueDesc}
                  </span>
                </div>

                {/* Dolby Bass Enhancer */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="font-semibold text-neutral-200">{t.dolbyBassLabel}</span>
                    <span className="font-bold text-purple-400 text-sm">{dolbyConfig.bassEnhancer}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={dolbyConfig.bassEnhancer}
                    onChange={(e) =>
                      onDolbyConfigChange({
                        enabled: true,
                        bassEnhancer: Number(e.target.value),
                      })
                    }
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                  <span className="text-[11px] text-neutral-400 leading-relaxed">
                    {t.dolbyBassDesc}
                  </span>
                </div>
              </div>

              {/* Volume Leveler & Intelligent Acoustic EQ Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">
                      {t.dolbyVolumeLevelerTitle}
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                      {t.dolbyVolumeLevelerDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDolbyConfigChange({
                        enabled: true,
                        volumeLeveler: !dolbyConfig.volumeLeveler,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      dolbyConfig.enabled && dolbyConfig.volumeLeveler
                        ? 'bg-emerald-500 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {dolbyConfig.enabled && dolbyConfig.volumeLeveler ? t.activeShort : t.offShort}
                  </button>
                </div>

                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">
                      {t.dolbyIntelligentEqTitle}
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                      {t.dolbyIntelligentEqDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onDolbyConfigChange({
                        enabled: true,
                        intelligentEq: !dolbyConfig.intelligentEq,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      dolbyConfig.enabled && dolbyConfig.intelligentEq
                        ? 'bg-sky-400 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {dolbyConfig.enabled && dolbyConfig.intelligentEq ? t.activeShort : t.offShort}
                  </button>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2c. VIPER4ANDROID FX STÜDYO SES MOTORU                    */}
          {/* ========================================================= */}
          {activeTab === 'viper' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {dsdStatus.effectsLockedByDoP && (
                <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-3.5 flex items-center gap-3 text-xs text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-amber-300">
                      DoP (Bit-Perfect) Aktif · ViPER4Android FX Kilitlendi ve Baypas Edildi
                    </span>
                    <span className="text-[11px] text-amber-200/80">
                      {dsdStatus.container || 'DSD'} ({dsdStatus.dsdMultiplierLabel || 'DSD64'}) 0x05/0xFA DoP paketleri doğrudan 24-bit / 176.4 kHz akışına gönderilirken ViPER4Android FX otomatik kilitlenir.
                    </span>
                  </div>
                </div>
              )}

              {/* ViPER Master Power Header */}
              <div className={`flex flex-col gap-5 ${dsdStatus.effectsLockedByDoP ? 'opacity-50 pointer-events-none select-none' : ''}`}>
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{t.viperTitle}</span>
                  </h3>
                  <p className="text-xs text-[#f2efeb]/65 mt-1 leading-relaxed">
                    {t.viperDesc}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={dsdStatus.effectsLockedByDoP}
                    onClick={() => onViperConfigChange({ enabled: !viperConfig.enabled })}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      viperConfig.enabled && !dsdStatus.effectsLockedByDoP
                        ? 'bg-emerald-400 text-neutral-950 shadow-md shadow-emerald-500/20'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white'
                    }`}
                  >
                    {dsdStatus.effectsLockedByDoP ? 'DoP Kilitli' : viperConfig.enabled ? t.viperOn : t.viperOff}
                  </button>
                  <button
                    type="button"
                    disabled={dsdStatus.effectsLockedByDoP}
                    onClick={onResetViper}
                    className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    title={t.resetLabel}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.resetLabel}</span>
                  </button>
                </div>
              </div>

              {/* V4A Acoustic Profiles */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    {t.viperProfilesTitle}
                  </span>
                  {viperConfig.profile === 'custom' && (
                    <span className="text-xs font-mono text-emerald-400 font-semibold">
                      {t.viperProfileCustom}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {(
                    [
                      { id: 'balanced', title: t.viperProfileBalanced },
                      { id: 'audiophile', title: t.viperProfileAudiophile },
                      { id: 'basshead', title: t.viperProfileBasshead },
                      { id: 'vocal_tube', title: t.viperProfileVocalTube },
                      { id: 'stage_3d', title: t.viperProfileStage3d },
                    ] as const
                  ).map((item) => {
                    const isSelected = viperConfig.enabled && viperConfig.profile === item.id;
                    const preset = VIPER_PROFILES[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onApplyViperProfile(item.id)}
                        className={`min-h-[60px] p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-400 text-neutral-950 border-emerald-300 font-bold shadow-md shadow-emerald-500/20'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-emerald-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{item.title}</span>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-neutral-950" />}
                        </div>
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            isSelected ? 'text-neutral-950/80' : 'text-emerald-400/90'
                          }`}
                        >
                          +{preset.viperBassGainDb}dB · +{preset.viperClarityGainDb}dB · {preset.fieldSurroundDepth}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Convolver (Impulse Response / IRS) */}
              <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">{t.viperConvolverTitle}</div>
                    <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                      {t.viperConvolverDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onViperConfigChange({
                        enabled: true,
                        convolverEnabled: !viperConfig.convolverEnabled,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      viperConfig.enabled && viperConfig.convolverEnabled
                        ? 'bg-emerald-400 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {viperConfig.enabled && viperConfig.convolverEnabled ? t.activeShort : t.offShort}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      { id: 'studio_monitor', label: t.viperIrStudio },
                      { id: 'tube_preamp', label: t.viperIrTube },
                      { id: 'concert_hall', label: t.viperIrConcert },
                      { id: 'club_rig', label: t.viperIrClub },
                      { id: 'vinyl_master', label: t.viperIrVinyl },
                    ] as Array<{ id: ViperConvolverPreset; label: string }>
                  ).map((ir) => {
                    const active =
                      viperConfig.enabled &&
                      viperConfig.convolverEnabled &&
                      viperConfig.convolverPreset === ir.id;
                    return (
                      <button
                        key={ir.id}
                        type="button"
                        onClick={() =>
                          onViperConfigChange({
                            enabled: true,
                            convolverEnabled: true,
                            convolverPreset: ir.id,
                          })
                        }
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-emerald-400/20 border-emerald-400 text-emerald-300 font-bold'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                        }`}
                      >
                        {ir.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex justify-between text-xs font-mono tabular-nums">
                    <span className="text-neutral-300">{t.viperConvolverMixLabel}</span>
                    <span className="text-emerald-400 font-bold">{viperConfig.convolverMix}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={viperConfig.convolverMix}
                    onChange={(e) =>
                      onViperConfigChange({
                        enabled: true,
                        convolverEnabled: true,
                        convolverMix: Number(e.target.value),
                      })
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>

              {/* VIPER Bass & VIPER Clarity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* VIPER Bass */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-100">{t.viperBassTitle}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onViperConfigChange({
                          enabled: true,
                          viperBassEnabled: !viperConfig.viperBassEnabled,
                        })
                      }
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        viperConfig.enabled && viperConfig.viperBassEnabled
                          ? 'bg-purple-500 text-white'
                          : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {viperConfig.enabled && viperConfig.viperBassEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] text-neutral-400">{t.viperBassModeLabel}</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'natural', label: t.viperBassNatural },
                          { id: 'pure', label: t.viperBassPure },
                          { id: 'subwoofer', label: t.viperBassSub },
                        ] as Array<{ id: ViperBassMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            onViperConfigChange({
                              enabled: true,
                              viperBassEnabled: true,
                              viperBassMode: m.id,
                            })
                          }
                          className={`min-h-[44px] px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer truncate ${
                            viperConfig.viperBassMode === m.id
                              ? 'bg-purple-500/20 border-purple-400 text-purple-300'
                              : 'bg-neutral-900 border-neutral-800 text-neutral-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperBassFreqLabel}</span>
                      <span className="text-purple-400 font-bold">{viperConfig.viperBassFreqHz} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      step={2}
                      value={viperConfig.viperBassFreqHz}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperBassEnabled: true,
                          viperBassFreqHz: Number(e.target.value),
                        })
                      }
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperBassGainLabel}</span>
                      <span className="text-purple-400 font-bold">+{viperConfig.viperBassGainDb} dB</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={0.5}
                      value={viperConfig.viperBassGainDb}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperBassEnabled: true,
                          viperBassGainDb: Number(e.target.value),
                        })
                      }
                      className="w-full accent-purple-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* VIPER Clarity */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-100">{t.viperClarityTitle}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onViperConfigChange({
                          enabled: true,
                          viperClarityEnabled: !viperConfig.viperClarityEnabled,
                        })
                      }
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        viperConfig.enabled && viperConfig.viperClarityEnabled
                          ? 'bg-cyan-400 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {viperConfig.enabled && viperConfig.viperClarityEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] text-neutral-400">{t.viperClarityModeLabel}</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'natural', label: t.viperClarityNatural },
                          { id: 'ozone', label: t.viperClarityOzone },
                          { id: 'xhifi', label: t.viperClarityXhifi },
                        ] as Array<{ id: ViperClarityMode; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            onViperConfigChange({
                              enabled: true,
                              viperClarityEnabled: true,
                              viperClarityMode: m.id,
                            })
                          }
                          className={`min-h-[44px] px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer truncate ${
                            viperConfig.viperClarityMode === m.id
                              ? 'bg-cyan-400/20 border-cyan-400 text-cyan-300'
                              : 'bg-neutral-900 border-neutral-800 text-neutral-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperClarityGainLabel}</span>
                      <span className="text-cyan-400 font-bold">+{viperConfig.viperClarityGainDb} dB</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={0.5}
                      value={viperConfig.viperClarityGainDb}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperClarityEnabled: true,
                          viperClarityGainDb: Number(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* ViPER Dynamic Bass (Dedicated Parallel Compressor + Harmonic Punch Engine) */}
              <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">{t.viperDynamicBassTitle}</div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed mt-0.5">
                      {t.viperDynamicBassDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onViperConfigChange({
                        enabled: true,
                        viperDynamicBassEnabled: !viperConfig.viperDynamicBassEnabled,
                      })
                    }
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      viperConfig.enabled && viperConfig.viperDynamicBassEnabled
                        ? 'bg-fuchsia-500 text-white'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {viperConfig.enabled && viperConfig.viperDynamicBassEnabled ? t.activeShort : t.offShort}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperDynamicBassLevelLabel}</span>
                      <span className="text-fuchsia-400 font-bold">+{viperConfig.viperDynamicBassGainDb} dB</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={0.5}
                      value={viperConfig.viperDynamicBassGainDb}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperDynamicBassEnabled: true,
                          viperDynamicBassGainDb: Number(e.target.value),
                        })
                      }
                      className="w-full accent-fuchsia-500 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperDynamicBassPunchLabel}</span>
                      <span className="text-fuchsia-400 font-bold">{viperConfig.viperDynamicBassPunch}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={viperConfig.viperDynamicBassPunch}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperDynamicBassEnabled: true,
                          viperDynamicBassPunch: Number(e.target.value),
                        })
                      }
                      className="w-full accent-fuchsia-500 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperDynamicBassFreqLabel}</span>
                      <span className="text-fuchsia-400 font-bold">{viperConfig.viperDynamicBassCutoffHz} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={45}
                      max={150}
                      step={5}
                      value={viperConfig.viperDynamicBassCutoffHz}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          viperDynamicBassEnabled: true,
                          viperDynamicBassCutoffHz: Number(e.target.value),
                        })
                      }
                      className="w-full accent-fuchsia-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Field Surround & Differential Surround + Dynamic System */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Field Surround */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-neutral-100">{t.viperFieldSurroundTitle}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onViperConfigChange({
                          enabled: true,
                          fieldSurroundEnabled: !viperConfig.fieldSurroundEnabled,
                        })
                      }
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        viperConfig.enabled && viperConfig.fieldSurroundEnabled
                          ? 'bg-sky-400 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {viperConfig.enabled && viperConfig.fieldSurroundEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperFieldDepthLabel}</span>
                      <span className="text-sky-400 font-bold">{viperConfig.fieldSurroundDepth}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={viperConfig.fieldSurroundDepth}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          fieldSurroundEnabled: true,
                          fieldSurroundDepth: Number(e.target.value),
                        })
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperFieldMidLabel}</span>
                      <span className="text-sky-400 font-bold">{viperConfig.fieldSurroundMidImage}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={viperConfig.fieldSurroundMidImage}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          fieldSurroundEnabled: true,
                          fieldSurroundMidImage: Number(e.target.value),
                        })
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Differential Surround + Dynamic System */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-100">{t.viperDiffSurroundTitle}</div>
                      <p className="text-[11px] text-neutral-400 leading-snug">{t.viperDiffSurroundDesc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onViperConfigChange({
                          enabled: true,
                          differentialSurroundEnabled: !viperConfig.differentialSurroundEnabled,
                        })
                      }
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                        viperConfig.enabled && viperConfig.differentialSurroundEnabled
                          ? 'bg-amber-400 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                      }`}
                    >
                      {viperConfig.enabled && viperConfig.differentialSurroundEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="text-neutral-300">{t.viperDiffDelayLabel}</span>
                      <span className="text-amber-400 font-bold">{viperConfig.differentialDelayMs} ms</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={1}
                      value={viperConfig.differentialDelayMs}
                      onChange={(e) =>
                        onViperConfigChange({
                          enabled: true,
                          differentialSurroundEnabled: true,
                          differentialDelayMs: Number(e.target.value),
                        })
                      }
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="pt-2 border-t border-neutral-800 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-100">{t.viperDynamicSystemTitle}</div>
                        <p className="text-[11px] text-neutral-400 leading-snug">{t.viperDynamicSystemDesc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onViperConfigChange({
                            enabled: true,
                            dynamicSystemEnabled: !viperConfig.dynamicSystemEnabled,
                          })
                        }
                        className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                          viperConfig.enabled && viperConfig.dynamicSystemEnabled
                            ? 'bg-emerald-400 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                        }`}
                      >
                        {viperConfig.enabled && viperConfig.dynamicSystemEnabled ? t.activeShort : t.offShort}
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={viperConfig.dynamicSystemStrength}
                        onChange={(e) =>
                          onViperConfigChange({
                            enabled: true,
                            dynamicSystemEnabled: true,
                            dynamicSystemStrength: Number(e.target.value),
                          })
                        }
                        className="flex-1 accent-emerald-400 cursor-pointer"
                      />
                      <span className="text-xs font-mono tabular-nums text-emerald-400 font-bold w-10 text-right">
                        {viperConfig.dynamicSystemStrength}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6N1J Tube Sound Simulator & Cure Tech+ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">{t.viperTubeTitle}</div>
                    <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                      {t.viperTubeDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onViperConfigChange({
                        enabled: true,
                        tubeSimulatorEnabled: !viperConfig.tubeSimulatorEnabled,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      viperConfig.enabled && viperConfig.tubeSimulatorEnabled
                        ? 'bg-amber-400 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {viperConfig.enabled && viperConfig.tubeSimulatorEnabled ? t.activeShort : t.offShort}
                  </button>
                </div>

                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-neutral-100">{t.viperCureTechTitle}</div>
                    <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                      {t.viperCureTechDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onViperConfigChange({
                        enabled: true,
                        cureTechEnabled: !viperConfig.cureTechEnabled,
                      })
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      viperConfig.enabled && viperConfig.cureTechEnabled
                        ? 'bg-emerald-400 text-neutral-950'
                        : 'bg-neutral-800 text-neutral-300 border border-neutral-700'
                    }`}
                  >
                    {viperConfig.enabled && viperConfig.cureTechEnabled ? t.activeShort : t.offShort}
                  </button>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 3. TÜM SES ÇIKIŞLARI (PRO OUTPUT: SÜRÜCÜ, FORMAT, 64-BIT) */}
          {/* ========================================================= */}
          {activeTab === 'output' && (() => {
            const nativeDirect = audioEngine.getNativeDirectStatus();
            const currentDriver: AudioOutputDriver = dacConfig.outputDriver || 'audiotrack';
            const currentRateMode: SampleRateMode = dacConfig.sampleRateMode || 'follow';
            const currentFormatMode: SampleFormatMode = dacConfig.sampleFormatMode || 'auto';
            const currentPipeline64: Pipeline64Mode = dacConfig.pipeline64Bit || 'enabled';

            const driverOptions: Array<{
              id: AudioOutputDriver;
              label: string;
              badge: string;
              desc: string;
            }> = [
              { id: 'aaudio', label: 'AAudio', badge: 'NDK C++', desc: t.driverAaudioDesc },
              { id: 'audiotrack', label: 'AudioTrack', badge: t.driverStandardBadge, desc: t.driverAudioTrackDesc },
              { id: 'hires', label: 'Hi-Res', badge: 'Direct', desc: t.driverHiResDesc },
              { id: 'opensles', label: 'OpenSL ES', badge: 'NDK SL', desc: t.driverOpenSLDesc },
            ];

            const rateModeOptions: Array<{ id: SampleRateMode; label: string }> = [
              { id: 'follow', label: t.followTrackLabel },
              { id: 'codec', label: t.codecLabel },
              { id: 'auto', label: t.autoLabel },
            ];

            const formatModeOptions: Array<{ id: SampleFormatMode; label: string }> = [
              { id: 'codec', label: t.codecLabel },
              { id: 'auto', label: t.autoLabel },
              { id: '16', label: '16 bit' },
              { id: '24', label: '24 bit' },
              { id: '32', label: '32 bit' },
              { id: 'float32', label: 'Float32' },
              { id: '32_8_24', label: '32 (8.24) bit' },
            ];

            const pipeline64Options: Array<{ id: Pipeline64Mode; label: string }> = [
              { id: 'auto', label: t.autoLabel },
              { id: 'enabled', label: t.enableLabel },
              { id: 'disabled', label: t.disableLabel },
            ];

            const bt = hardwareInfo?.activeBluetooth;
            const usb = hardwareInfo?.activeUsbDac;
            const isWinExe = NativeBridge.isWindowsExe();
            const driverDisplayName =
              nativeDirect?.activeDriver ||
              (isWinExe
                ? audioEngine.winAudioMode === 'winnative' || audioEngine.isWinNativePlaying
                  ? 'Windows Media Foundation'
                  : 'Windows WASAPI DSP'
                : currentDriver === 'aaudio'
                  ? 'AAudio'
                  : currentDriver === 'opensles'
                    ? 'OpenSL ES'
                    : currentDriver === 'hires'
                      ? 'Hi-Res Direct'
                      : 'AudioTrack');

            const btRateKhzLabel = bt?.sampleRateHz
              ? `${(bt.sampleRateHz / 1000).toFixed(bt.sampleRateHz % 1000 === 0 ? 0 : 1)} kHz`
              : 'A2DP';
            const btVerifiedNow = !!bt?.codecVerified && (bt?.bitsPerSample || 0) > 0;
            const btPrivBlocked =
              !isWinExe &&
              !btVerifiedNow &&
              permissionStatus.bluetoothGranted !== false &&
              (!!bt?.privilegedBlocked || /securityexception|privileged/i.test(`${bt?.diagnosticNote || ''} ${bt?.bitrateLabel || ''}`));
            const btCleanDiagNote = bt?.diagnosticNote && !/securityexception|privileged/i.test(bt.diagnosticNote)
              ? bt.diagnosticNote
              : t.systemProtectedA2dp;
            const deviceDisplayLine = bt?.connected
              ? btVerifiedNow
                ? `Bluetooth · ${bt.deviceName} · ${bt.codecName} · ${bt.bitsPerSample} Bit · ${btRateKhzLabel}`
                : isWinExe
                  ? `Bluetooth · ${bt.deviceName} · ${bt.codecName || 'A2DP'} · ${bt.bitsPerSample || hardwareInfo?.activeWinBitsPerSample || 32} Bit · ${btRateKhzLabel}`
                  : `Bluetooth · ${bt.deviceName} · ${btRateKhzLabel} · ${
                      (bt.bitsPerSample || 0) > 0
                        ? `${bt.bitsPerSample} Bit`
                        : permissionStatus.bluetoothGranted === false
                          ? t.btPermissionRequired
                          : btPrivBlocked
                            ? t.systemProtectedSetting
                            : btCleanDiagNote
                    }`
              : usb?.connected
                ? `USB DAC · ${usb.deviceName}`
                : nativeDirect?.activeDeviceName ||
                  (isWinExe ? hardwareInfo?.activeWinDefaultName : undefined) ||
                  hardwareInfo?.outputDevices?.[0]?.name ||
                  (audioRouting === 'headphones'
                    ? t.wiredHeadphones
                    : audioRouting === 'usbdac'
                      ? 'USB OTG DAC'
                      : audioRouting === 'bluetooth'
                        ? t.btAudioDevice
                        : t.internalSpeaker);

            const selectedFmtLabel =
              nativeDirect?.selectedFormatLabel ||
              formatModeOptions.find((f) => f.id === currentFormatMode)?.label ||
              t.autoLabel;

            const idleBitsTag =
              currentFormatMode === 'float32'
                ? 'Float32'
                : currentFormatMode === '32_8_24'
                  ? '32 (8.24) bit'
                  : currentFormatMode === '32'
                    ? '32 bit'
                    : currentFormatMode === '24'
                      ? '24 bit'
                      : currentFormatMode === '16'
                        ? '16 bit'
                        : currentFormatMode === 'codec' && bt?.bitsPerSample && bt.bitsPerSample > 0
                          ? `${bt.bitsPerSample} bit`
                          : `${dacConfig.bitDepth} bit`;

            const idleRateHz =
              currentRateMode === 'codec' && bt?.sampleRateHz && bt.sampleRateHz > 0
                ? bt.sampleRateHz
                : dacConfig.targetSampleRate;

            const idleRateTag =
              idleRateHz === 44100
                ? '44.1 kHz'
                : idleRateHz === 88200
                  ? '88.2 kHz'
                  : idleRateHz === 176400
                    ? '176.4 kHz'
                    : `${(idleRateHz / 1000).toFixed(1)} kHz`;

            const usedFmtLabel =
              nativeDirect?.usedFormatLabel || `${idleBitsTag} · ${idleRateTag}`;

            const outputFmtLabel =
              nativeDirect?.outputFormatLabel ||
              nativeDirect?.pcmEncodingLabel ||
              usedFmtLabel;

            const isPipeline64On =
              nativeDirect?.active
                ? nativeDirect.pipeline64Active !== false
                : currentPipeline64 !== 'disabled';

            const isDsdPlayingNow = dsdStatus.isDsdTrack || Boolean(nativeDirect?.dsdActive);
            const livePcmStreamLine = isDsdPlayingNow
              ? nativeDirect?.active && nativeDirect?.dsdFormatLabel
                ? `${t.activeLabel} (${nativeDirect.dsdFormatLabel})`
                : dsdStatus.resolvedMode === 'dop'
                  ? `${t.activeLabel} (${dsdStatus.container || 'DSD'} ${dsdStatus.dsdMultiplierLabel || 'DSD64'} · DoP 24-Bit / 176.4 kHz · 0x05/0xFA · DSP Kilitli)`
                  : `${t.activeLabel} (${dsdStatus.container || 'DSD'} ${dsdStatus.dsdMultiplierLabel || 'DSD64'} · DSD-to-PCM 64-Bit (+6 dB) · 176.4 kHz)`
              : nativeDirect?.active
                ? `${t.activeLabel} (${outputFmtLabel})`
                : `${t.readyLabel} (${outputFmtLabel})`;

            const srcFmt = (realAudioQuality?.sourceFormat || currentTrack?.format || 'FLAC').toUpperCase();
            const srcBitsNum = currentTrack?.bitDepth ? Number(currentTrack.bitDepth) : (realAudioQuality?.actualBitsNumeric || 24);
            const srcBitsLabel = `${srcBitsNum}-Bit`;
            const srcRateHz = realAudioQuality?.sourceSampleRateHz || currentTrack?.sampleRate || 48000;
            const srcRateLabel = formatSampleRateKhz(srcRateHz);
            const srcBitrateLabel =
              realAudioQuality?.sourceBitrateLabel ||
              (currentTrack?.bitrateKbps ? `${currentTrack.bitrateKbps} kbps` : '—');
            const outRateHz = realAudioQuality?.actualSampleRateHz || (nativeDirect?.active && nativeDirect.sampleRate ? nativeDirect.sampleRate : idleRateHz);
            const outRateLabel = formatSampleRateKhz(outRateHz);
            const outBitsLabel = realAudioQuality?.actualBitDepthShort || idleBitsTag.replace(' bit', '-Bit');
            const outDriverLabel = realAudioQuality?.driverLabel || driverDisplayName;
            const outDeviceLabel =
              realAudioQuality?.deviceName ||
              hardwareInfo?.activeBluetooth?.deviceName ||
              hardwareInfo?.activeUsbDac?.deviceName ||
              nativeDirect?.activeDeviceName ||
              deviceProfileState?.currentDeviceLabel ||
              t.internalSpeaker;
            const isLosslessRateMatch = Math.abs(srcRateHz - outRateHz) <= 100;
            const isPureBypassActive =
              Boolean(dsdStatus.effectsLockedByDoP) ||
              Boolean(dacConfig.bitPerfectTransfer && dacConfig.hardwareBypassEnabled);
            const activeDspNames: string[] = [];
            if (isPipeline64On) activeDspNames.push('64-Bit DSP');
            if (viperConfig.enabled) activeDspNames.push('ViPER4Android FX');
            if (dolbyConfig.enabled) activeDspNames.push('Dolby Audio');
            if (subConfig.enabled) activeDspNames.push('Subwoofer');
            if (subConfig.dynamicBassEnabled) activeDspNames.push('Dinamik Bas');
            if (midSideConfig.enabled) activeDspNames.push('Mid/Side');
            if (activeCrossfeedMode !== 'off') activeDspNames.push('Crossfeed');
            if (tpdfEnabled) activeDspNames.push('TPDF');
            const activeProfileBadge =
              deviceProfileState?.profiles?.[deviceProfileState.currentDeviceId]?.deviceLabel ||
              deviceProfileState?.currentDeviceLabel ||
              'Varsayılan';
            const btCodecName =
              bt?.connected && bt.codecName && bt.codecName !== 'Bağlı değil'
                ? bt.codecName
                : bluetoothConfig.codec.replace('_', ' ');
            const btBitrateDisplay =
              bt?.connected && bt.bitrateLabel && !/securityexception|privileged/i.test(bt.bitrateLabel)
                ? bt.bitrateLabel
                : `${bluetoothConfig.bitrateKbps} kbps`;
            const btRateDisplay = bt?.connected && bt.sampleRateHz ? formatSampleRateKhz(bt.sampleRateHz) : formatSampleRateKhz(bluetoothConfig.sampleRate);
            const categoryLabelMap: Record<string, string> = {
              bluetooth: 'Bluetooth',
              car: 'Araç Kiti',
              usb: 'USB DAC',
              wired: 'Kablolu Kulaklık',
              speaker: 'Dahili Hoparlör',
            };
            const lufsPct = Math.max(0, Math.min(100, ((liveTelemetry.lufs + 48) / 48) * 100));
            const drScore = Math.max(0, Math.round(liveTelemetry.drDb));
            const drDisplay = liveTelemetry.drDb >= 0.5 ? `DR${drScore}` : 'DR--';

            return (
              <div className="flex flex-col gap-5 animate-in fade-in duration-150">
                {/* 0. KAPSAMLI SES BİLGİSİ & SİNYAL YOLU KARTI (Ana Ekran Alt Kapsül Referanslı) */}
                <div
                  className="rounded-2xl border border-white/15 p-4 sm:p-5 flex flex-col gap-4 shadow-xl"
                  style={{
                    backgroundColor: '#0c0c0f',
                    backgroundImage: 'radial-gradient(rgba(255,255,255,0.085) 1px, transparent 1px)',
                    backgroundSize: '12px 12px',
                  }}
                >
                  {/* Header + Top-Right Lossless/Resampled Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 shadow-[0_0_8px] ${
                          realAudioQuality?.isLiveNativePlayback || audioEngine.isPlaying
                            ? 'bg-emerald-400 shadow-emerald-400/70'
                            : 'bg-amber-400 shadow-amber-400/60'
                        }`}
                      />
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider truncate">
                          Ses Bilgisi &amp; Sinyal Yolu
                        </h3>
                        <p className="text-[11px] font-mono text-white/55 truncate mt-0.5 tabular-nums">
                          <span className="text-amber-400 font-bold">{srcFmt}</span>
                          {' · '}
                          <span className="text-cyan-300 font-bold">{srcBitsLabel}</span>
                          {' · '}
                          <span>{srcRateLabel}</span>
                          {' · '}
                          <span>{srcBitrateLabel}</span>
                        </p>
                      </div>
                    </div>

                    <div
                      className={`shrink-0 px-2.5 py-1 rounded-lg border text-[10px] font-mono font-bold tracking-wide uppercase flex items-center gap-1.5 ${
                        isLosslessRateMatch
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isLosslessRateMatch ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      <span>
                        {isLosslessRateMatch ? 'KAYIPSIZ AKIŞ' : 'YENİDEN ÖRNEKLENDİ'}
                      </span>
                    </div>
                  </div>

                  {/* 3-Stage Vertical Flow: Kaynak -> DSP İşleme -> Çıkış */}
                  <div className="relative pl-6 flex flex-col gap-3.5">
                    <div
                      className="absolute left-[9px] top-3 bottom-3 w-[2px] rounded-full"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(251,191,36,0.8) 0%, rgba(56,189,248,0.8) 50%, rgba(52,211,153,0.9) 100%)',
                      }}
                    />

                    {/* Stage 1: KAYNAK */}
                    <div className="relative rounded-xl bg-black/55 border border-white/10 px-3.5 py-2.5">
                      <span className="absolute -left-[21px] top-3.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-[#0c0c0f] shadow-[0_0_8px_rgba(251,191,36,0.7)]" />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400">
                          KAYNAK
                        </span>
                        <span className="text-[10px] font-mono text-white/45">
                          2 ch Stereo
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-mono tabular-nums text-white/90 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-bold text-amber-400">{srcFmt}</span>
                        <span className="text-white/30">·</span>
                        <span className="font-bold text-sky-400">{srcBitsLabel}</span>
                        <span className="text-white/30">·</span>
                        <span className="font-bold text-white">{srcRateLabel}</span>
                        <span className="text-white/30">·</span>
                        <span className="text-white/75">{srcBitrateLabel}</span>
                      </div>
                    </div>

                    {/* Stage 2: DSP İŞLEME */}
                    <div className="relative rounded-xl bg-black/55 border border-white/10 px-3.5 py-2.5">
                      <span
                        className={`absolute -left-[21px] top-3.5 w-3 h-3 rounded-full border-2 border-[#0c0c0f] ${
                          isPureBypassActive
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                            : 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.7)]'
                        }`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-sky-400">
                          DSP İŞLEME
                        </span>
                        <span className="text-[10px] font-mono text-white/50 truncate max-w-[170px]">
                          Profil: {activeProfileBadge}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-mono text-white/90 leading-relaxed">
                        {isPureBypassActive ? (
                          <span className="font-bold text-emerald-300">
                            Saf Akış (Baypas){dsdStatus.effectsLockedByDoP ? ' · DoP 0x05/0xFA' : ' · Bit-Perfect'}
                          </span>
                        ) : activeDspNames.length > 0 ? (
                          <span>{activeDspNames.join(' · ')}</span>
                        ) : (
                          <span className="text-white/60">Düz Akış (Aktif Efekt Yok)</span>
                        )}
                      </div>
                    </div>

                    {/* Stage 3: ÇIKIŞ */}
                    <div className="relative rounded-xl bg-black/55 border border-white/10 px-3.5 py-2.5">
                      <span
                        className={`absolute -left-[21px] top-3.5 w-3 h-3 rounded-full border-2 border-[#0c0c0f] ${
                          isLosslessRateMatch
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                            : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]'
                        }`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                          ÇIKIŞ
                        </span>
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            isLosslessRateMatch ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {isLosslessRateMatch ? 'Hi-Res Kayıpsız' : `${srcRateLabel} → ${outRateLabel}`}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-mono tabular-nums text-white/90 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="font-bold text-white">{outDriverLabel}</span>
                        <span className="text-white/30">·</span>
                        <span className="text-emerald-300 font-semibold truncate max-w-[180px]">{outDeviceLabel}</span>
                        <span className="text-white/30">·</span>
                        <span className="font-bold text-white">{outRateLabel}</span>
                        <span className="text-white/30">·</span>
                        <span className="font-bold text-sky-400">{outBitsLabel}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 1. OUTPUT DRIVER */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-blue-500/30 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-blue-400" />
                        {t.outputDriverTitle}
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        {t.outputDriverDesc}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-300 border border-blue-500/30 font-bold">
                      {driverDisplayName}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {driverOptions.map((drv) => {
                      const isSelected = currentDriver === drv.id;
                      return (
                        <button
                          key={drv.id}
                          onClick={() => onDacConfigChange({ outputDriver: drv.id })}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                            isSelected
                              ? 'bg-blue-500 text-white border-blue-400 shadow-md shadow-blue-500/20'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold">{drv.label}</span>
                            <span
                              className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                              }`}
                            >
                              {drv.badge}
                            </span>
                          </div>
                          <span className={`text-[10px] leading-tight ${isSelected ? 'text-blue-50' : 'text-neutral-500'}`}>
                            {drv.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Hardware / Driver Readout */}
                  <div className="bg-neutral-950/90 rounded-xl border border-neutral-800/90 p-3.5 flex flex-col gap-2 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Bluetooth className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">{t.outputDeviceLabel}</span>
                        <span className="text-xs font-semibold text-neutral-100">{deviceDisplayLine}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 pt-2 border-t border-neutral-800/70">
                      <Radio className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">{t.activeDriverLabel}</span>
                        <span className="text-xs font-semibold text-cyan-300">{driverDisplayName}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 pt-2 border-t border-neutral-800/70">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">{t.pcmStreamUsedLabel}</span>
                        <span
                          className={`text-xs font-mono font-semibold ${
                            dsdStatus.effectsLockedByDoP ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {livePcmStreamLine}
                        </span>
                      </div>
                    </div>
                    {bt?.connected && permissionStatus.bluetoothGranted === false && NativeBridge.isNativeApk() && (
                      <div className="pt-2 border-t border-neutral-800/70 flex flex-col gap-2">
                        <span className="text-[11px] text-amber-300 leading-relaxed">
                          {t.btPermTipLine1}
                        </span>
                        <button
                          type="button"
                          onClick={handleRequestBluetoothPermission}
                          className="w-full py-2 px-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                        >
                          <Bluetooth className="w-3.5 h-3.5" />
                          <span>{t.btPermGrantBtn}</span>
                        </button>
                      </div>
                    )}
                    {bt?.connected && btPrivBlocked && (
                      <div className="pt-2 border-t border-neutral-800/70 text-[10px] text-amber-300/90 leading-relaxed">
                        {t.androidPrivacyNote} ({btRateKhzLabel})
                      </div>
                    )}
                    {bt?.connected && NativeBridge.isNativeApk() && (
                      <div className="pt-1.5 text-[10px] text-neutral-400 leading-relaxed">
                        {t.sampleFormatTip}
                      </div>
                    )}
                    {isWinExe && bt?.connected && (
                      <div className="pt-1.5 text-[10px] text-neutral-400 leading-relaxed">
                        {t.winWasapiNote} ({bt.codecName || 'A2DP'} · {hardwareInfo?.activeWinBitsPerSample || 32}-Bit {hardwareInfo?.activeWinIsFloat ? 'Float' : 'PCM'})
                      </div>
                    )}
                    {!NativeBridge.isNativeApk() && (
                      <div className="pt-2.5 border-t border-neutral-800/70 flex flex-col gap-2.5">
                        {isWinExe && (
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[11px] font-semibold text-neutral-300">
                              {t.winAudioEngineModeLabel}
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              {[
                                { id: 'auto' as const, label: `${t.autoLabel} (DSP + Native)` },
                                { id: 'webaudio' as const, label: 'WebAudio 32-Bit DSP' },
                                { id: 'winnative' as const, label: 'Windows Native (Direct)' },
                              ].map((m) => {
                                const selectedMode = audioEngine.winAudioMode === m.id;
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={async () => {
                                      await audioEngine.setWindowsAudioMode(m.id);
                                      setHwStatusMessage(`${t.winEngineChangedMsg} ${m.label}`);
                                    }}
                                    className={`px-2.5 py-2 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                                      selectedMode
                                        ? 'bg-blue-500/20 border-blue-400 text-blue-200'
                                        : 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                                    }`}
                                  >
                                    {m.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-neutral-300">
                            {t.winBtDeviceSelectTitle}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await audioEngine.syncWindowsAudioOutput(undefined, undefined, true);
                              await audioEngine.refreshWindowsAudioOutput();
                              await refreshHardwareAndPermissions();
                              setHwStatusMessage(t.winAudioRestartedMsg);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{t.refreshEngineBtn}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {(hardwareInfo?.outputDevices || []).map((dev, idx) => {
                            const idStr = String(dev.id);
                            const isSelectedSink =
                              audioEngine.selectedSinkId
                                ? audioEngine.selectedSinkId === idStr
                                : !!dev.isActive || idStr === 'default';
                            return (
                              <button
                                key={`${idStr}-${idx}`}
                                type="button"
                                onClick={async () => {
                                  const resolvedSink = idStr.startsWith('win-')
                                    ? (await NativeBridge.findMatchingChromiumSinkId(dev.name)) || ''
                                    : idStr;
                                  await audioEngine.setOutputSinkId(resolvedSink);
                                  await refreshHardwareAndPermissions();
                                  setHwStatusMessage(`${t.audioRoutedToMsg} ${dev.name}`);
                                }}
                                className={`px-2.5 py-2 rounded-lg border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                                  isSelectedSink
                                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                                }`}
                              >
                                <span className="text-[11px] font-semibold truncate">{dev.name}</span>
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-800 shrink-0 text-amber-300">
                                  {isSelectedSink ? t.activeShort : dev.type.split(' ')[0]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. SAMPLE RATE */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                      {t.sampleRateTitle}
                    </h3>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      {t.sampleRateDesc}
                    </p>
                  </div>

                  {/* Mode Pills */}
                  <div className="grid grid-cols-3 gap-2">
                    {rateModeOptions.map((m) => {
                      const isSelected = currentRateMode === m.id;
                      return (
                        <button
                          key={m.id}
                          onClick={() => onDacConfigChange({ sampleRateMode: m.id })}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-blue-500 text-white border-blue-400 shadow-sm'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Fixed Sample Rates Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {sampleRates.map((s) => {
                      const isSelected = currentRateMode === 'fixed' && dacConfig.targetSampleRate === s.rate;
                      return (
                        <button
                          key={s.rate}
                          onClick={() =>
                            onDacConfigChange({
                              sampleRateMode: 'fixed',
                              targetSampleRate: s.rate,
                            })
                          }
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-blue-500/20 border-blue-400 text-blue-300 font-bold shadow-md ring-1 ring-blue-400/40'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold font-mono text-neutral-100">{s.label}</span>
                            <span className="text-[9px] px-1 py-0.2 rounded bg-neutral-900 text-neutral-400 border border-neutral-800">
                              {s.badge}
                            </span>
                          </div>
                          <div className="text-[10px] text-neutral-500 mt-1">{s.sublabel}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. SAMPLE FORMAT */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                      {t.sampleFormatTitle}
                    </h3>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      {t.sampleFormatDesc}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {formatModeOptions.map((fmt) => {
                      const isSelected = currentFormatMode === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          onClick={() => onDacConfigChange({ sampleFormatMode: fmt.id })}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-blue-500 text-white border-blue-400 shadow-md shadow-blue-500/20'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected / Used / Output summary */}
                  <div className="bg-neutral-950/90 rounded-xl border border-neutral-800 p-3 flex flex-col gap-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-neutral-400">{t.selectedLabel}:</span>
                      <span className="text-neutral-100 font-bold">{selectedFmtLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">{t.usedLabel}:</span>
                      <span className="text-cyan-400 font-bold">{usedFmtLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">{t.outputLabel}:</span>
                      <span className="text-emerald-400 font-bold">{outputFmtLabel}</span>
                    </div>
                  </div>

                  {/* Dolby Warning */}
                  <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3 text-[11px] text-amber-200/90 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{t.resamplerNote}</span>
                  </div>
                </div>

                {/* 4. 64 BIT AUDIO PROCESSING PIPELINE */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-emerald-500/30 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                        {t.pipeline64Title}
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        {t.pipeline64Desc}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2.5 py-1 rounded-lg font-bold border ${
                        isPipeline64On
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                      }`}
                    >
                      {isPipeline64On ? '64-BIT' : '32-BIT FLOAT'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {pipeline64Options.map((opt) => {
                      const isSelected = currentPipeline64 === opt.id;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => onDacConfigChange({ pipeline64Bit: opt.id })}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-blue-500 text-white border-blue-400 shadow-md shadow-blue-500/20'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-neutral-300">
                    <span className="px-1.5 py-0.5 rounded border border-neutral-700 bg-neutral-900 text-[10px] font-mono font-bold text-emerald-400">
                      64 BIT
                    </span>
                    <span className="font-semibold">
                      {isPipeline64On ? t.pipeline64OnLabel : t.pipeline64OffLabel}
                    </span>
                  </div>
                </div>

                {/* 5. DSD ÇALMA MOTORU (DoP & DSD-to-PCM) */}
                {(() => {
                  const currentDsdMode: DsdPlaybackMode = dacConfig.dsdPlaybackMode || 'auto';
                  const dsdModeOptions: Array<{
                    id: DsdPlaybackMode;
                    label: string;
                    sub: string;
                  }> = [
                    { id: 'auto', label: 'Otomatik', sub: 'USB DAC -> DoP · Dahili -> PCM' },
                    { id: 'dop', label: 'DoP (Bit-Perfect)', sub: '0x05/0xFA · 24-Bit / 176.4 kHz' },
                    { id: 'dsd_to_pcm', label: 'DSD-to-PCM', sub: '64-Bit IEEE 754 · +6 dB · EQ' },
                  ];
                  const isDopResolved = dsdStatus.resolvedMode === 'dop';
                  const dsdStatusBadge = isDsdPlayingNow
                    ? isDopResolved
                      ? `${dsdStatus.container || 'DSD'} · DoP 0x05/0xFA`
                      : `${dsdStatus.container || 'DSD'} · 64-Bit PCM (+6 dB)`
                    : currentDsdMode === 'dop'
                      ? 'DoP Hazır'
                      : currentDsdMode === 'dsd_to_pcm'
                        ? 'DSD-to-PCM Hazır'
                        : 'Otomatik (DSF/DFF)';

                  return (
                    <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-emerald-500/30 flex flex-col gap-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                            <Disc3 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>DSD Çalma Motoru (DoP &amp; DSD-to-PCM)</span>
                          </h3>
                          <p className="text-[11px] text-neutral-400 mt-0.5">
                            Doğrudan .dsf ve .dff (DSD64 / DSD128) akış işleme modu
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2.5 py-1 rounded-lg font-bold border shrink-0 ${
                            dsdStatus.effectsLockedByDoP
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : isDsdPlayingNow
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                : 'bg-neutral-900 text-neutral-300 border-neutral-800'
                          }`}
                        >
                          {dsdStatusBadge}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {dsdModeOptions.map((opt) => {
                          const isSelected = currentDsdMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onDacConfigChange({ dsdPlaybackMode: opt.id })}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                                isSelected
                                  ? opt.id === 'dop'
                                    ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md shadow-amber-500/20'
                                    : 'bg-emerald-500 text-neutral-950 border-emerald-400 shadow-md shadow-emerald-500/20'
                                  : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                              }`}
                            >
                              <span className="text-xs font-bold">{opt.label}</span>
                              <span
                                className={`text-[10px] font-mono ${
                                  isSelected ? 'text-neutral-900/80 font-semibold' : 'text-neutral-500'
                                }`}
                              >
                                {opt.sub}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Active DSP / DoP Behaviour Details */}
                      <div
                        className={`rounded-xl border p-3 text-[11px] leading-relaxed flex items-start gap-2.5 ${
                          isDopResolved
                            ? 'bg-amber-500/10 border-amber-500/25 text-amber-200/90'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200/90'
                        }`}
                      >
                        {isDopResolved ? (
                          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        ) : (
                          <Zap className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          {isDopResolved ? (
                            <>
                              <span className="font-bold text-amber-300">DoP (Bit-Perfect) Akış Kuralı: </span>
                              <span>
                                .dsf/.dff oynatılırken ViPER4Android FX, Dolby Audio ve Dinamik Bas efektleri otomatik kilitlenip baypas edilir; 1-bit DSD verisi 0x05/0xFA işaretçileriyle paketlenerek 24-bit / 176.4 kHz AudioTrack akışına gönderilir.
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="font-bold text-emerald-300">DSD-to-PCM 64-Bit DSP Akış Kuralı: </span>
                              <span>
                                .dsf/.dff sesi mevcut 64-bit IEEE 754 DSP hattından geçirilip +6 dB kazanç telafisiyle PCM&apos;e dönüştürülür ve tüm EQ, Subwoofer, ViPER ile Dolby efektlerinin çalışmasına izin verilir.
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Live Synchronized PCM Stream Status */}
                      <div className="bg-neutral-950/90 rounded-xl border border-neutral-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <span className="text-neutral-400 font-medium flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{t.pcmStreamUsedLabel}</span>
                        </span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            dsdStatus.effectsLockedByDoP ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {livePcmStreamLine}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* ========================================================= */}
                {/* 4 PROFESYONEL DSP MODÜLÜ (Koyu Kart + Sarı/Turuncu Vurgu) */}
                {/* ========================================================= */}
                <div
                  className={`flex flex-col gap-3.5 ${
                    dsdStatus.effectsLockedByDoP ? 'opacity-55 pointer-events-none select-none' : ''
                  }`}
                >
                  {/* 1. Crossfeed (Kulaklık Sahne Genişletici) */}
                  <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                          <Headphones className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Crossfeed (Kulaklık Sahne Genişletici)</span>
                        </h3>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          0.3 ms gecikmeli ve 700 Hz alçak geçiren filtreli L/R çapraz besleme
                        </p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-amber-400 tabular-nums shrink-0">
                        {CROSSFEED_PRESETS[activeCrossfeedMode].label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(['off', 'light', 'bs2b', 'studio'] as CrossfeedMode[]).map((modeId) => {
                        const preset = CROSSFEED_PRESETS[modeId];
                        const isSelected = activeCrossfeedMode === modeId;
                        return (
                          <button
                            key={modeId}
                            type="button"
                            disabled={dsdStatus.effectsLockedByDoP}
                            onClick={() =>
                              onBinauralConfigChange({
                                crossfeedMode: modeId,
                                crossfeedEnabled: modeId !== 'off',
                                crossfeedLevel: preset.levelPercent,
                              })
                            }
                            className={`min-h-[44px] p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 border-amber-300 shadow-md shadow-amber-500/20'
                                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/40'
                            }`}
                          >
                            <span className="text-xs font-bold">{preset.label}</span>
                            <span
                              className={`text-[10px] font-mono ${
                                isSelected ? 'text-neutral-950/75 font-semibold' : 'text-neutral-500'
                              }`}
                            >
                              {modeId === 'off' ? 'Baypas' : `${preset.cutoffHz} Hz · ${preset.delayMs} ms`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Upsampling / Resampler (64-Bit Sinc) */}
                  <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                          <Waves className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Upsampling / Resampler (64-Bit Sinc)</span>
                        </h3>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          64-Bit IEEE 754 hattında Blackman pencereli Sinc interpolasyonlu örnekleme yükseltici
                        </p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-orange-400 tabular-nums shrink-0">
                        {activeUpsamplingRate === 'original'
                          ? 'Orijinal'
                          : `${(activeUpsamplingRate / 1000).toFixed(activeUpsamplingRate % 1000 === 0 ? 0 : 1)} kHz`}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {UPSAMPLING_OPTIONS.map((opt) => {
                        const isSelected = activeUpsamplingRate === opt.value;
                        return (
                          <button
                            key={String(opt.value)}
                            type="button"
                            disabled={dsdStatus.effectsLockedByDoP}
                            onClick={() => onDacConfigChange({ upsamplingTargetRate: opt.value })}
                            className={`min-h-[44px] p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 border-amber-300 shadow-md shadow-amber-500/20'
                                : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/40'
                            }`}
                          >
                            <span className="text-xs font-bold font-mono tabular-nums">{opt.label}</span>
                            <span
                              className={`text-[10px] ${
                                isSelected ? 'text-neutral-950/75 font-semibold' : 'text-neutral-500'
                              }`}
                            >
                              {opt.sublabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. TPDF Dithering & Gürültü Şekillendirme */}
                  <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>TPDF Dithering &amp; Gürültü Şekillendirme</span>
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        64-Bit kayan noktalı sesi 24-Bit / 16-Bit çıkışa düşürürken kuantalama bozulmasını önler
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={dsdStatus.effectsLockedByDoP}
                        onClick={() =>
                          onDacConfigChange({
                            dither: tpdfEnabled ? 'none' : 'tpdf',
                            ...(tpdfEnabled ? { noiseShapingEnabled: false } : {}),
                          })
                        }
                        className={`min-h-[48px] p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          tpdfEnabled
                            ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                            : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/35'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">TPDF Dither</div>
                          <div className="text-[10px] text-neutral-400">Üçgen olasılık yoğunluklu dither</div>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                            tpdfEnabled
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950'
                              : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                          }`}
                        >
                          {tpdfEnabled ? 'AÇIK' : 'KAPALI'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={dsdStatus.effectsLockedByDoP || !tpdfEnabled}
                        onClick={() =>
                          onDacConfigChange({ noiseShapingEnabled: !noiseShapingEnabled })
                        }
                        className={`min-h-[48px] p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                          !tpdfEnabled
                            ? 'bg-neutral-950/60 border-neutral-800/70 text-neutral-500 cursor-not-allowed'
                            : noiseShapingEnabled
                              ? 'bg-orange-500/15 border-orange-400/50 text-orange-200 cursor-pointer'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-orange-500/35 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold">Gürültü Şekillendirme</div>
                          <div className="text-[10px] text-neutral-400">
                            1. derece hata geri besleme (Error Feedback)
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                            tpdfEnabled && noiseShapingEnabled
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950'
                              : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                          }`}
                        >
                          {tpdfEnabled && noiseShapingEnabled ? 'AÇIK' : 'KAPALI'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 4. Otomatik Anti-Clipping Limiter + Live GR dB Meter */}
                  {renderAntiClippingStrip(false)}

                  {/* 5. Cihaz Bazlı Otomatik Profil */}
                  {deviceProfileState && (
                    <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                            <Bluetooth className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>Cihaz Bazlı Otomatik Profil</span>
                          </h3>
                          <p className="text-[11px] text-neutral-400 mt-0.5">
                            Kulaklık, Bluetooth veya USB DAC bağlandığında son kullanılan DSP/EQ ayarlarını otomatik geri yükler
                          </p>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-amber-300 shrink-0">
                          {categoryLabelMap[deviceProfileState.currentDeviceCategory] || 'Çıkış'}
                        </span>
                      </div>

                      <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-neutral-100 truncate">
                            {deviceProfileState.currentDeviceLabel}
                          </div>
                          <div className="text-[10px] font-mono text-neutral-400 mt-0.5 tabular-nums">
                            {Object.keys(deviceProfileState.profiles).length} kayıtlı cihaz · Otomatik kayıt aktif
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {onAutoSwitchDeviceProfile && (
                            <button
                              type="button"
                              onClick={() =>
                                onAutoSwitchDeviceProfile(!deviceProfileState.autoSwitchEnabled)
                              }
                              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                deviceProfileState.autoSwitchEnabled
                                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950'
                                  : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                              }`}
                            >
                              {deviceProfileState.autoSwitchEnabled ? 'Oto-Yükle Açık' : 'Kapalı'}
                            </button>
                          )}
                          {onSaveDeviceProfile && (
                            <button
                              type="button"
                              onClick={() => {
                                onSaveDeviceProfile();
                                setProfileQuickSaved(true);
                                window.setTimeout(() => setProfileQuickSaved(false), 1600);
                              }}
                              className="min-h-[44px] px-3 py-2 rounded-xl bg-neutral-900 border border-amber-500/35 text-amber-300 hover:bg-amber-500/15 text-xs font-bold transition-colors cursor-pointer"
                            >
                              {profileQuickSaved ? 'Kaydedildi' : 'Şimdi Kaydet'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bildirimlerde Yumuşak Kısma (Audio Ducking) & AudioFocus */}
                  <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Bildirimlerde Yumuşak Kısma (Audio Ducking)</span>
                        </h3>
                        <p className="text-[11px] text-neutral-400 mt-0.5 leading-relaxed">
                          Bildirim geldiğinde müziği 250 ms içinde kısar, bitince 500 ms içinde eski seviyesine çıkarır. Arama/sesli mesajda otomatik duraklatıp devam ettirir; DSD DoP (Bit-Perfect) aktifken cızırtıyı önlemek için geçici duraklatma uygular.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onDacConfigChange({
                            audioDuckingEnabled: dacConfig.audioDuckingEnabled === false,
                          })
                        }
                        className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          dacConfig.audioDuckingEnabled !== false
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-900 text-neutral-300 border border-neutral-800'
                        }`}
                      >
                        {dacConfig.audioDuckingEnabled !== false ? 'Açık' : 'Kapalı'}
                      </button>
                    </div>

                    <div
                      className={`flex flex-col gap-2 transition-opacity ${
                        dacConfig.audioDuckingEnabled !== false ? 'opacity-100' : 'opacity-45 pointer-events-none'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-neutral-300 font-semibold">Kısma Seviyesi</span>
                        <span className="font-mono font-bold tabular-nums text-amber-400">
                          %{Math.max(10, Math.min(50, dacConfig.audioDuckingLevelPct ?? 20))}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={50}
                        step={5}
                        value={Math.max(10, Math.min(50, dacConfig.audioDuckingLevelPct ?? 20))}
                        onChange={(e) =>
                          onDacConfigChange({
                            audioDuckingLevelPct: Number(e.target.value),
                          })
                        }
                        className="w-full h-2 rounded-lg appearance-none bg-neutral-800 accent-amber-400 cursor-pointer"
                        aria-label="Audio Ducking kısma seviyesi"
                      />
                      <div className="flex justify-between text-[10px] font-mono text-neutral-500">
                        <span>%10 (Çok Kısık)</span>
                        <span>%20 (Varsayılan)</span>
                        <span>%50 (Hafif)</span>
                      </div>
                    </div>
                  </div>

                  {/* 6. Mid/Side (Orta/Yan) Sahne Kontrolü */}
                  <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Mid/Side (Orta/Yan) Sahne Kontrolü</span>
                        </h3>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          Vokalleri (Mid) ve stereo genişliğini (Side) bağımsız dB sürgüleriyle hassas ayarlayın
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={dsdStatus.effectsLockedByDoP}
                          onClick={() =>
                            onMidSideConfigChange({ midGainDb: 0, sideGainDb: 0 })
                          }
                          className="min-h-[44px] px-2.5 py-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 hover:border-amber-500/40 text-xs font-mono font-bold cursor-pointer"
                          title="0 dB sıfırla"
                        >
                          0 dB
                        </button>
                        <button
                          type="button"
                          disabled={dsdStatus.effectsLockedByDoP}
                          onClick={() =>
                            onMidSideConfigChange({ enabled: !midSideConfig.enabled })
                          }
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            midSideConfig.enabled && !dsdStatus.effectsLockedByDoP
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 shadow-md shadow-amber-500/20'
                              : 'bg-neutral-900 text-neutral-300 border border-neutral-800 hover:border-amber-500/40'
                          }`}
                        >
                          {midSideConfig.enabled ? 'Aktif' : 'Kapalı'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-neutral-300 font-bold">Mid (Vokal / Orta)</span>
                          <span className="text-amber-400 font-bold">
                            {midSideConfig.midGainDb > 0 ? `+${midSideConfig.midGainDb.toFixed(1)}` : midSideConfig.midGainDb.toFixed(1)} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          disabled={dsdStatus.effectsLockedByDoP}
                          value={midSideConfig.midGainDb}
                          onChange={(e) =>
                            onMidSideConfigChange({
                              enabled: true,
                              midGainDb: Number(e.target.value),
                            })
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-neutral-500">
                          <span>-12 dB</span>
                          <span>Merkez</span>
                          <span>+12 dB</span>
                        </div>
                      </div>

                      <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-neutral-300 font-bold">Side (Stereo Genişlik)</span>
                          <span className="text-orange-400 font-bold">
                            {midSideConfig.sideGainDb > 0 ? `+${midSideConfig.sideGainDb.toFixed(1)}` : midSideConfig.sideGainDb.toFixed(1)} dB
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          disabled={dsdStatus.effectsLockedByDoP}
                          value={midSideConfig.sideGainDb}
                          onChange={(e) =>
                            onMidSideConfigChange({
                              enabled: true,
                              sideGainDb: Number(e.target.value),
                            })
                          }
                          className="w-full accent-orange-500 cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-neutral-500">
                          <span>Mono</span>
                          <span>Doğal</span>
                          <span>Geniş +12 dB</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 7. Canlı Telemetri ve DR Ölçer */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                        <Activity className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Canlı Telemetri ve DR Ölçer</span>
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Çalan parçanın dinamik aralığı (DR), anlık LUFS seviyesi ve aktif Bluetooth kodek bilgisi
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-amber-400 tabular-nums shrink-0">
                      {drDisplay}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col gap-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                        Dinamik Aralık (DR)
                      </span>
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span className="text-lg font-bold text-amber-400">{drDisplay}</span>
                        <span className="text-[11px] text-neutral-400">
                          {liveTelemetry.drDb >= 0.5 ? `${liveTelemetry.drDb.toFixed(1)} dB` : 'Beklemede'}
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-500">
                        {liveTelemetry.drDb >= 11
                          ? 'Yüksek stüdyo dinamiği'
                          : liveTelemetry.drDb >= 7
                            ? 'Dengeli mastering'
                            : liveTelemetry.drDb >= 0.5
                              ? 'Yoğun / sıkıştırılmış miks'
                              : 'Oynatma başladığında ölçülür'}
                      </span>
                    </div>

                    <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                        <span>Anlık LUFS</span>
                        <span className="text-emerald-400 font-bold tabular-nums">
                          {liveTelemetry.lufs > -65 ? `${liveTelemetry.lufs.toFixed(1)} LUFS` : '-- LUFS'}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-neutral-900 border border-neutral-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-500 transition-[width] duration-75"
                          style={{ width: `${liveTelemetry.lufs > -65 ? lufsPct : 0}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-neutral-500 tabular-nums">
                        <span>-48</span>
                        <span>-14 Ref</span>
                        <span>0 dB</span>
                      </div>
                    </div>

                    <div className="bg-neutral-950/90 border border-neutral-800 rounded-xl p-3 flex flex-col gap-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                        <Bluetooth className="w-3 h-3 text-sky-400" />
                        <span>Bluetooth Kodek</span>
                      </span>
                      <div className="text-sm font-mono font-bold text-sky-300 truncate">
                        {btCodecName}
                      </div>
                      <div className="text-[11px] font-mono text-neutral-400 tabular-nums truncate">
                        {btBitrateDisplay} · {btRateDisplay}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Audio Output Routing Selector */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Radio className="w-4 h-4 text-cyan-400" />
                    {t.activeRoutingTitle}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { id: 'speaker', label: t.internalSpeaker, icon: Speaker, desc: t.routeSpeakerDesc },
                      { id: 'headphones', label: t.wiredHeadphones, icon: Headphones, desc: t.routeHeadphonesDesc },
                      { id: 'bluetooth', label: 'Bluetooth Hi-Res', icon: Radio, desc: t.routeBtDesc },
                      { id: 'usbdac', label: 'USB OTG DAC', icon: Usb, desc: t.routeUsbDesc },
                    ].map((route) => {
                      const isSelected = audioRouting === route.id;
                      const Icon = route.icon;
                      return (
                        <button
                          key={route.id}
                          onClick={() => {
                            setAudioRouting(route.id as any);
                            NativeBridge.nativeSetRoutingPreference(route.id as any, dacConfig.hardwareBypassEnabled);
                            if (route.id === 'usbdac') {
                              onToggleUsbDacMode(true);
                            }
                          }}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                            isSelected
                              ? 'bg-neutral-900 border-cyan-400 text-cyan-400 shadow-md ring-1 ring-cyan-400/40'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <Icon className="w-4 h-4" />
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />}
                          </div>
                          <span className="text-xs font-bold text-neutral-100">{route.label}</span>
                          <span className="text-[10px] text-neutral-400">{route.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hardware Direct DAC Bypass & USB DAC Mode Toggle */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#17171a] p-4 rounded-xl border border-emerald-500/30 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        {t.hwBypassTitle}
                      </h3>
                      <p className="text-[10px] text-neutral-400 mt-1">
                        {t.hwBypassDesc}
                      </p>
                    </div>
                    <button
                      onClick={() => onToggleHardwareBypass(!dacConfig.hardwareBypassEnabled)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                        dacConfig.hardwareBypassEnabled
                          ? 'bg-emerald-500 text-neutral-950 shadow-md shadow-emerald-500/20'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {dacConfig.hardwareBypassEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Usb className="w-4 h-4 text-emerald-400" />
                        {t.usbOtgTitle}
                      </span>
                      <p className="text-[10px] text-neutral-400 mt-1">
                        {t.usbOtgDesc}
                      </p>
                    </div>
                    <button
                      onClick={() => onToggleUsbDacMode(!dacConfig.usbDacMode)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                        dacConfig.usbDacMode
                          ? 'bg-emerald-500 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {dacConfig.usbDacMode ? t.activeShort : t.offShort}
                    </button>
                  </div>
                </div>

                {/* Bluetooth Codecs */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    {t.btProfileTitle}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {bluetoothCodecs.map((codec) => {
                      const isSelected = bluetoothConfig.codec === codec.id;
                      return (
                        <button
                          key={codec.id}
                          onClick={() => onSelectBluetoothCodec(codec.id)}
                          className={`p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-neutral-900 border-blue-400 text-blue-400 font-bold shadow-md ring-1 ring-blue-400/40'
                              : 'bg-[#17171a] border-neutral-800 text-neutral-400 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-neutral-100">{codec.name}</span>
                            {isSelected && <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />}
                          </div>
                          <div className="text-[10px] text-neutral-400 mt-1">{codec.rate}</div>
                          <div className="text-[10px] text-cyan-400 font-mono mt-0.5">{codec.bitrate}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ========================================================= */}
          {/* 3B. TELEFON SES DONANIMI & İZİNLER PANELİ                */}
          {/* ========================================================= */}
          {activeTab === 'hardware' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Top Device & Rescan Hero Card */}
              <div className="bg-gradient-to-br from-[#17171a] via-[#121215] to-[#17171a] p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                      {t.hwHeroTitle}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {hardwareInfo
                        ? `${hardwareInfo.deviceManufacturer} ${hardwareInfo.deviceModel} · ${hardwareInfo.osVersion}`
                        : t.hwReadingDesc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-mono px-2.5 py-1 rounded-full border font-bold ${
                      hardwareInfo?.isNativeApk || hardwareInfo?.isWindowsExe
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {hardwareInfo?.isNativeApk
                      ? 'ANDROID APK NATIVE'
                      : hardwareInfo?.isWindowsExe
                        ? 'WINDOWS PC (.EXE)'
                        : 'WEB AUDIO API'}
                  </span>
                  <button
                    onClick={refreshHardwareAndPermissions}
                    disabled={isLoadingHw}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoadingHw ? 'animate-spin' : ''}`} />
                    <span>{t.scanHardwareBtn}</span>
                  </button>
                </div>
              </div>

              {/* Live Status Message Banner */}
              {hwStatusMessage && (
                <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-xl text-xs text-emerald-300 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{hwStatusMessage}</span>
                </div>
              )}

              {/* Live Native Direct AudioTrack Bypass, Bluetooth Codec & USB DAC Status */}
              {(() => {
                const nativeDirect = audioEngine.getNativeDirectStatus();
                const isWinExe = NativeBridge.isWindowsExe();
                const bt = hardwareInfo?.activeBluetooth;
                const usb = hardwareInfo?.activeUsbDac;
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Active Bluetooth Live Codec Card */}
                    <div className="bg-[#17171a] p-4 rounded-2xl border border-blue-500/30 flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Radio className="w-4 h-4 text-blue-400" />
                          <span className="text-xs font-bold text-neutral-100">
                            {t.btLiveCodecTitle}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                            bt?.connected
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                          }`}
                        >
                          {bt?.connected ? bt.codecName : t.notConnectedBadge}
                        </span>
                      </div>

                      {bt?.connected ? (
                        <div className="text-[11px] font-mono text-neutral-300 bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex flex-col gap-1">
                          <div className="flex justify-between">
                            <span className="text-neutral-500">{t.headphonesLabel}:</span>
                            <span className="text-neutral-100 font-bold truncate max-w-[180px]">{bt.deviceName}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">{t.activeCodecLabel}:</span>
                            <span className="text-blue-400 font-bold">
                              {isWinExe
                                ? bt.codecVerified
                                  ? `${bt.codecName} (${t.autoDetectedLabel})`
                                  : `${bt.codecName} (Windows A2DP)`
                                : bt.codecVerified
                                  ? bt.codecName
                                  : `${bt.codecName} (${t.unverifiedLabel})`}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">{t.resolutionLabel}:</span>
                            <span className="text-cyan-400 font-bold">
                              {bt.sampleRateHz > 0 ? `${(bt.sampleRateHz / 1000).toFixed(1)} kHz` : '—'} /{' '}
                              {bt.bitsPerSample > 0
                                ? `${bt.bitsPerSample}-Bit`
                                : isWinExe
                                  ? `${hardwareInfo?.activeWinBitsPerSample || 32}-Bit WASAPI`
                                  : permissionStatus.bluetoothGranted === false
                                    ? t.btPermissionRequired
                                    : bt.privilegedBlocked || /securityexception|privileged/i.test(`${bt.diagnosticNote || ''} ${bt.bitrateLabel || ''}`)
                                      ? t.systemProtectedA2dp
                                      : bt.diagnosticNote || t.btSysProtected}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">{t.bitrateStatusLabel}:</span>
                            <span className="text-amber-400 text-right">
                              {isWinExe
                                ? bt.bitrateLabel || 'Windows WASAPI BthA2dp'
                                : bt.bitrateLabel && !/securityexception/i.test(bt.bitrateLabel)
                                  ? bt.bitrateLabel
                                  : t.btDevPrivacyNote}
                            </span>
                          </div>
                          {permissionStatus.bluetoothGranted === false && NativeBridge.isNativeApk() && (
                            <button
                              type="button"
                              onClick={handleRequestBluetoothPermission}
                              className="mt-2 w-full py-2 px-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-sans font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                            >
                              <Bluetooth className="w-3.5 h-3.5" />
                              <span>{t.btPermGrantBtn}</span>
                            </button>
                          )}
                          <p className="text-[10px] font-sans text-neutral-400 mt-1.5 pt-1.5 border-t border-neutral-800/80 leading-relaxed">
                            {isWinExe ? t.winBtA2dpNote : t.androidBtSecurityNote}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          {t.btDisconnectedDesc}
                        </p>
                      )}
                    </div>

                    {/* Active USB DAC & Native Direct AudioTrack Bypass Card */}
                    <div className="bg-[#17171a] p-4 rounded-2xl border border-emerald-500/30 flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Usb className="w-4 h-4 text-emerald-400" />
                          <span className="text-xs font-bold text-neutral-100">
                            {t.usbBypassCardTitle}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                            (nativeDirect?.active && nativeDirect.isDirectBypassActive) ||
                            (isWinExe && audioEngine.isWinNativePlaying)
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : usb?.connected
                              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                              : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                          }`}
                        >
                          {nativeDirect?.active && nativeDirect.isDirectBypassActive
                            ? 'DIRECT BYPASS'
                            : isWinExe && audioEngine.isWinNativePlaying
                            ? t.winNativeActive
                            : usb?.connected
                            ? t.usbDacConnected
                            : isWinExe
                            ? t.wasapiAuto
                            : dacConfig.hardwareBypassEnabled
                            ? t.bypassReadyApk
                            : t.standardMixer}
                        </span>
                      </div>

                      <div className="text-[11px] font-mono text-neutral-300 bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex flex-col gap-1">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">USB DAC:</span>
                          <span className={usb?.connected ? 'text-emerald-400 font-bold' : 'text-neutral-400'}>
                            {usb?.connected ? usb.deviceName : t.noUsbDac}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">{t.activeOutputEngineLabel}:</span>
                          <span className="text-amber-400 font-bold">
                            {nativeDirect?.active
                              ? `Native AudioTrack (${(nativeDirect.sampleRate / 1000).toFixed(1)}kHz / ${
                                  nativeDirect.pcmEncodingLabel ||
                                  `${nativeDirect.pcmBits}-Bit${nativeDirect.pcmBits === 32 ? ' Float' : ' PCM'}`
                                })`
                              : isWinExe && audioEngine.isWinNativePlaying
                                ? 'Windows Native (Media Foundation)'
                                : isWinExe
                                  ? `WASAPI (${((hardwareInfo?.nativeSampleRateHz || hardwareSampleRate) / 1000).toFixed(1)}kHz / ${hardwareInfo?.activeWinBitsPerSample || 32}-Bit${hardwareInfo?.activeWinIsFloat ? ' Float' : ''})`
                                  : `WebAudio 32-Bit Float DSP (${dacConfig.bitDepth}-Bit)`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">{t.routingLabel}:</span>
                          <span className="text-cyan-400 truncate max-w-[180px]">
                            {nativeDirect?.activeDeviceName ||
                              (isWinExe ? hardwareInfo?.activeWinDefaultName : undefined) ||
                              (usb?.connected ? usb.deviceName : t.autoHwSelect)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Cihaza Özel Ses Profilleri (Bluetooth / Araç Kiti / USB / Kablolu) */}
              {deviceProfileState &&
                onSaveDeviceProfile &&
                onAutoSwitchDeviceProfile &&
                onDeleteDeviceProfile && (
                  <DeviceAudioProfilesPanel
                    state={deviceProfileState}
                    onSave={onSaveDeviceProfile}
                    onAutoSwitchChange={onAutoSwitchDeviceProfile}
                    onDelete={onDeleteDeviceProfile}
                    onApplyProfile={onApplySavedDeviceProfile}
                    onRefreshDevices={() => {
                      onRefreshAudioDevices?.();
                      void refreshHardwareAndPermissions();
                    }}
                  />
                )}

              {/* Permissions & Quick Actions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Notification Permission Card */}
                <div className="bg-[#17171a] p-4 rounded-2xl border border-[#f2efeb]/15 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-neutral-100">{t.notifPermTitle}</div>
                        <div className="text-[11px] text-neutral-400">
                          {t.notifPermDesc}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                        permissionStatus.notificationsGranted
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}
                    >
                      {permissionStatus.notificationsGranted ? t.permGrantedBadge : t.permRequiredBadge}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {t.notifAndroidNote}
                  </p>

                  <button
                    onClick={handleRequestNotifPermission}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>{t.testNotifBtn}</span>
                  </button>
                </div>

                {/* Internal Storage Permission & Scan Card */}
                <div className="bg-[#17171a] p-4 rounded-2xl border border-[#f2efeb]/15 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                        <HardDrive className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-neutral-100">{t.storagePermTitle}</div>
                        <div className="text-[11px] text-neutral-400">
                          {t.storagePermDesc}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                        permissionStatus.storageGranted
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}
                    >
                      {permissionStatus.storageGranted ? t.permGrantedBadge : t.permRequiredBadge}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {t.storageReadNote}
                  </p>

                  <input
                    ref={settingsFileInputRef}
                    type="file"
                    accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.dsf,.dff,audio/*,video/mp4"
                    multiple
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0 && onAddFiles) {
                        onAddFiles(e.target.files);
                        e.target.value = '';
                        setHwStatusMessage(t.filesAddedMsg);
                      }
                    }}
                    className="hidden"
                  />

                  <div className="flex flex-wrap gap-2">
                    {NativeBridge.isNativeApk() && !permissionStatus.storageGranted && (
                      <button
                        onClick={async () => {
                          await NativeBridge.requestStoragePermission();
                          setPermissionStatus(NativeBridge.getPermissionStatus());
                        }}
                        className="px-3 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs border border-neutral-700"
                      >
                        {t.grantPermBtn}
                      </button>
                    )}
                    <button
                      onClick={handleRequestStorageAndScan}
                      disabled={isScanningInternalFromSettings}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                    >
                      <FolderSearch className="w-3.5 h-3.5" />
                      <span>
                        {isScanningInternalFromSettings
                          ? t.scanningFolderBtn
                          : NativeBridge.isWindowsExe()
                            ? t.scanWinMusicBtn
                            : t.scanInternalMusicBtn}
                      </span>
                    </button>
                    {onAddFiles && (
                      <button
                        type="button"
                        onClick={() => settingsFileInputRef.current?.click()}
                        className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        <span>{t.addFileBtn}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Background Uninterrupted Playback / Battery Optimization Card */}
              <div className="bg-[#17171a] p-4 rounded-2xl border border-amber-400/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-400/12 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-neutral-100">
                        Arka Plan Kesintisiz Çalışma İzni (Pil Optimizasyonunu Kapat)
                      </span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                          batteryOptIgnored
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-amber-400/15 text-amber-300 border-amber-400/30'
                        }`}
                      >
                        {NativeBridge.isNativeApk()
                          ? batteryOptIgnored
                            ? 'Muaf / Korumalı'
                            : 'Kısıtlı'
                          : 'Android APK'}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-relaxed mt-1">
                      Ekran kapalıyken şarkı geçişlerinde müzik durmasını ve bildirim kontrollerinin kilitlenmesini önlemek için uygulamayı pil optimizasyonundan muaf tutun.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (NativeBridge.isNativeApk()) {
                      NativeBridge.requestIgnoreBatteryOptimization();
                      window.setTimeout(() => {
                        setBatteryOptIgnored(NativeBridge.isBatteryOptimizationIgnored());
                      }, 800);
                    } else {
                      setHwStatusMessage(
                        'Pil optimizasyonunu kapatma ayarı yalnızca Android APK uygulamasında açılır.'
                      );
                    }
                  }}
                  className={`shrink-0 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    batteryOptIgnored
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25'
                      : 'bg-amber-400 hover:bg-amber-300 text-neutral-950'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{batteryOptIgnored ? 'İzin Aktif' : 'Optimizasyonu Kapat'}</span>
                </button>
              </div>

              {/* Hardware Telemetry Metrics Grid */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    {t.hwMetricsTitle}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {hardwareInfo?.supportsHiRes24Bit && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-400/15 text-amber-400 border border-amber-400/30 font-bold">
                        24-BIT HI-RES
                      </span>
                    )}
                    {hardwareInfo?.supportsDirectUsbDac && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                        USB DAC
                      </span>
                    )}
                    {hardwareInfo?.supportsBluetoothLdac && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30 font-bold">
                        BT A2DP / LDAC
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">{t.nativeRateMetric}</span>
                    <span className="text-sm sm:text-base font-bold text-cyan-400 mt-0.5 block">
                      {hardwareInfo
                        ? `${(hardwareInfo.nativeSampleRateHz / 1000).toFixed(1)} kHz`
                        : `${(hardwareSampleRate / 1000).toFixed(1)} kHz`}
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      {hardwareInfo?.nativeSampleRateHz || hardwareSampleRate} Hz
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">BUFFER SIZE</span>
                    <span className="text-sm sm:text-base font-bold text-amber-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.framesPerBuffer} Frame` : '192 Frame'}
                    </span>
                    <span className="text-[10px] text-neutral-500">AudioManager Buffer</span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">{t.hwLatencyMetric}</span>
                    <span className="text-sm sm:text-base font-bold text-emerald-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.estimatedLatencyMs} ms` : '4.0 ms'}
                    </span>
                    <span className="text-[10px] text-neutral-500">{t.outputPipelineLatency}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">{t.maxChannelMetric}</span>
                    <span className="text-sm sm:text-base font-bold text-purple-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.maxChannels} ch` : '2 ch'}
                    </span>
                    <span className="text-[10px] text-neutral-500">Stereo / Multi-Ch</span>
                  </div>
                </div>
              </div>

              {/* Detected Output Hardware Devices List */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-amber-400" />
                    {t.detectedOutputsTitle} ({hardwareInfo?.outputDevices.length || 0})
                  </span>
                  {!NativeBridge.isNativeApk() && (
                    <button
                      type="button"
                      onClick={async () => {
                        await audioEngine.refreshWindowsAudioOutput();
                        await refreshHardwareAndPermissions();
                        setHwStatusMessage(t.winAudioRestartedMsg);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[11px] font-bold border border-cyan-500/30 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{t.refreshEngineBtn}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2.5">
                  {hardwareInfo?.outputDevices.map((dev, idx) => {
                    const idStr = String(dev.id);
                    const isDesktopSelectable = !NativeBridge.isNativeApk();
                    const isActiveSink = isDesktopSelectable
                      ? audioEngine.selectedSinkId
                        ? audioEngine.selectedSinkId === idStr
                        : !!dev.isActive
                      : !!dev.isActive;
                    return (
                      <div
                        key={`${dev.id}-${idx}`}
                        onClick={
                          isDesktopSelectable
                            ? async () => {
                                const resolvedSink = idStr.startsWith('win-')
                                  ? (await NativeBridge.findMatchingChromiumSinkId(dev.name)) || ''
                                  : idStr;
                                await audioEngine.setOutputSinkId(resolvedSink);
                                await refreshHardwareAndPermissions();
                                setHwStatusMessage(`${t.audioRoutedToMsg} ${dev.name}`);
                              }
                            : undefined
                        }
                        className={`p-3.5 rounded-xl bg-neutral-950 border flex flex-col gap-2 transition-all ${
                          isDesktopSelectable ? 'cursor-pointer hover:border-cyan-500/50' : ''
                        } ${
                          isActiveSink ? 'border-emerald-500/60 ring-1 ring-emerald-500/20' : 'border-neutral-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Speaker className={`w-4 h-4 shrink-0 ${isActiveSink ? 'text-emerald-400' : 'text-cyan-400'}`} />
                            <span className="text-xs font-bold text-neutral-100 truncate">{dev.name}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isActiveSink && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                                {t.activeOutputBadge}
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-900 text-amber-400 border border-neutral-800">
                              {dev.type}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className="text-neutral-500">{t.supportedRatesLabel}:</span>
                          {dev.sampleRates.length > 0 ? (
                            dev.sampleRates.map((sr) => (
                              <span
                                key={sr}
                                className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
                              >
                                {sr >= 1000 ? `${sr / 1000}kHz` : `${sr}Hz`}
                              </span>
                            ))
                          ) : (
                            <span className="text-neutral-400">Standard (48kHz)</span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className="text-neutral-500">{t.audioFormatsLabel}:</span>
                          {dev.encodings.length > 0 ? (
                            dev.encodings.map((enc) => (
                              <span
                                key={enc}
                                className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20"
                              >
                                {enc}
                              </span>
                            ))
                          ) : (
                            <span className="text-neutral-400">PCM 16 / 24 / 32-Bit</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 4. EKOLAYZER & PREAMP */}
          {/* ========================================================= */}
          {activeTab === 'equalizer' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Preamp & Limiter Ribbon */}
              <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-neutral-200">{t.preAmpLabel}</span>
                    <span className="text-xs font-mono text-amber-400 font-bold">
                      {preAmpDb >= 0 ? `+${preAmpDb}` : preAmpDb} dB
                    </span>
                  </div>
                  {onPreAmpChange && (
                    <input
                      type="range"
                      min={-6}
                      max={6}
                      step={0.5}
                      value={preAmpDb}
                      onChange={(e) => onPreAmpChange(Number(e.target.value))}
                      className="w-32 accent-amber-400"
                    />
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-neutral-300">{t.limiterLabel}</span>
                    {onLimiterToggle && (
                      <button
                        onClick={onLimiterToggle}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          limiterEnabled
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                        }`}
                      >
                        {limiterEnabled ? t.activeShort : t.offShort}
                      </button>
                    )}
                  </div>
                  {onResetEq && (
                    <button
                      onClick={onResetEq}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.resetLabel}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 10-Band EQ Sliders */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-4">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  {t.eq10BandTitle}
                </span>

                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 items-end pt-2">
                  {eqBands.map((band, idx) => (
                    <div key={band.frequency} className="flex flex-col items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-amber-400">
                        {band.gain >= 0 ? `+${band.gain}` : band.gain}
                      </span>
                      <div className="h-32 sm:h-40 flex items-center justify-center">
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={band.gain}
                          onChange={(e) => onBandChange && onBandChange(idx, Number(e.target.value))}
                          className="h-28 sm:h-36 -rotate-90 accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400 text-center">
                        {band.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* EQ Presets */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  {t.eqPresetsTitle}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EQ_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => onApplyPreset && onApplyPreset(preset.id)}
                      className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-semibold text-neutral-200 hover:border-amber-400/50 hover:text-amber-400 text-center transition-colors"
                    >
                      {getEqPresetLabel(preset.id, preset.name)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Parametric Equalizer (PEQ) & AutoEQ Headphone Profiles */}
              <div className="pt-2">
                <ParametricEqPanel
                  config={parametricEqConfig || audioEngine.parametricEqConfig}
                  onConfigChange={(cfg) => onParametricEqChange && onParametricEqChange(cfg)}
                  onApplyProfile={(pid) => onApplyHeadphoneProfile && onApplyHeadphoneProfile(pid)}
                  onImportTxt={(txt) => (onImportAutoEqTxt ? onImportAutoEqTxt(txt) : false)}
                  onUpdateBand={(idx, patch) => onUpdateParametricBand && onUpdateParametricBand(idx, patch)}
                  onAddBand={() => onAddParametricBand && onAddParametricBand()}
                  onRemoveBand={(idx) => onRemoveParametricBand && onRemoveParametricBand(idx)}
                />
              </div>

              {/* Oda Akustiği & Binaural Crossfeed */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-amber-500/25 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100">
                      Oda Akustiği &amp; Crossfeed (Kulaklık Sahne Genişletici)
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      0.3 ms gecikme · 700 Hz alçak geçiren filtre · cihaz profiliyle kaydedilir
                    </p>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-amber-400 shrink-0">
                    {CROSSFEED_PRESETS[activeCrossfeedMode].label}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['off', 'light', 'bs2b', 'studio'] as CrossfeedMode[]).map((modeId) => {
                    const preset = CROSSFEED_PRESETS[modeId];
                    const active = activeCrossfeedMode === modeId;
                    return (
                      <button
                        key={modeId}
                        type="button"
                        onClick={() =>
                          onBinauralConfigChange({
                            crossfeedMode: modeId,
                            crossfeedEnabled: modeId !== 'off',
                            crossfeedLevel: preset.levelPercent,
                          })
                        }
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-0.5 ${
                          active
                            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-neutral-950 border-amber-300 shadow-sm shadow-amber-500/20'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-amber-500/40'
                        }`}
                      >
                        <span className="text-xs font-bold">{preset.label}</span>
                        <span
                          className={`text-[10px] font-mono ${
                            active ? 'text-neutral-950/75 font-semibold' : 'text-neutral-500'
                          }`}
                        >
                          {modeId === 'off' ? 'Baypas' : `${preset.cutoffHz} Hz · ${preset.delayMs} ms`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'off', label: 'Doğal (Kapalı)' },
                      { id: 'studio', label: 'Stüdyo Odası' },
                      { id: 'car', label: 'Araç İçi Kabin' },
                      { id: 'hall', label: 'Konser Salonu' },
                    ] as Array<{ id: AcousticRoomPreset; label: string }>
                  ).map((preset) => {
                    const active = binauralConfig.roomPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onBinauralConfigChange({ roomPreset: preset.id })}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-500 text-neutral-950 border-emerald-400'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-emerald-500/40'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cihaza Özel Ses Profilleri */}
              {deviceProfileState &&
                onSaveDeviceProfile &&
                onAutoSwitchDeviceProfile &&
                onDeleteDeviceProfile && (
                  <DeviceAudioProfilesPanel
                    state={deviceProfileState}
                    onSave={onSaveDeviceProfile}
                    onAutoSwitchChange={onAutoSwitchDeviceProfile}
                    onDelete={onDeleteDeviceProfile}
                    onApplyProfile={onApplySavedDeviceProfile}
                    onRefreshDevices={onRefreshAudioDevices}
                  />
                )}
            </div>
          )}

          {/* ========================================================= */}
          {/* 5. TRANSITIONS & GAPLESS */}
          {/* ========================================================= */}
          {activeTab === 'transitions' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              <div className="bg-[#17171a] p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100 flex items-center gap-2">
                      {t.gaplessHeroTitle}
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {t.gaplessHeroDesc}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">{t.bufferAheadTitle}</div>
                      <div className="text-[10px] text-neutral-400">{t.bufferAheadDesc}</div>
                    </div>
                    <button
                      onClick={() =>
                        onTransitionConfigChange({
                          bufferAheadEnabled: !transitionConfig.bufferAheadEnabled,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        transitionConfig.bufferAheadEnabled
                          ? 'bg-emerald-500 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {transitionConfig.bufferAheadEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">{t.crossfadeTitle}</div>
                      <div className="text-[10px] text-neutral-400">{t.crossfadeDesc}</div>
                    </div>
                    <button
                      onClick={() =>
                        onTransitionConfigChange({
                          crossfadeEnabled: !transitionConfig.crossfadeEnabled,
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        transitionConfig.crossfadeEnabled
                          ? 'bg-amber-400 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {transitionConfig.crossfadeEnabled ? t.activeShort : t.offShort}
                    </button>
                  </div>
                </div>

                {/* Crossfade Duration Slider */}
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col gap-3">
                  <div className="flex justify-between items-center text-xs font-mono">
                    <span className="font-semibold text-neutral-300">{t.crossfadeDurLabel}:</span>
                    <span className="font-bold text-amber-400 text-sm">
                      {transitionConfig.crossfadeDuration === 0
                        ? '0s (Gapless)'
                        : `${transitionConfig.crossfadeDuration.toFixed(1)}s`}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={0.5}
                    value={transitionConfig.crossfadeDuration}
                    onChange={(e) =>
                      onTransitionConfigChange({
                        crossfadeDuration: Number(e.target.value),
                        crossfadeEnabled: Number(e.target.value) > 0,
                      })
                    }
                    className="w-full accent-amber-400"
                  />

                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {[
                      { dur: 0, label: '0s', desc: 'Gapless' },
                      { dur: 1.5, label: '1.5s', desc: 'Soft' },
                      { dur: 3.0, label: '3.0s', desc: t.durStudio },
                      { dur: 5.0, label: '5.0s', desc: t.durClub },
                      { dur: 8.0, label: '8.0s', desc: t.durWide },
                    ].map((preset) => (
                      <button
                        key={preset.dur}
                        onClick={() =>
                          onTransitionConfigChange({
                            crossfadeDuration: preset.dur,
                            crossfadeEnabled: preset.dur > 0,
                          })
                        }
                        className={`py-1.5 px-2 rounded-lg text-center border transition-all ${
                          transitionConfig.crossfadeDuration === preset.dur
                            ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold'
                            : 'bg-neutral-900 border-neutral-800 text-neutral-400'
                        }`}
                      >
                        <div className="text-[11px] font-bold font-mono">{preset.label}</div>
                        <div className="text-[9px] opacity-75">{preset.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Akıllı DJ Geçişi (Smart DJ Auto-Mix) Kartı */}
              {(() => {
                const smartDj = audioEngine.getSmartDjStatus();
                const smartEnabled = Boolean(transitionConfig.smartDjEnabled);
                const tempoSyncEnabled = Boolean(transitionConfig.tempoSyncEnabled ?? true);
                const activeBars = transitionConfig.djCrossfadeBars === 8 || transitionConfig.djCrossfadeBars === 16 ? transitionConfig.djCrossfadeBars : 4;
                const activeBpm = smartDj.currentBpm;

                return (
                  <div className="bg-[#17171a] p-5 rounded-2xl border border-amber-500/30 flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                          <Disc3 className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-neutral-100">
                            Akıllı DJ Geçişi (Smart DJ Auto-Mix)
                          </h3>
                          <p className="text-xs text-neutral-400 mt-0.5">
                            Parçanın bas vuruşlarından BPM ölçer, bitişte tam bar ölçüsüne oturan ritmik geçiş yapar.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-amber-300 shrink-0">
                        <Activity className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {activeBpm
                            ? `${activeBpm} BPM`
                            : smartDj.isAnalyzingBpm
                              ? 'BPM Analiz Ediliyor...'
                              : 'BPM Bekleniyor'}
                        </span>
                      </div>
                    </div>

                    {/* Live Smart DJ Telemetry Strip */}
                    <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs">
                      <div>
                        <div className="text-[10px] text-neutral-500">Aktif Parça</div>
                        <div className="font-mono font-bold tabular-nums text-neutral-100 mt-0.5">
                          {activeBpm ? `${activeBpm} BPM` : smartDj.isAnalyzingBpm ? 'Analiz...' : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500">Sıradaki Parça</div>
                        <div className="font-mono font-bold tabular-nums text-cyan-300 mt-0.5">
                          {smartDj.nextBpm ? `${smartDj.nextBpm} BPM` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-neutral-500">Hesaplanan Geçiş</div>
                        <div className="font-mono font-bold tabular-nums text-amber-400 mt-0.5">
                          {smartEnabled && transitionConfig.crossfadeEnabled
                            ? `${smartDj.smartCrossfadeSeconds.toFixed(1)}s (${activeBars} Bar)`
                            : `${transitionConfig.crossfadeDuration.toFixed(1)}s (Manuel)`}
                        </div>
                      </div>
                    </div>

                    {/* Ritmik DJ Crossfade & Tempo Eşitleme (±%8) Toggles */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">Ritmik DJ Crossfade</div>
                          <div className="text-[10px] text-neutral-400">
                            BPM hızına göre 4/8/16 bar otomatik geçiş süresi
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onTransitionConfigChange({
                              smartDjEnabled: !smartEnabled,
                              ...(!smartEnabled ? { crossfadeEnabled: true } : {}),
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                            smartEnabled
                              ? 'bg-amber-400 text-neutral-950'
                              : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                          }`}
                        >
                          {smartEnabled ? t.activeShort : t.offShort}
                        </button>
                      </div>

                      <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-neutral-200">Tempo Eşitleme (±%8)</div>
                          <div className="text-[10px] text-neutral-400">
                            {smartDj.nextSyncPreviewRatio
                              ? `Ön izleme: ${smartDj.nextSyncPreviewRatio > 1 ? '+' : ''}${((smartDj.nextSyncPreviewRatio - 1) * 100).toFixed(1)}% tempo ayarı`
                              : 'Yeni parçanın ritmini geçişte ±%8 hizalar'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onTransitionConfigChange({
                              tempoSyncEnabled: !tempoSyncEnabled,
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                            tempoSyncEnabled && smartEnabled
                              ? 'bg-emerald-500 text-neutral-950'
                              : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                          }`}
                        >
                          {tempoSyncEnabled ? t.activeShort : t.offShort}
                        </button>
                      </div>
                    </div>

                    {/* Geçiş Uzunluğu (4, 8 veya 16 Bar) Seçici Butonlar */}
                    <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-300">Geçiş Uzunluğu (Bar Ölçüsü)</span>
                        <span className="font-mono text-amber-400 font-bold tabular-nums">
                          {activeBars} Bar · 4/4 Ritim
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {([4, 8, 16] as const).map((barCount) => {
                          const barSeconds = activeBpm
                            ? ((240 / activeBpm) * barCount).toFixed(1)
                            : ((240 / 120) * barCount).toFixed(1);
                          const isSelected = activeBars === barCount;
                          return (
                            <button
                              key={barCount}
                              type="button"
                              onClick={() =>
                                onTransitionConfigChange({
                                  djCrossfadeBars: barCount,
                                  smartDjEnabled: true,
                                  crossfadeEnabled: true,
                                })
                              }
                              className={`py-2 px-3 rounded-xl border text-center transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold shadow-sm'
                                  : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                              }`}
                            >
                              <div className="text-xs font-bold font-mono tabular-nums">
                                {barCount} Bar
                              </div>
                              <div className="text-[10px] opacity-80 font-mono tabular-nums">
                                {activeBpm ? `${barSeconds} sn` : `~${barSeconds} sn @120`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ========================================================= */}
          {/* 6. UYKU ZAMANLAYICISI & OLED GÜÇ TASARRUFU               */}
          {/* ========================================================= */}
          {activeTab === 'sleeptimer' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Hero Status & Live Countdown Card */}
              <div className="bg-gradient-to-br from-[#17171a] via-[#121214] to-[#17171a] p-5 sm:p-6 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-4 relative overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Moon className="w-6 h-6 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                        {t.sleepHeroTitle}
                      </h3>
                      <p className="text-xs text-neutral-400">
                        {t.sleepHeroDesc}
                      </p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div>
                    {sleepTimerConfig?.isActive ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-mono font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        {t.countdownActive}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-800 border border-neutral-700 text-neutral-400 text-xs font-mono font-medium">
                        <Clock className="w-3.5 h-3.5 text-neutral-500" />
                        {t.timerDisabled}
                      </span>
                    )}
                  </div>
                </div>

                {/* Big Digital Countdown Readout */}
                <div className="flex flex-col items-center justify-center py-4 bg-neutral-950/80 rounded-2xl border border-neutral-800/80">
                  <span className="text-[11px] font-mono uppercase tracking-widest text-neutral-400 mb-1">
                    {sleepTimerConfig?.isActive ? t.remainingToStop : t.selectedSleepDuration}
                  </span>
                  <div className="text-5xl sm:text-6xl font-extrabold font-mono tracking-tight text-amber-400 drop-shadow-md">
                    {sleepTimerConfig?.isActive
                      ? formatRemainingTime(sleepTimerConfig.remainingSeconds)
                      : `${selectedDurationMins}:00`}
                  </div>

                  {/* Progress Bar (when active) */}
                  {sleepTimerConfig?.isActive && (
                    <div className="w-full max-w-xs mt-3 px-4">
                      <div className="w-full h-2 rounded-full bg-neutral-900 border border-neutral-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-1000"
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(
                                100,
                                Math.round(
                                  (sleepTimerConfig.remainingSeconds /
                                    (sleepTimerConfig.totalSeconds || 1)) *
                                    100
                                )
                              )
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-neutral-500 mt-1">
                        <span>{t.sleepStartPrefix} {sleepTimerConfig.durationMinutes} {t.minutesShort}</span>
                        <span>
                          {Math.round(
                            (sleepTimerConfig.remainingSeconds /
                              (sleepTimerConfig.totalSeconds || 1)) *
                              100
                          )}
                          {t.sleepPercentLeft}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Quick Extension Buttons (when active) */}
                  {sleepTimerConfig?.isActive && (
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-4 px-2">
                      <button
                        onClick={() => onExtendSleepTimer && onExtendSleepTimer(5)}
                        className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors"
                      >
                        {t.add5Min}
                      </button>
                      <button
                        onClick={() => onExtendSleepTimer && onExtendSleepTimer(15)}
                        className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold border border-neutral-700 transition-colors"
                      >
                        {t.add15Min}
                      </button>
                      <button
                        onClick={() => onCancelSleepTimer && onCancelSleepTimer()}
                        className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-semibold border border-red-500/40 transition-colors"
                      >
                        {t.cancelTimer}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Duration Preset Buttons */}
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  {t.quickPresetsTitle}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { mins: 5, label: `5 ${t.minutesShort}`, desc: t.sleepPreset5 },
                    { mins: 10, label: `10 ${t.minutesShort}`, desc: t.sleepPreset10 },
                    { mins: 15, label: `15 ${t.minutesShort}`, desc: t.sleepPreset15 },
                    { mins: 30, label: `30 ${t.minutesShort}`, desc: t.sleepPreset30 },
                    { mins: 45, label: `45 ${t.minutesShort}`, desc: t.sleepPreset45 },
                    { mins: 60, label: `60 ${t.minutesShort}`, desc: t.sleepPreset60 },
                    { mins: 90, label: `90 ${t.minutesShort}`, desc: t.sleepPreset90 },
                    { mins: 120, label: `120 ${t.minutesShort}`, desc: t.sleepPreset120 },
                  ].map((preset) => {
                    const isSelected = selectedDurationMins === preset.mins;
                    return (
                      <button
                        key={preset.mins}
                        onClick={() => {
                          setSelectedDurationMins(preset.mins);
                          if (sleepTimerConfig?.isActive && onStartSleepTimer) {
                            onStartSleepTimer(preset.mins);
                          }
                        }}
                        className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                          isSelected
                            ? 'bg-amber-400 text-neutral-950 border-amber-400 font-bold shadow-md shadow-amber-500/20'
                            : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                        }`}
                      >
                        <span className="text-sm font-bold font-mono">{preset.label}</span>
                        <span
                          className={`text-[10px] mt-0.5 ${
                            isSelected ? 'text-neutral-900/80 font-medium' : 'text-neutral-500'
                          }`}
                        >
                          {preset.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Minutes Slider & Stepper */}
              <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    {t.customMinutesTitle}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedDurationMins((m) => Math.max(1, m - 5))}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs hover:bg-neutral-800"
                    >
                      -5 {t.minutesShort}
                    </button>
                    <span className="text-sm font-mono font-bold text-amber-400 px-2 min-w-[70px] text-center">
                      {selectedDurationMins} {t.minutesShort}
                    </span>
                    <button
                      onClick={() => setSelectedDurationMins((m) => Math.min(240, m + 5))}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs hover:bg-neutral-800"
                    >
                      +5 {t.minutesShort}
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min="1"
                  max="240"
                  step="1"
                  value={selectedDurationMins}
                  onChange={(e) => setSelectedDurationMins(parseInt(e.target.value, 10))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-neutral-500">
                  <span>1 {t.minutesShort}</span>
                  <span>60 {t.minutesShort} (1h)</span>
                  <span>120 {t.minutesShort} (2h)</span>
                  <span>240 {t.minutesShort} (4h)</span>
                </div>
              </div>

              {/* Smart Power & Audio Toggles */}
              <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-3.5">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  {t.automationPowerTitle}
                </span>

                {/* Toggle 1: Power Saving Mode on Complete */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      {t.powerSaveOptionTitle}
                    </span>
                    <span className="text-[11px] text-neutral-500 mt-0.5">
                      {t.powerSaveOptionDesc}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSleepTimerOptions &&
                      onUpdateSleepTimerOptions({
                        powerSaveOnComplete: !sleepTimerConfig?.powerSaveOnComplete,
                      })
                    }
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${
                      sleepTimerConfig?.powerSaveOnComplete ? 'bg-amber-400' : 'bg-neutral-800'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-neutral-950 transition-transform ${
                        sleepTimerConfig?.powerSaveOnComplete ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Toggle 2: Stop at End of Track */}
                <div className="flex items-start justify-between gap-3 border-t border-neutral-900 pt-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
                      <Disc3 className="w-3.5 h-3.5 text-cyan-400" />
                      {t.stopTrackEndOptionTitle}
                    </span>
                    <span className="text-[11px] text-neutral-500 mt-0.5">
                      {t.stopTrackEndOptionDesc}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSleepTimerOptions &&
                      onUpdateSleepTimerOptions({
                        stopOnTrackEnd: !sleepTimerConfig?.stopOnTrackEnd,
                      })
                    }
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${
                      sleepTimerConfig?.stopOnTrackEnd ? 'bg-amber-400' : 'bg-neutral-800'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-neutral-950 transition-transform ${
                        sleepTimerConfig?.stopOnTrackEnd ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Toggle 3: Fade Out Volume */}
                <div className="flex items-start justify-between gap-3 border-t border-neutral-900 pt-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      {t.fadeOutOptionTitle}
                    </span>
                    <span className="text-[11px] text-neutral-500 mt-0.5">
                      {t.fadeOutOptionDesc}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      onUpdateSleepTimerOptions &&
                      onUpdateSleepTimerOptions({
                        fadeOut: !sleepTimerConfig?.fadeOut,
                      })
                    }
                    className={`w-12 h-6 rounded-full transition-colors relative shrink-0 ${
                      sleepTimerConfig?.fadeOut ? 'bg-amber-400' : 'bg-neutral-800'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-neutral-950 transition-transform ${
                        sleepTimerConfig?.fadeOut ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Main Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                {!sleepTimerConfig?.isActive ? (
                  <button
                    onClick={() => {
                      if (onStartSleepTimer) {
                        onStartSleepTimer(selectedDurationMins);
                      }
                    }}
                    className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-sm transition-all shadow-lg shadow-amber-500/20"
                  >
                    <Moon className="w-4 h-4" />
                    <span>{t.startTimerBtn} ({selectedDurationMins}m)</span>
                  </button>
                ) : (
                  <button
                    onClick={() => onCancelSleepTimer && onCancelSleepTimer()}
                    className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 font-bold text-sm transition-all"
                  >
                    <X className="w-4 h-4" />
                    <span>{t.stopResetTimerBtn}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    onClose();
                    if (onTriggerPowerSavingNow) {
                      onTriggerPowerSavingNow();
                    }
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-5 rounded-2xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-neutral-100 font-semibold text-xs transition-colors"
                >
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>{t.powerSaveNowBtn}</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 7. GÖRÜNÜM & 24-BIT RGB EKRAN KALİBRASYONU */}
          {/* ========================================================= */}
          {activeTab === 'theme_rgb' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Uygulama Dili Seçici (Tüm Diller - Türkçe Dahil) */}
              <div className="bg-neutral-950/80 p-4 sm:p-5 rounded-2xl border border-neutral-800 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                      <Globe className="w-4 h-4 text-amber-400" />
                      {t.languageSectionTitle}
                    </span>
                    <span className="text-[11px] text-neutral-400 mt-0.5">
                      {t.languageSectionDesc}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-amber-400 font-semibold bg-amber-400/10 border border-amber-400/30 px-2.5 py-1 rounded-lg">
                    {t.languageActiveBadge}: {languageInfo.flag} {languageInfo.nativeName}
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder="Türkçe, English, Deutsch, العربية, 日本語, Español..."
                    className="w-full bg-neutral-900 border border-neutral-800 rounded-xl pl-8 pr-8 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/60"
                  />
                  {langSearch && (
                    <button
                      type="button"
                      onClick={() => setLangSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
                  {SUPPORTED_LANGUAGES.filter((opt) => {
                    const q = langSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      opt.nativeName.toLowerCase().includes(q) ||
                      opt.englishName.toLowerCase().includes(q) ||
                      opt.code.toLowerCase().includes(q)
                    );
                  }).map((opt) => {
                    const isSelected = language === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setLanguage(opt.code)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400/15 border-amber-400 ring-1 ring-amber-400/40'
                            : 'bg-neutral-900/70 border-neutral-800 hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-base leading-none shrink-0">{opt.flag}</span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold text-neutral-100 truncate">
                              {opt.nativeName}
                            </span>
                            <span className="text-[10px] text-neutral-400 truncate">
                              {opt.englishName}
                            </span>
                          </div>
                        </div>
                        {isSelected ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <span className="text-[9px] font-mono uppercase text-neutral-500 shrink-0">
                            {opt.code}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* App Design Style (5 Skins) */}
              {onSelectDesignSkin && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      {t.skinStyleSectionTitle}
                    </span>
                    <span className="text-xs font-mono text-amber-400 font-semibold">
                      {getLocalizedDesignPreset(designSkin, t).name}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {APP_DESIGN_PRESETS.map((preset) => {
                      const isSelected = designSkin === preset.id;
                      const previewBg = colorMode === 'dark' ? preset.previewDarkBg : preset.previewLightBg;
                      const previewCard = colorMode === 'dark' ? preset.previewDarkCard : preset.previewLightCard;
                      const localizedPreset = getLocalizedDesignPreset(preset.id, t);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onSelectDesignSkin(preset.id, true)}
                          className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-[#17171a] border-amber-400 ring-1 ring-amber-400/40 shadow-lg'
                              : 'bg-neutral-950 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          <div
                            className="w-12 h-15 rounded-xl border border-white/15 p-1 flex flex-col justify-between shrink-0 relative overflow-hidden"
                            style={{ background: previewBg }}
                          >
                            <div
                              className={`w-6 h-6 mx-auto rounded-full border flex items-center justify-center ${
                                preset.id === 'walkman_reference' || preset.id === 'vinyl_hi_fi'
                                  ? 'border-amber-300/60'
                                  : 'border-white/20'
                              }`}
                              style={{ background: previewCard }}
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: preset.previewAccent }}
                              />
                            </div>
                            <div
                              className={`w-full px-1 py-0.5 flex items-center justify-center gap-0.5 ${
                                preset.id === 'pure_oled'
                                  ? ''
                                  : 'rounded bg-black/30 border border-white/10'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
                              <span
                                className={`h-2 ${
                                  preset.id === 'bento_spatial'
                                    ? 'w-3.5 rounded-full'
                                    : preset.id === 'vinyl_hi_fi' || preset.id === 'cyber_prism'
                                      ? 'w-2 rounded-[2px]'
                                      : 'w-2 rounded-full'
                                }`}
                                style={{ backgroundColor: preset.previewAccent }}
                              />
                              <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-neutral-100 truncate">
                                {localizedPreset.name}
                              </span>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[10px] text-neutral-400 line-clamp-2 mt-0.5">
                              {localizedPreset.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {onToggleCoverAuraSync && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-100">
                          {t.coverAuraSyncTitle}
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {t.coverAuraSyncDesc}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleCoverAuraSync(!coverAuraSync)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          coverAuraSync
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {coverAuraSync ? t.activeLabel : t.offShort}
                      </button>
                    </div>
                  )}

                  {onToggleCdSpin && (
                    <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-neutral-100 flex items-center gap-1.5">
                          <Disc3 className={`w-3.5 h-3.5 text-amber-400 ${cdSpinEnabled ? 'animate-spin [animation-duration:6s]' : ''}`} />
                          <span>{t.cdSpinTitle}</span>
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          {t.cdSpinDesc}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleCdSpin(!cdSpinEnabled)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                          cdSpinEnabled
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {cdSpinEnabled ? t.activeLabel : t.offShort}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Görünüm Modu: Karanlık / Aydınlık Tema Seçici */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    {colorMode === 'dark' ? (
                      <Moon className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    {t.appearanceModeTitle}
                  </span>
                  <span className="text-xs font-mono text-amber-400 font-semibold">
                    {colorMode === 'dark' ? t.darkActive : t.lightActive}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => onChangeColorMode('dark')}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      colorMode === 'dark'
                        ? 'bg-[#17171a] border-amber-400 ring-1 ring-amber-400/40 shadow-lg'
                        : 'bg-neutral-950 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div data-oled-dark="true" className="w-10 h-10 rounded-xl bg-[#111113] border border-neutral-700 flex items-center justify-center shrink-0">
                        <Moon className="w-5 h-5 text-amber-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-neutral-100">{t.darkTheme}</span>
                        <span className="text-[11px] text-neutral-400">
                          {t.darkThemeDesc}
                        </span>
                      </div>
                    </div>
                    {colorMode === 'dark' && (
                      <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                    )}
                  </button>

                  <button
                    onClick={() => onChangeColorMode('light')}
                    className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      colorMode === 'light'
                        ? 'bg-[#17171a] border-amber-400 ring-1 ring-amber-400/40 shadow-lg'
                        : 'bg-neutral-950 border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#f3f4f6] border border-neutral-600 flex items-center justify-center shrink-0">
                        <Sun className="w-5 h-5 text-[#d97706]" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-neutral-100">{t.lightTheme}</span>
                        <span className="text-[11px] text-neutral-400">
                          {t.lightThemeDesc}
                        </span>
                      </div>
                    </div>
                    {colorMode === 'light' && (
                      <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {/* 24-Bit RGB TrueColor Monitor Calibration Hero Card */}
              <div className="bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900 p-5 rounded-2xl border border-[#f2efeb]/20 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#ff2a5f]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#00ff66]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[#0099ff]" />
                    </span>
                    <h3 className="text-sm font-bold text-[#f2efeb]">
                      {t.rgbHeroTitle}
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 border border-emerald-500/30 font-bold">
                    {t.rgbActiveColorsBadge}
                  </span>
                </div>
                <p className="text-xs text-neutral-400">
                  {t.rgbDesc}
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[10px]">
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">{t.rgbRedChannel}</span>
                    <span className="text-[#ff4d6d] font-bold">8-Bit (0-255)</span>
                  </div>
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">{t.rgbGreenChannel}</span>
                    <span className="text-[#2ec4b6] font-bold">8-Bit (0-255)</span>
                  </div>
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">{t.rgbBlueChannel}</span>
                    <span className="text-[#3a86ff] font-bold">8-Bit (0-255)</span>
                  </div>
                </div>
              </div>

              {/* Themes Grid */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Palette className="w-3.5 h-3.5 text-amber-400" />
                    {t.themeAccentTitle}
                  </span>
                  <span className="text-xs font-mono text-amber-400 font-semibold">
                    {t.activeLabel}: {getLocalizedThemeName(currentThemeObj.id, t)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {APP_THEMES.map((theme) => {
                    const isSelected = currentTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        onClick={() => onSelectTheme(theme.id)}
                        className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 relative overflow-hidden ${
                          isSelected
                            ? 'bg-[#17171a] border-amber-400 text-amber-400 font-bold shadow-lg ring-1 ring-amber-400/40'
                            : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:border-neutral-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-4 h-4 rounded-full shadow-md"
                              style={{ backgroundColor: theme.primaryColor }}
                            />
                            <span className="text-xs font-bold text-neutral-100">
                              {getLocalizedThemeName(theme.id, t)}
                            </span>
                          </div>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />}
                        </div>

                        <div className="w-full h-2 rounded-full overflow-hidden bg-neutral-900 border border-neutral-800">
                          <div
                            className="h-full rounded-full"
                            style={{
                              backgroundColor: theme.primaryColor,
                              width: isSelected ? '100%' : '60%',
                            }}
                          />
                        </div>

                        <div className="text-[11px] font-mono text-neutral-400">
                          {t.rgbHexLabel}: {theme.primaryColor}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 7. SHARE & QR */}
          {/* ========================================================= */}
          {activeTab === 'share' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {onOpenMobileTest && (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-[#17171a] to-[#17171a] border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <PlaySquare className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-neutral-100">
                        {t.shareApkCardTitle}
                      </h3>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {t.shareApkCardDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMobileTest();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-md shadow-amber-500/20"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>{t.openApkPlayBtn}</span>
                  </button>
                </div>
              )}

              <div className="p-6 rounded-2xl bg-[#17171a] border border-amber-500/30 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100">{t.publicLinkTitle}</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {t.publicLinkDesc}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="AURA Hi RES QR"
                      className="w-36 h-36 rounded-xl border border-amber-400/30 p-1 bg-black"
                    />
                  )}
                  <div className="flex-1 flex flex-col gap-2 w-full">
                    <span className="text-[11px] font-mono text-neutral-400 break-all select-all bg-neutral-900 p-2.5 rounded border border-neutral-800">
                      {publicSharedUrl}
                    </span>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={handleCopyLink}
                        className="flex-1 btn-industrial px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedShare ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>{t.linkCopiedBtn}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>{t.copyLinkBtn}</span>
                          </>
                        )}
                      </button>
                      <a
                        href={`https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(publicSharedUrl)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 px-4 py-2.5 text-xs font-bold rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 flex items-center justify-center gap-2 transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>{t.buildApkBtn}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 8. ABOUT (HAKKINDA)                                       */}
          {/* ========================================================= */}
          {activeTab === 'about' && (
            <div className="flex flex-col gap-6 animate-in fade-in duration-150">
              {/* Brand Hero */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 pb-6 border-b border-[#f2efeb]/10">
                <img
                  src="/pwa-192x192.png"
                  alt={`${t.brandShort} ${t.brandSuffix}`}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#f2efeb]/15 shadow-lg shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-amber-400 tabular-nums">
                    v1.2.0 · app.aurasub.hiresplayer
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#f2efeb] tracking-tight mt-1">
                    {t.brandShort} {t.brandSuffix}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#f2efeb]/70 leading-relaxed mt-1.5 max-w-2xl">
                    {t.aboutAppSummary}
                  </p>
                </div>
              </div>

              {/* Core Audio & Media Architecture (Zero-pill clean spec grid) */}
              <div className="flex flex-col gap-3">
                <h4 className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-400">
                  {t.aboutCapabilitiesTitle}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 pt-1">
                  <div className="flex flex-col gap-1 pb-4 border-b border-[#f2efeb]/10">
                    <span className="text-sm font-semibold text-[#f2efeb]">
                      {t.aboutCapDspTitle}
                    </span>
                    <span className="text-xs text-neutral-400 leading-relaxed tabular-nums">
                      {t.aboutCapDspDesc}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pb-4 border-b border-[#f2efeb]/10">
                    <span className="text-sm font-semibold text-[#f2efeb]">
                      {t.aboutCapSubTitle}
                    </span>
                    <span className="text-xs text-neutral-400 leading-relaxed tabular-nums">
                      {t.aboutCapSubDesc}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pb-4 border-b border-[#f2efeb]/10">
                    <span className="text-sm font-semibold text-[#f2efeb]">
                      {t.aboutCapOutputTitle}
                    </span>
                    <span className="text-xs text-neutral-400 leading-relaxed tabular-nums">
                      {t.aboutCapOutputDesc}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pb-4 border-b border-[#f2efeb]/10">
                    <span className="text-sm font-semibold text-[#f2efeb]">
                      {t.aboutCapFormatsTitle}
                    </span>
                    <span className="text-xs text-neutral-400 leading-relaxed tabular-nums">
                      {t.aboutCapFormatsDesc}
                    </span>
                  </div>
                </div>
              </div>

              {/* Application & Developer Metadata */}
              <div className="flex flex-col gap-2">
                <h4 className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-400 mb-1">
                  {t.aboutInfoTitle}
                </h4>
                <div className="divide-y divide-[#f2efeb]/10 border-t border-b border-[#f2efeb]/10 text-xs sm:text-sm">
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutVersionLabel}</span>
                    <span className="font-mono font-semibold text-[#f2efeb] tabular-nums">
                      1.2.0
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutDeveloperLabel}</span>
                    <span className="font-semibold text-[#f2efeb]">Ozan Karahasan</span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutPackageIdLabel}</span>
                    <span className="font-mono text-[#f2efeb] select-all">
                      app.aurasub.hiresplayer
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutPlatformsLabel}</span>
                    <span className="text-[#f2efeb] text-right">
                      Web PWA · Android APK · Windows PC (.exe)
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutLanguagesLabel}</span>
                    <span className="font-mono font-semibold text-[#f2efeb] tabular-nums">
                      {SUPPORTED_LANGUAGES.length}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-400">{t.aboutContactLabel}</span>
                    <a
                      href="mailto:karahasanozan294@gmail.com"
                      className="font-mono text-amber-400 hover:underline break-all text-right"
                    >
                      karahasanozan294@gmail.com
                    </a>
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 text-xs font-semibold flex items-center gap-2 transition-colors"
                >
                  <Shield className="w-4 h-4 text-amber-400" />
                  <span>{t.aboutPrivacyBtn}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyDiagnostics}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 border border-neutral-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedDiagnostics ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>{t.aboutCopiedMsg}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-amber-400" />
                      <span>{t.aboutCopyInfoBtn}</span>
                    </>
                  )}
                </button>

                {onOpenMobileTest && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMobileTest();
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>{t.openApkPlayBtn}</span>
                  </button>
                )}
              </div>

              <p className="text-[11px] text-neutral-500 pt-2 border-t border-[#f2efeb]/10">
                {t.aboutCopyrightNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
