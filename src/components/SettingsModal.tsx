import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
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
} from '../types/audio';
import { APP_DESIGN_PRESETS, APP_THEMES } from '../utils/appDesigns';
import { audioEngine, EQ_PRESETS } from '../audio/audioEngine';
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
  | 'output'
  | 'hardware'
  | 'equalizer'
  | 'transitions'
  | 'sleeptimer'
  | 'theme_rgb'
  | 'share';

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
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  subConfig: SubwooferConfig;
  onSubConfigChange: (updates: Partial<SubwooferConfig>) => void;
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
  isFullscreen,
  onToggleFullscreen,
  subConfig,
  onSubConfigChange,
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
}) => {
  const { t, language, setLanguage, languageInfo } = useLanguage();
  const settingsFileInputRef = React.useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [langSearch, setLangSearch] = useState('');
  const [selectedDurationMins, setSelectedDurationMins] = useState<number>(() => {
    return sleepTimerConfig?.durationMinutes || 30;
  });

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

  useEffect(() => {
    if (isOpen && (activeTab === 'hardware' || activeTab === 'output')) {
      refreshHardwareAndPermissions();
      const onHwChanged = () => {
        refreshHardwareAndPermissions();
      };
      window.addEventListener('aurasub-hw-changed', onHwChanged);
      return () => {
        window.removeEventListener('aurasub-hw-changed', onHwChanged);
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

  const handleRequestNotifPermission = async () => {
    const granted = await NativeBridge.requestNotificationPermission();
    const updated = NativeBridge.getPermissionStatus();
    setPermissionStatus(updated);
    if (granted) {
      NativeBridge.showPlaybackNotification(
        'AURA Hi RES Bildirim Testi',
        'Hi-Res Ses Motoru Hazır',
        `${hardwareInfo?.nativeSampleRateHz || hardwareSampleRate} Hz · ${dacConfig.bitDepth}-Bit PCM`,
        true
      );
      setHwStatusMessage('Bildirim izni verildi ve durum çubuğuna test bildirimi gönderildi.');
    } else {
      setHwStatusMessage(
        'Bildirim izni henüz onaylanmadı. Telefon Ayarları > Uygulamalar > AURA Hi RES Müzik Çalar bölümünden de kontrol edebilirsiniz.'
      );
    }
  };

  const handleRequestBluetoothPermission = async () => {
    const granted = await NativeBridge.requestBluetoothPermission();
    await refreshHardwareAndPermissions();
    if (granted) {
      setHwStatusMessage('Yakındaki Cihazlar (Bluetooth) izni verildi. Canlı LDAC / LHDC / aptX bit derinliği ve örnekleme hızı okunuyor.');
    } else {
      setHwStatusMessage('Bluetooth codec okumak için Telefon Ayarları > Uygulamalar > AURA Hi RES > İzinler > Yakındaki cihazlar iznini etkinleştirin.');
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
            `Windows müzik klasöründen ${result.tracks.length} şarkı ve ${result.matchedLyricsCount} adet .LRC söz dosyası kütüphaneye eklendi!`
          );
        } else {
          setHwStatusMessage('Seçilen Windows klasöründe ses dosyası bulunamadı.');
        }
      } catch {
        setIsScanningInternalFromSettings(false);
        setHwStatusMessage('Windows klasörü taranırken hata oluştu.');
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
      setHwStatusMessage('Dahili depolama izni verilmediği için müzik taraması başlatılamadı.');
      return;
    }

    if (result.tracks.length > 0) {
      await MusicDatabase.saveTracks(result.tracks);
      if (onInternalTracksAdded) {
        onInternalTracksAdded(result.tracks);
      }
      setHwStatusMessage(
        `Telefon dahili depolamasından ${result.tracks.length} şarkı ve ${result.matchedLyricsCount} adet .LRC söz dosyası kütüphaneye eklendi!`
      );
    } else {
      setHwStatusMessage('Telefonun dahili depolamasında ses dosyası bulunamadı.');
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
    { rate: 44100, label: '44.1 kHz', sublabel: 'Red Book CD / Kayıpsız', badge: 'CD' },
    { rate: 48000, label: '48.0 kHz', sublabel: 'Stüdyo Prodüksiyon', badge: 'Standart' },
    { rate: 88200, label: '88.2 kHz', sublabel: '2x CD Katı Hi-Res', badge: '2x CD' },
    { rate: 96000, label: '96.0 kHz', sublabel: 'Stüdyo Master Hi-Res', badge: 'Hi-Res' },
    { rate: 176400, label: '176.4 kHz', sublabel: '4x CD Katı Ultra Master', badge: '4x CD' },
    { rate: 192000, label: '192.0 kHz', sublabel: 'Odyofil Ultra Master', badge: 'Ultra' },
    { rate: 384000, label: '384.0 kHz', sublabel: 'DXD Stüdyo Master', badge: 'DXD' },
    { rate: 748000, label: '748.0 kHz', sublabel: 'Ultra DAC DSD Rekonstrüksiyon', badge: 'DSD' },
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

  const currentThemeObj = APP_THEMES.find((t) => t.id === currentTheme) || APP_THEMES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#111113] border border-[#f2efeb]/20 rounded-2xl max-w-4xl w-full h-[90vh] max-h-[880px] shadow-2xl relative flex flex-col overflow-hidden text-[#f2efeb]">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#f2efeb]/15 bg-[#17171a]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Settings className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#f2efeb] flex items-center gap-2">
                {t.settingsTitle}
              </h2>
              <p className="text-[11px] text-[#f2efeb]/60">
                {t.settingsSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <input
              ref={settingsFileInputRef}
              type="file"
              accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,audio/*,video/mp4"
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
        </div>

        {/* Tab Body */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto flex flex-col gap-6">
          {/* ========================================================= */}
          {/* 1. SUBWOOFER BASS AYARLARI */}
          {/* ========================================================= */}
          {activeTab === 'subwoofer' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Master Power Card */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Waves className="w-4 h-4 text-amber-400" />
                    Subwoofer Alçak Geçiren Filtre Motoru
                  </h3>
                  <p className="text-xs text-[#f2efeb]/60 mt-0.5">
                    Linkwitz-Riley 24 dB/Oktav çift kademeli Butterworth kaskad biquad filtreleme.
                  </p>
                </div>
                <button
                  onClick={() => onSubConfigChange({ enabled: !subConfig.enabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    subConfig.enabled
                      ? 'bg-amber-400 text-neutral-950 shadow-md shadow-amber-500/20'
                      : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                  }`}
                >
                  {subConfig.enabled ? 'SUBWOOFER: AKTİF' : 'SUBWOOFER: KAPALI'}
                </button>
              </div>

              {/* Sliders Grid: Cutoff Hz & Gain dB */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cutoff Frequency Slider */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">Geçiş / Kesim Frekansı (Cutoff)</span>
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
                    <span className="font-semibold text-neutral-300">Subwoofer Güç Kazancı (Gain)</span>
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
                    <span>0 dB (Doğal)</span>
                    <span>+8 dB (Tavsiye)</span>
                    <span>+16 dB (Güçlü)</span>
                    <span>+24 dB (Maks)</span>
                  </div>
                </div>
              </div>

              {/* Resonance Q & Phase Invert */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Resonance Q Slider */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">Rezonans (Q-Faktörü / Eğim)</span>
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
                    <span>0.71 (Linkwitz-Riley Düz)</span>
                    <span>1.4 (Sıkı Vuruş)</span>
                    <span>2.5 (Rezonant)</span>
                  </div>
                </div>

                {/* Phase Invert Control */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-semibold text-neutral-300">Akustik Faz Evirme (Phase Invert)</span>
                    <p className="text-[10px] text-neutral-400 mt-0.5">
                      Hoparlör yerleşimi ve oda yansımalarındaki bas sönümlemelerini düzeltir.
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
                      0° Normal Faz
                    </button>
                    <button
                      onClick={() => onSubConfigChange({ phaseInvert: true })}
                      className={`flex-1 py-1.5 text-xs font-mono rounded-lg transition-colors ${
                        subConfig.phaseInvert
                          ? 'bg-amber-400 text-neutral-950 font-bold'
                          : 'bg-neutral-900 text-neutral-400 border border-neutral-800'
                      }`}
                    >
                      180° Ters Faz
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 2. DİNAMİK BAS AYARLARI */}
          {/* ========================================================= */}
          {activeTab === 'dynamicbass' && (
            <div className="flex flex-col gap-5 animate-in fade-in duration-150">
              {/* Dynamic Bass Power Card */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-purple-500/30 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    Dinamik Bas İşlemcisi & Harmonik Tüp Uyarıcı
                  </h3>
                  <p className="text-xs text-[#f2efeb]/60 mt-0.5">
                    Küçük hoparlör ve kulaklıklarda sub-basın duyulabilirliğini artıran 2. ve 3. harmonik analog saturasyon.
                  </p>
                </div>
                <button
                  onClick={() => onSubConfigChange({ dynamicBassEnabled: !subConfig.dynamicBassEnabled })}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    subConfig.dynamicBassEnabled
                      ? 'bg-purple-500 text-neutral-950 shadow-md shadow-purple-500/20'
                      : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                  }`}
                >
                  {subConfig.dynamicBassEnabled ? 'DİNAMİK BAS: AKTİF' : 'DİNAMİK BAS: KAPALI'}
                </button>
              </div>

              {/* Dynamic Bass Sliders */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Dynamic Boost Level */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">Dinamik Bas Güçlendirme</span>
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
                    <span>0 dB (Referans)</span>
                    <span>+6 dB (Vurucu)</span>
                    <span>+12 dB (Kulüp)</span>
                    <span>+18 dB (Ekstrem)</span>
                  </div>
                </div>

                {/* Dynamic Punch Saturation */}
                <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-semibold text-neutral-300">Dinamik Vuruş Şiddeti (Punch & Atak)</span>
                    <span className="font-bold text-amber-400 text-sm">%{subConfig.dynamicBassPunch}</span>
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
                    Transient atak sıkıştırması ve dalga şekillendirici rezonans sağlar.
                  </span>
                </div>
              </div>

              {/* Dynamic Compression Threshold Slider */}
              <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex flex-col gap-3">
                <div className="flex justify-between text-xs font-mono">
                  <span className="font-semibold text-neutral-300">Dinamik Sıkıştırma Eşiği (Threshold)</span>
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
                  <span>-30 dB (Sıkı Headroom)</span>
                  <span>-18 dB (Standart Stüdyo)</span>
                  <span>-6 dB (Yüksek Dinamik Aralık)</span>
                </div>
              </div>

              {/* Quick DSP Character Presets */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  Hızlı Dinamik Bas Karakter Önayarları
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'punch', label: 'PUNCH', gain: 6, punch: 65, cutoff: 80, desc: 'Sıkı Kaset Vuruşu' },
                    { id: 'subtle', label: 'SUBTLE', gain: 3, punch: 35, cutoff: 70, desc: 'Hafif Sıcaklık' },
                    { id: 'club', label: 'CLUB', gain: 11, punch: 80, cutoff: 85, desc: 'Ağır Kulüp Tesisatı' },
                    { id: 'seismic', label: 'SEISMIC', gain: 16, punch: 95, cutoff: 95, desc: 'Sismik Deprem Bası' },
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
                      <span className="text-[9px] font-mono text-amber-400 mt-1">Kesim: {preset.cutoff}Hz</span>
                    </button>
                  ))}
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
              { id: 'aaudio', label: 'AAudio', badge: 'NDK C++', desc: 'Düşük gecikmeli modern NDK yolu' },
              { id: 'audiotrack', label: 'AudioTrack', badge: 'Standart', desc: 'Yüksek uyumluluk & kararlılık' },
              { id: 'hires', label: 'Hi-Res', badge: 'Direct', desc: 'Yüksek çözünürlüklü doğrudan hat' },
              { id: 'opensles', label: 'OpenSL ES', badge: 'NDK SL', desc: 'Alternatif donanım NDK kuyruğu' },
            ];

            const rateModeOptions: Array<{ id: SampleRateMode; label: string }> = [
              { id: 'follow', label: 'Parçayı Takip Et' },
              { id: 'codec', label: 'Codec' },
              { id: 'auto', label: 'Otomatik' },
            ];

            const formatModeOptions: Array<{ id: SampleFormatMode; label: string }> = [
              { id: 'codec', label: 'Codec' },
              { id: 'auto', label: 'Otomatik' },
              { id: '16', label: '16 bit' },
              { id: '24', label: '24 bit' },
              { id: '32', label: '32 bit' },
              { id: 'float32', label: 'Float32' },
              { id: '32_8_24', label: '32 (8.24) bit' },
            ];

            const pipeline64Options: Array<{ id: Pipeline64Mode; label: string }> = [
              { id: 'auto', label: 'Otomatik' },
              { id: 'enabled', label: 'Etkinleştir' },
              { id: 'disabled', label: 'Devre dışı bırak' },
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
              : 'Sistem Korumalı (A2DP)';
            const deviceDisplayLine = bt?.connected
              ? btVerifiedNow
                ? `Bluetooth · ${bt.deviceName} · ${bt.codecName} · ${bt.bitsPerSample} Bit · ${btRateKhzLabel}`
                : isWinExe
                  ? `Bluetooth · ${bt.deviceName} · ${bt.codecName || 'A2DP'} · ${bt.bitsPerSample || hardwareInfo?.activeWinBitsPerSample || 32} Bit · ${btRateKhzLabel}`
                  : `Bluetooth · ${bt.deviceName} · ${btRateKhzLabel} · ${
                      (bt.bitsPerSample || 0) > 0
                        ? `${bt.bitsPerSample} Bit`
                        : permissionStatus.bluetoothGranted === false
                          ? 'Bit/Codec için Bluetooth İzni Gerekli'
                          : btPrivBlocked
                            ? 'A2DP Bit Sistem Korumalı'
                            : btCleanDiagNote
                    }`
              : usb?.connected
                ? `USB DAC · ${usb.deviceName}`
                : nativeDirect?.activeDeviceName ||
                  (isWinExe ? hardwareInfo?.activeWinDefaultName : undefined) ||
                  hardwareInfo?.outputDevices?.[0]?.name ||
                  (audioRouting === 'headphones'
                    ? '3.5mm / Kablolu Kulaklık'
                    : audioRouting === 'usbdac'
                      ? 'USB OTG DAC'
                      : audioRouting === 'bluetooth'
                        ? 'Bluetooth Ses Çıkışı'
                        : 'Dahili Hoparlör');

            const selectedFmtLabel =
              nativeDirect?.selectedFormatLabel ||
              formatModeOptions.find((f) => f.id === currentFormatMode)?.label ||
              'Otomatik';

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

            return (
              <div className="flex flex-col gap-5 animate-in fade-in duration-150">
                {/* 1. ÇIKIŞ SÜRÜCÜSÜ (AAudio / AudioTrack / Hi-Res / OpenSL ES) */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-blue-500/30 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider flex items-center gap-2">
                        <Cpu className="w-4 h-4 text-blue-400" />
                        Çıkış Sürücüsü
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Android ses motoru sürücü mimarisi (Sorun durumunda otomatik güvenli yedeğe düşer)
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

                  {/* Live Hardware / Driver Readout (Poweramp-style status rows) */}
                  <div className="bg-neutral-950/90 rounded-xl border border-neutral-800/90 p-3.5 flex flex-col gap-2 text-xs">
                    <div className="flex items-start gap-2.5">
                      <Bluetooth className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">Çıkış Cihazı</span>
                        <span className="text-xs font-semibold text-neutral-100">{deviceDisplayLine}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 pt-2 border-t border-neutral-800/70">
                      <Radio className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">Aktif Sürücü</span>
                        <span className="text-xs font-semibold text-cyan-300">{driverDisplayName}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 pt-2 border-t border-neutral-800/70">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="flex flex-col">
                        <span className="text-[11px] text-neutral-400">Kullanılan PCM Akışı</span>
                        <span className="text-xs font-mono font-semibold text-emerald-400">
                          {nativeDirect?.active ? `Etkin (${outputFmtLabel})` : `Hazır (${outputFmtLabel})`}
                        </span>
                      </div>
                    </div>
                    {bt?.connected && permissionStatus.bluetoothGranted === false && NativeBridge.isNativeApk() && (
                      <div className="pt-2 border-t border-neutral-800/70 flex flex-col gap-2">
                        <span className="text-[11px] text-amber-300 leading-relaxed">
                          Android, <strong className="font-semibold">Yakındaki Cihazlar (BLUETOOTH_CONNECT)</strong> izni olmadan Geliştirici Seçenekleri'ndeki gerçek LDAC bit derinliğini (24/32-Bit) gizler ve ses HAL köprüsünü 16-Bit gösterir.
                        </span>
                        <button
                          type="button"
                          onClick={handleRequestBluetoothPermission}
                          className="w-full py-2 px-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                        >
                          <Bluetooth className="w-3.5 h-3.5" />
                          <span>Bluetooth Codec Okuma İzni Ver</span>
                        </button>
                      </div>
                    )}
                    {bt?.connected && btPrivBlocked && (
                      <div className="pt-2 border-t border-neutral-800/70 text-[10px] text-amber-300/90 leading-relaxed">
                        <strong className="font-semibold">Android Gizlilik Kısıtı:</strong> Android 13 ve üzeri sürümlerde sistem, 3. parti uygulamaların Bluetooth hava yolu bit derinliğini (24/32-Bit) doğrudan okumasını engeller. Kulaklığınız <strong className="text-amber-200">{btRateKhzLabel}</strong> yüksek çözünürlüklü hatta çalışıyor ve Geliştirici Seçenekleri'ndeki 32 Bit / 96 kHz LDAC ayarınız sistem tarafından uygulanır.
                      </div>
                    )}
                    {bt?.connected && NativeBridge.isNativeApk() && (
                      <div className="pt-1.5 text-[10px] text-neutral-400 leading-relaxed">
                        İpucu: Aşağıdaki <strong className="text-neutral-200">Örnekleme Biçimi</strong> bölümünden <strong className="text-neutral-200">Codec</strong> veya <strong className="text-neutral-200">32 bit</strong> seçerseniz uygulama PCM çıkışı da doğrudan 32-Bit gönderilir.
                      </div>
                    )}
                    {isWinExe && bt?.connected && (
                      <div className="pt-1.5 text-[10px] text-neutral-400 leading-relaxed">
                        Windows A2DP Stereo çıkışında aktif kodek ({bt.codecName || 'A2DP'}) ve WASAPI örnekleme formatı ({hardwareInfo?.activeWinBitsPerSample || 32}-Bit {hardwareInfo?.activeWinIsFloat ? 'Float' : 'PCM'}) otomatik algılanır.
                      </div>
                    )}
                    {!NativeBridge.isNativeApk() && (
                      <div className="pt-2.5 border-t border-neutral-800/70 flex flex-col gap-2.5">
                        {isWinExe && (
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[11px] font-semibold text-neutral-300">
                              Windows Ses Motoru Modu
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              {[
                                { id: 'auto' as const, label: 'Otomatik (DSP + Native Yedek)' },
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
                                      setHwStatusMessage(`Windows ses motoru değiştirildi: ${m.label}`);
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
                            Windows / Bluetooth Ses Çıkış Aygıtı Seçimi
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await audioEngine.syncWindowsAudioOutput(undefined, undefined, true);
                              await audioEngine.refreshWindowsAudioOutput();
                              await refreshHardwareAndPermissions();
                              setHwStatusMessage('Windows WASAPI / Bluetooth ses motoru yenilendi.');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>WASAPI / BT Yenile</span>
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
                                  setHwStatusMessage(`Ses çıkışı yönlendirildi: ${dev.name}`);
                                }}
                                className={`px-2.5 py-2 rounded-lg border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                                  isSelectedSink
                                    ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                                    : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                                }`}
                              >
                                <span className="text-[11px] font-semibold truncate">{dev.name}</span>
                                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-950 border border-neutral-800 shrink-0 text-amber-300">
                                  {isSelectedSink ? 'AKTİF' : dev.type.split(' ')[0]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. ÖRNEKLEME HIZI (Parçayı Takip Et / Codec / Otomatik + 44.1 - 748 kHz) */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                      Örnekleme Hızı
                    </h3>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      Ses çıkışı için kullanılacak örnekleme hızı modu veya sabit Hz değeri.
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

                {/* 3. ÖRNEKLEME BİÇİMİ (Codec / Otomatik / 16 / 24 / 32 / Float32 / 32 (8.24)) */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                      Örnekleme Biçimi
                    </h3>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      Çıkış için kullanılan PCM örnekleme biçimi ve bit çözünürlüğü.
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

                  {/* Seçilen / Kullanılan / Çıkış summary */}
                  <div className="bg-neutral-950/90 rounded-xl border border-neutral-800 p-3 flex flex-col gap-1 text-xs font-mono">
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Seçilen:</span>
                      <span className="text-neutral-100 font-bold">{selectedFmtLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Kullanılan:</span>
                      <span className="text-cyan-400 font-bold">{usedFmtLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-400">Çıkış:</span>
                      <span className="text-emerald-400 font-bold">{outputFmtLabel}</span>
                    </div>
                  </div>

                  {/* Dolby Warning */}
                  <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl p-3 text-[11px] text-amber-200/90 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Dolby Atmos gibi genel sistem ses efektleri, standart tanımlı sesi (48 kHz / 16 bit) zorlayabilir.
                    </span>
                  </div>
                </div>

                {/* 4. 64 BİT SES İŞLEME HATTI */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-emerald-500/30 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#f2efeb] uppercase tracking-wider">
                        64 Bit Ses İşleme Hattı
                      </h3>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Kod çözücüden çıkışa kadar 64 bit kayan noktalı (double) DSP işleme hattını etkinleştirir.
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2.5 py-1 rounded-lg font-bold border ${
                        isPipeline64On
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                      }`}
                    >
                      {isPipeline64On ? '64-BIT ETKİN' : '32-BIT FLOAT'}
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
                      {isPipeline64On ? 'Etkin (IEEE 754 Double Precision DSP)' : 'Devre dışı (32-Bit Float DSP)'}
                    </span>
                  </div>
                </div>

                {/* Audio Output Routing Selector */}
                <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-3">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Radio className="w-4 h-4 text-cyan-400" />
                    Aktif Ses Çıkışı Yönlendirme
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { id: 'speaker', label: 'Dahili Hoparlör', icon: Speaker, desc: 'Stereo Mobil Çıkış' },
                      { id: 'headphones', label: '3.5mm Kulaklık', icon: Headphones, desc: 'Analog Hi-Fi Jack' },
                      { id: 'bluetooth', label: 'Bluetooth Hi-Res', icon: Radio, desc: 'LDAC / LHDC / aptX' },
                      { id: 'usbdac', label: 'USB OTG DAC', icon: Usb, desc: '384k/32-Bit Direct' },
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
                        Donanım Bypass (Direct DAC)
                      </h3>
                      <p className="text-[10px] text-neutral-400 mt-1">
                        Android ses mikseri kısıtlamalarını mümkün olduğunda atlayarak saf PCM akışı sunar.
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
                      {dacConfig.hardwareBypassEnabled ? 'AKTİF' : 'KAPALI'}
                    </button>
                  </div>

                  <div className="bg-[#17171a] p-4 rounded-xl border border-[#f2efeb]/15 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Usb className="w-4 h-4 text-emerald-400" />
                        USB OTG DAC Sürücüsü (UAC 2.0)
                      </span>
                      <p className="text-[10px] text-neutral-400 mt-1">
                        Harici Type-C kulaklık amfisi veya masaüstü DAC bağlandığında asenkron akış.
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
                      {dacConfig.usbDacMode ? 'AKTİF' : 'KAPALI'}
                    </button>
                  </div>
                </div>

                {/* Bluetooth Codecs */}
                <div className="flex flex-col gap-2.5">
                  <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                    Bluetooth Hi-Res Kodek Profili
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
                      Telefon Ses Donanımı & Sistem İzinleri
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {hardwareInfo
                        ? `${hardwareInfo.deviceManufacturer} ${hardwareInfo.deviceModel} · ${hardwareInfo.osVersion}`
                        : 'Cihaz ses donanımı okunuyor...'}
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
                    <span>Donanımı Tara</span>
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
                            Bluetooth Canlı Kodek & Aktarım
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                            bt?.connected
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : 'bg-neutral-900 text-neutral-500 border-neutral-800'
                          }`}
                        >
                          {bt?.connected ? bt.codecName : 'BAĞLI DEĞİL'}
                        </span>
                      </div>

                      {bt?.connected ? (
                        <div className="text-[11px] font-mono text-neutral-300 bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex flex-col gap-1">
                          <div className="flex justify-between">
                            <span className="text-neutral-500">Kulaklık:</span>
                            <span className="text-neutral-100 font-bold truncate max-w-[180px]">{bt.deviceName}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">Aktif Kodek:</span>
                            <span className="text-blue-400 font-bold">
                              {isWinExe
                                ? bt.codecVerified
                                  ? `${bt.codecName} (Otomatik Algılandı)`
                                  : `${bt.codecName} (Windows A2DP)`
                                : bt.codecVerified
                                  ? bt.codecName
                                  : `${bt.codecName} (Doğrulanmadı)`}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">Çözünürlük:</span>
                            <span className="text-cyan-400 font-bold">
                              {bt.sampleRateHz > 0 ? `${(bt.sampleRateHz / 1000).toFixed(1)} kHz` : '—'} /{' '}
                              {bt.bitsPerSample > 0
                                ? `${bt.bitsPerSample}-Bit`
                                : isWinExe
                                  ? `${hardwareInfo?.activeWinBitsPerSample || 32}-Bit WASAPI`
                                  : permissionStatus.bluetoothGranted === false
                                    ? 'BT İzni Gerekli'
                                    : bt.privilegedBlocked || /securityexception|privileged/i.test(`${bt.diagnosticNote || ''} ${bt.bitrateLabel || ''}`)
                                      ? 'Sistem Korumalı (A2DP)'
                                      : bt.diagnosticNote || 'Sistem Korumalı'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-neutral-500">Bit Hızı / Durum:</span>
                            <span className="text-amber-400 text-right">
                              {isWinExe
                                ? bt.bitrateLabel || 'Windows WASAPI BthA2dp'
                                : bt.bitrateLabel && !/securityexception/i.test(bt.bitrateLabel)
                                  ? bt.bitrateLabel
                                  : 'Android BT Gizlilik Kısıtı (Geliştirici Ayarı Aktif)'}
                            </span>
                          </div>
                          {permissionStatus.bluetoothGranted === false && NativeBridge.isNativeApk() && (
                            <button
                              type="button"
                              onClick={handleRequestBluetoothPermission}
                              className="mt-2 w-full py-2 px-3 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-sans font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                            >
                              <Bluetooth className="w-3.5 h-3.5" />
                              <span>Yakındaki Cihazlar (BT Codec) İzni Ver</span>
                            </button>
                          )}
                          <p className="text-[10px] font-sans text-neutral-400 mt-1.5 pt-1.5 border-t border-neutral-800/80 leading-relaxed">
                            {isWinExe
                              ? 'Windows 10/11 WASAPI & BthA2dp sürücü katmanı üzerinden bağlı Bluetooth çıkış aygıtı, örnekleme hızı ve aktif kodek (LDAC / aptX / AAC / SBC) otomatik algılanır.'
                              : 'Android 13+ güvenlik kuralları gereği Bluetooth A2DP bit derinliği sistem içinde korunur; Geliştirici Seçenekleri\'ndeki 24/32-Bit LDAC ayarı geçerlidir ve AURA Hi RES Müzik Çalar PCM ses hattını doğrudan aktarır.'}
                          </p>
                        </div>
                      ) : (
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          Şu anda bağlı bir Bluetooth A2DP kulaklık yok. Bağlandığında {isWinExe ? 'Windows BthA2dp / WASAPI' : 'telefonunuzun'} kullandığı aktif kodek (LDAC / aptX / AAC / SBC) ve örnekleme hızı burada otomatik görüntülenir.
                        </p>
                      )}
                    </div>

                    {/* Active USB DAC & Native Direct AudioTrack Bypass Card */}
                    <div className="bg-[#17171a] p-4 rounded-2xl border border-emerald-500/30 flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Usb className="w-4 h-4 text-emerald-400" />
                          <span className="text-xs font-bold text-neutral-100">
                            {isWinExe ? 'Windows WASAPI & USB DAC Çıkışı' : 'USB DAC & Native Direct Bypass'}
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
                            ? 'DIRECT BYPASS AKTİF'
                            : isWinExe && audioEngine.isWinNativePlaying
                            ? 'WIN NATIVE AKTİF'
                            : usb?.connected
                            ? 'USB DAC BAĞLI'
                            : isWinExe
                            ? 'WASAPI OTOMATİK'
                            : dacConfig.hardwareBypassEnabled
                            ? 'BYPASS HAZIR (APK)'
                            : 'STANDART MİKSER'}
                        </span>
                      </div>

                      <div className="text-[11px] font-mono text-neutral-300 bg-neutral-950 p-3 rounded-xl border border-neutral-800 flex flex-col gap-1">
                        <div className="flex justify-between">
                          <span className="text-neutral-500">USB DAC:</span>
                          <span className={usb?.connected ? 'text-emerald-400 font-bold' : 'text-neutral-400'}>
                            {usb?.connected ? usb.deviceName : 'Bağlı USB DAC Yok'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-neutral-500">Aktif Çıkış Motoru:</span>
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
                          <span className="text-neutral-500">Yönlendirme:</span>
                          <span className="text-cyan-400 truncate max-w-[180px]">
                            {nativeDirect?.activeDeviceName ||
                              (isWinExe ? hardwareInfo?.activeWinDefaultName : undefined) ||
                              (usb?.connected ? usb.deviceName : 'Otomatik Donanım Seçimi')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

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
                        <div className="text-xs font-bold text-neutral-100">Bildirim & Kilit Ekranı İzni</div>
                        <div className="text-[11px] text-neutral-400">
                          Durum çubuğunda çalan müzik kontrolleri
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
                      {permissionStatus.notificationsGranted ? 'İZİN VERİLDİ' : 'İZİN GEREKLİ'}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Android 13+ cihazlarda bildirim çubuğunda müzik oynatıcının görünmesi için <code className="text-amber-300">POST_NOTIFICATIONS</code> çalışma zamanı izni gerekir.
                  </p>

                  <button
                    onClick={handleRequestNotifPermission}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Bildirim İzni İste & Test Bildirimi Gönder</span>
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
                        <div className="text-xs font-bold text-neutral-100">Dahili Depolama Müzik Erişimi</div>
                        <div className="text-[11px] text-neutral-400">
                          Telefon hafızasındaki müzik & .LRC dosyaları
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
                      {permissionStatus.storageGranted ? 'İZİN VERİLDİ' : 'İZİN GEREKLİ'}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    Telefonunuzdaki FLAC, MP3, WAV, M4A müzikleri ve eşleşen `.lrc` şarkı sözü dosyalarını dahili depolamadan otomatik okur.
                  </p>

                  <input
                    ref={settingsFileInputRef}
                    type="file"
                    accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,audio/*,video/mp4"
                    multiple
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0 && onAddFiles) {
                        onAddFiles(e.target.files);
                        e.target.value = '';
                        setHwStatusMessage('Seçtiğiniz müzik dosyaları kitaplığa eklendi.');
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
                        İzin Ver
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
                          ? 'Klasör Taranıyor...'
                          : NativeBridge.isWindowsExe()
                            ? 'Windows Müzik Klasörünü Tara'
                            : 'Dahili Depolamadan Müzik & .LRC Tara'}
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

              {/* Hardware Telemetry Metrics Grid */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    Donanım DAC & AudioFlinger Teknik Ölçümleri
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
                    <span className="text-[10px] text-neutral-500 block">DOĞAL ÖRNEKLEME HIZI</span>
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
                    <span className="text-[10px] text-neutral-500 block">TAMPON (BUFFER) BOYUTU</span>
                    <span className="text-sm sm:text-base font-bold text-amber-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.framesPerBuffer} Frame` : '192 Frame'}
                    </span>
                    <span className="text-[10px] text-neutral-500">AudioManager Buffer</span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">DONANIM GECİKMESİ</span>
                    <span className="text-sm sm:text-base font-bold text-emerald-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.estimatedLatencyMs} ms` : '4.0 ms'}
                    </span>
                    <span className="text-[10px] text-neutral-500">Çıkış Pipeline Latency</span>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950 border border-neutral-800">
                    <span className="text-[10px] text-neutral-500 block">MAKSİMUM KANAL</span>
                    <span className="text-sm sm:text-base font-bold text-purple-400 mt-0.5 block">
                      {hardwareInfo ? `${hardwareInfo.maxChannels} Kanal` : '2 Kanal'}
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
                    Algılanan Ses Çıkış Aygıtları ({hardwareInfo?.outputDevices.length || 0})
                  </span>
                  {!NativeBridge.isNativeApk() && (
                    <button
                      type="button"
                      onClick={async () => {
                        await audioEngine.refreshWindowsAudioOutput();
                        await refreshHardwareAndPermissions();
                        setHwStatusMessage('Windows WASAPI / Bluetooth ses çıkış hattı yeniden başlatıldı.');
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[11px] font-bold border border-cyan-500/30 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Bluetooth / WASAPI Motorunu Yenile</span>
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
                                setHwStatusMessage(`Aktif çıkış değiştirildi: ${dev.name}`);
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
                                AKTİF ÇIKIŞ
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-900 text-amber-400 border border-neutral-800">
                              {dev.type}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className="text-neutral-500">Desteklenen Hızlar:</span>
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
                            <span className="text-neutral-400">Standart (48kHz)</span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className="text-neutral-500">Ses Formatları:</span>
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
                    <span className="text-xs font-bold text-neutral-200">Pre-Amp Kazancı</span>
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
                    <span className="text-xs font-semibold text-neutral-300">Peak Limiter</span>
                    {onLimiterToggle && (
                      <button
                        onClick={onLimiterToggle}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          limiterEnabled
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                        }`}
                      >
                        {limiterEnabled ? 'AÇIK' : 'KAPALI'}
                      </button>
                    )}
                  </div>
                  {onResetEq && (
                    <button
                      onClick={onResetEq}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700 hover:text-white flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Sıfırla</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 10-Band EQ Sliders */}
              <div className="bg-[#17171a] p-4 sm:p-5 rounded-2xl border border-[#f2efeb]/15 flex flex-col gap-4">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  10-Bant Stüdyo Mastering Grafik Ekolayzır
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
                  Hazır Ekolayzır Profilleri
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {EQ_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => onApplyPreset && onApplyPreset(preset.id)}
                      className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-xs font-semibold text-neutral-200 hover:border-amber-400/50 hover:text-amber-400 text-center transition-colors"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 5. GEÇİŞ & GAPLESS (CROSSFADE & BUFFER) */}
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
                      Kesintisiz Çalma (Gapless) & Çift Deck Crossfade
                    </h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Buffer-Ahead sonraki parçayı hafızada önceden açar. Şarkılar arası 0 ms gecikmesiz akış veya stüdyo miksi sağlar.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">Buffer-Ahead Ön Yükleme</div>
                      <div className="text-[10px] text-neutral-400">Sıradaki parçayı 20sn önce hazırla</div>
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
                      {transitionConfig.bufferAheadEnabled ? 'AKTİF' : 'KAPALI'}
                    </button>
                  </div>

                  <div className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-neutral-200">Çapraz Geçiş (Crossfade)</div>
                      <div className="text-[10px] text-neutral-400">Şarkıları birbirine pürüzsüzce miksle</div>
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
                      {transitionConfig.crossfadeEnabled ? 'AKTİF' : 'KAPALI'}
                    </button>
                  </div>
                </div>

                {/* Crossfade Duration Slider */}
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col gap-3">
                  <div className="flex justify-between items-center text-xs font-mono">
                    <span className="font-semibold text-neutral-300">Geçiş Süresi:</span>
                    <span className="font-bold text-amber-400 text-sm">
                      {transitionConfig.crossfadeDuration === 0
                        ? '0 sn (Tam Gapless Kesim)'
                        : `${transitionConfig.crossfadeDuration.toFixed(1)} saniye`}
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
                      { dur: 1.5, label: '1.5s', desc: 'Hafif' },
                      { dur: 3.0, label: '3.0s', desc: 'Stüdyo' },
                      { dur: 5.0, label: '5.0s', desc: 'Kulüp' },
                      { dur: 8.0, label: '8.0s', desc: 'Geniş' },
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
                        <span>Başlangıç: {sleepTimerConfig.durationMinutes} Dk</span>
                        <span>
                          {Math.round(
                            (sleepTimerConfig.remainingSeconds /
                              (sleepTimerConfig.totalSeconds || 1)) *
                              100
                          )}
                          % Kaldı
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
                    { mins: 5, label: '5 Dk', desc: 'Kısa şekerleme' },
                    { mins: 10, label: '10 Dk', desc: 'Hızlı mola' },
                    { mins: 15, label: '15 Dk', desc: 'Dinlenme' },
                    { mins: 30, label: '30 Dk', desc: 'Popüler seçim' },
                    { mins: 45, label: '45 Dk', desc: 'Derin uyku' },
                    { mins: 60, label: '60 Dk', desc: '1 Saat' },
                    { mins: 90, label: '90 Dk', desc: '1.5 Saat' },
                    { mins: 120, label: '120 Dk', desc: '2 Saat albüm' },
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
                      -5 Dk
                    </button>
                    <span className="text-sm font-mono font-bold text-amber-400 px-2 min-w-[70px] text-center">
                      {selectedDurationMins} Dk
                    </span>
                    <button
                      onClick={() => setSelectedDurationMins((m) => Math.min(240, m + 5))}
                      className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs hover:bg-neutral-800"
                    >
                      +5 Dk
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
                  <span>1 Dakika</span>
                  <span>60 Dk (1s)</span>
                  <span>120 Dk (2s)</span>
                  <span>240 Dakika (4s)</span>
                </div>
              </div>

              {/* Smart Power & Audio Toggles */}
              <div className="bg-neutral-950 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-3.5">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  Otomasyon & Güç Tasarrufu Seçenekleri
                </span>

                {/* Toggle 1: Power Saving Mode on Complete */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-neutral-200 flex items-center gap-2">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      {t.powerSaveOptionTitle}
                    </span>
                    <span className="text-[11px] text-neutral-500 mt-0.5">
                      Müzik durunca ekranı OLED siyahına alır, 60 FPS grafik görselleştiriciyi durdurarak batarya tüketimini sıfırlar.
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
                      Süre dolsa bile çalan parçayı aniden kesmez, parçanın sonuna kadar çalmasına izin verip öyle durdurur.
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
                      Müzik kapanmadan önceki son 15 saniyede ses seviyesini kademeli olarak sıfıra indirerek tatlı bir uyku geçişi sağlar.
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

              {/* Uygulama Tasarımı Stili (5 Özel Görünüm Paketi) */}
              {onSelectDesignSkin && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      Uygulama Tasarım Stili (Arayüz Kalitesi)
                    </span>
                    <span className="text-xs font-mono text-amber-400 font-semibold">
                      {APP_DESIGN_PRESETS.find((d) => d.id === designSkin)?.name || 'Obsidian Stüdyo'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {APP_DESIGN_PRESETS.map((preset) => {
                      const isSelected = designSkin === preset.id;
                      const previewBg = colorMode === 'dark' ? preset.previewDarkBg : preset.previewLightBg;
                      const previewCard = colorMode === 'dark' ? preset.previewDarkCard : preset.previewLightCard;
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
                            className="w-12 h-14 rounded-xl border border-white/15 p-1 flex flex-col justify-between shrink-0 relative overflow-hidden"
                            style={{ background: previewBg }}
                          >
                            <div
                              className="w-6 h-6 mx-auto my-auto rounded-md border border-white/15 flex items-center justify-center"
                              style={{ background: previewCard }}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: preset.previewAccent }}
                              />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-neutral-100 truncate">
                                {preset.name}
                              </span>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[10px] text-neutral-400 line-clamp-2 mt-0.5">
                              {preset.subtitle}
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
                          Albüm Kapağı Atmosfer Işığı
                        </div>
                        <div className="text-[11px] text-neutral-400">
                          Çalan parçanın kapak renklerine göre arka plan ışık halesini senkronize eder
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
                        {coverAuraSync ? 'Aktif' : 'Kapalı'}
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
                      24-Bit RGB TrueColor & Geniş Renk Gamutu (Display-P3)
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 border border-emerald-500/30 font-bold">
                    16.7 MİLYON RENK AKTİF
                  </span>
                </div>
                <p className="text-xs text-neutral-400">
                  Albüm kapakları 24-bit TrueColor (kanal başına 8-bit R/G/B = 16.777.216 renk) olarak çözülür. OLED ekranlarda Display-P3 geniş renk derinliği ve dinamik atmosferik arka aydınlatma halesiyle sunulur.
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[10px]">
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">KIRMIZI KANAL (R)</span>
                    <span className="text-[#ff4d6d] font-bold">8-Bit (0-255 Seviye)</span>
                  </div>
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">YEŞİL KANAL (G)</span>
                    <span className="text-[#2ec4b6] font-bold">8-Bit (0-255 Seviye)</span>
                  </div>
                  <div className="p-2 rounded bg-neutral-950 border border-neutral-800">
                    <span className="text-neutral-500 block">MAVİ KANAL (B)</span>
                    <span className="text-[#3a86ff] font-bold">8-Bit (0-255 Seviye)</span>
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
                    {t.activeLabel}: {currentThemeObj.name}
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
                            <span className="text-xs font-bold text-neutral-100">{theme.name}</span>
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
                          Hex Kodu: {theme.primaryColor}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* 7. PAYLAŞIM LİNKİ, QR & APK OLUŞTURUCU */}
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
                        Android APK, Play Store (.AAB) & Kurulum Araçları
                      </h3>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        GitHub Actions APK derleme rehberi, Play Store dahili test ve telefona anında kurulum araçlarını açın.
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
                    <span>APK & Play Store Aç</span>
                  </button>
                </div>
              )}

              <div className="p-6 rounded-2xl bg-[#17171a] border border-amber-500/30 flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-100">Herkese Açık Canlı Test Linki</h3>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Telefonunuzdan, tabletinizden veya başka bir tarayıcıdan anında test etmek için linki kopyalayın veya QR kodu okutun.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="AURA Hi RES Müzik Çalar Mobil QR Kod"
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
                            <span>Link Kopyalandı!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Linki Kopyala</span>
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
                        <span>.APK Oluştur & İndir</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
