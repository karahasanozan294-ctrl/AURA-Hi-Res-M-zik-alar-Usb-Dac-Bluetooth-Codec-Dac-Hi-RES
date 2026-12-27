/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Headphones } from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import {
  DeviceAudioProfileManager,
  DeviceAudioProfileState,
} from './audio/deviceAudioProfileManager';
import { createTrackFromFile } from './audio/defaultTracks';
import { AnalogVuMeters } from './components/AnalogVuMeters';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { Header } from './components/Header';
import { LyricsModal } from './components/LyricsModal';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import { MobileTestModal } from './components/MobileTestModal';
import { MusicLibrary } from './components/MusicLibrary';
import { MusicScannerModal } from './components/MusicScannerModal';
import { NowPlayingCoverCard } from './components/NowPlayingCoverCard';
import { DesignStudioModal } from './components/DesignStudioModal';
import { PowerampBottomDock } from './components/PowerampBottomDock';
import { PowerSavingOverlay } from './components/PowerSavingOverlay';
import { QuickAutoEqSheet } from './components/QuickAutoEqSheet';
import { SettingsModal, SettingsTabId } from './components/SettingsModal';
import { AUTO_EQ_DATABASE } from './audio/autoEqDatabase';
import { SpectrumVisualizer } from './components/SpectrumVisualizer';
import { StreamTelemetry } from './components/StreamTelemetry';
import { VideoPlayerView } from './components/VideoPlayerView';
import {
  AudioTrack,
  BinauralAcousticConfig,
  BluetoothCodecConfig,
  ColorMode,
  DacConfig,
  DesignSkinId,
  DolbyAudioConfig,
  MidSideConfig,
  PlaybackTransitionConfig,
  SleepTimerConfig,
  SubwooferConfig,
  ThemeId,
  UsbDacDevice,
  ViperConfig,
} from './types/audio';
import { getDesignPreset } from './utils/appDesigns';
import { MusicDatabase } from './utils/musicDatabase';
import { parseLrcLyrics } from './utils/lyricsParser';
import { AudioHardwareInfo, NativeBridge, NativePlaybackState } from './utils/nativeBridge';
import { resolveRealAudioQuality } from './utils/audioQuality';
import { isUsableCoverUrl, searchOnlineMetadata } from './utils/metadataFetcher';
import { useLanguage } from './i18n/LanguageContext';

export default function App() {
  const { t } = useLanguage();

  // Keep canonical and OpenGraph URL aligned with the active public web origin
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      window.location.protocol === 'app:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    ) {
      return;
    }
    const currentUrl = window.location.origin + window.location.pathname;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = currentUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = currentUrl;
  }, []);

  const [tracks, setTracks] = useState<AudioTrack[]>([]);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [preAmpDb, setPreAmpDb] = useState(0);
  const [limiterEnabled, setLimiterEnabled] = useState(true);

  // Sleep Timer & OLED Power-Saving Mode State
  const [sleepTimer, setSleepTimer] = useState<SleepTimerConfig>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('aurasub_sleeptimer_config');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const mins = parsed.durationMinutes || 30;
          return {
            isActive: false,
            durationMinutes: mins,
            remainingSeconds: mins * 60,
            totalSeconds: mins * 60,
            stopOnTrackEnd: parsed.stopOnTrackEnd !== false,
            fadeOut: parsed.fadeOut !== false,
            powerSaveOnComplete: parsed.powerSaveOnComplete !== false,
          };
        } catch {}
      }
    }
    return {
      isActive: false,
      durationMinutes: 30,
      remainingSeconds: 1800,
      totalSeconds: 1800,
      stopOnTrackEnd: true,
      fadeOut: true,
      powerSaveOnComplete: true,
    };
  });
  const [isPowerSavingMode, setIsPowerSavingMode] = useState(false);
  const [powerSaveReason, setPowerSaveReason] = useState(t.sleepCompletedReason);

  const [subConfig, setSubConfig] = useState<SubwooferConfig>(audioEngine.subConfig);
  const [dolbyConfig, setDolbyConfig] = useState<DolbyAudioConfig>(audioEngine.dolbyConfig);
  const [viperConfig, setViperConfig] = useState<ViperConfig>(audioEngine.viperConfig);
  const [binauralConfig, setBinauralConfig] = useState<BinauralAcousticConfig>(audioEngine.binauralConfig);
  const [midSideConfig, setMidSideConfig] = useState<MidSideConfig>(audioEngine.midSideConfig);
  const [dacConfig, setDacConfig] = useState<DacConfig>(audioEngine.dacConfig);
  const [bluetoothConfig, setBluetoothConfig] = useState<BluetoothCodecConfig>(audioEngine.bluetoothConfig);
  const [transitionConfig, setTransitionConfig] = useState<PlaybackTransitionConfig>(audioEngine.transitionConfig);
  const [eqBands, setEqBands] = useState(audioEngine.eqBands);
  const [parametricEqConfig, setParametricEqConfig] = useState(audioEngine.parametricEqConfig);
  const [isAutoEqSheetOpen, setIsAutoEqSheetOpen] = useState(false);
  const [hardwareInfo, setHardwareInfo] = useState<AudioHardwareInfo | null>(null);
  const deviceProfileManagerRef = React.useRef<DeviceAudioProfileManager | null>(null);
  const [deviceProfileState, setDeviceProfileState] = useState<DeviceAudioProfileState>({
    currentDeviceId: 'default_speaker',
    currentDeviceLabel: 'Cihaz taranıyor...',
    currentDeviceCategory: 'speaker',
    isDetecting: true,
    autoSwitchEnabled: true,
    profiles: {},
  });
  const [deviceProfileNotice, setDeviceProfileNotice] = useState<string | null>(null);
  const profileNoticeTimerRef = React.useRef<number | null>(null);
  const [nativeDirectState, setNativeDirectState] = useState<NativePlaybackState | null>(() =>
    audioEngine.getNativeDirectStatus()
  );
  const [hardwareSampleRate, setHardwareSampleRate] = useState<number>(() =>
    audioEngine.getHardwareSampleRate()
  );
  const [smartDjState, setSmartDjState] = useState(() => audioEngine.getSmartDjStatus());
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('aurasub_repeat_mode');
      if (saved === 'off' || saved === 'all' || saved === 'one') return saved;
    }
    return 'all';
  });
  const [isShuffle, setIsShuffle] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aurasub_is_shuffle') === 'true';
    }
    return false;
  });
  const [activeView, setActiveView] = useState<'player' | 'library' | 'video'>('player');
  const [likedTrackIds, setLikedTrackIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('aurasub_liked_tracks');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [isMobileTestOpen, setIsMobileTestOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerInitialMode, setScannerInitialMode] = useState<'main' | 'folderPicker'>('main');
  const [selectedMusicFolders, setSelectedMusicFolders] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('aurasub_selected_folders');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
        }
      } catch {}
    }
    return [];
  });
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [driveAuthReason, setDriveAuthReason] = useState<'missing' | 'expired' | null>(null);
  const pendingDrivePlayTrackRef = React.useRef<AudioTrack | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('subwoofer');
  const [savedCount, setSavedCount] = useState(0);

  // App Theme, Design Skin, Color Mode (Dark/Light) & Fullscreen
  const [colorMode, setColorMode] = useState<ColorMode>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aurasub_color_mode') === 'light' ? 'light' : 'dark';
    }
    return 'dark';
  });
  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('aurasub_theme') as ThemeId) || 'amber';
    }
    return 'amber';
  });
  const [designSkin, setDesignSkin] = useState<DesignSkinId>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('aurasub_design_skin') as DesignSkinId) || 'obsidian_studio';
    }
    return 'obsidian_studio';
  });
  const [coverAuraSync, setCoverAuraSync] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aurasub_cover_aura_sync') !== 'false';
    }
    return true;
  });
  const [cdSpinEnabled, setCdSpinEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aurasub_cd_spin') !== 'false';
    }
    return true;
  });
  const [isDesignStudioOpen, setIsDesignStudioOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sync colorMode, designSkin, and theme attributes on <html>, Android native bars, and browser theme-color meta tag
  useEffect(() => {
    document.documentElement.setAttribute('data-color-mode', colorMode);
    document.documentElement.setAttribute('data-theme', currentTheme);
    document.documentElement.setAttribute('data-design', designSkin);
    NativeBridge.setSystemBarTheme(colorMode === 'light');
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      const preset = getDesignPreset(designSkin);
      metaThemeColor.setAttribute(
        'content',
        colorMode === 'light' ? preset.previewLightBg : preset.previewDarkBg
      );
    }
  }, [colorMode, currentTheme, designSkin]);

  // Sync fullscreen state with browser events
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen toggle error:', err);
    }
  };

  const handleSelectTheme = (themeId: ThemeId) => {
    setCurrentTheme(themeId);
    try {
      localStorage.setItem('aurasub_theme', themeId);
    } catch {}
  };

  const handleSelectDesignSkin = (skinId: DesignSkinId, applyRecommendedTheme = false) => {
    setDesignSkin(skinId);
    try {
      localStorage.setItem('aurasub_design_skin', skinId);
    } catch {}
    if (applyRecommendedTheme) {
      const preset = getDesignPreset(skinId);
      handleSelectTheme(preset.recommendedTheme);
    }
  };

  const handleToggleCoverAuraSync = (enabled: boolean) => {
    setCoverAuraSync(enabled);
    try {
      localStorage.setItem('aurasub_cover_aura_sync', String(enabled));
    } catch {}
  };

  const handleToggleCdSpin = (enabled: boolean) => {
    setCdSpinEnabled(enabled);
    try {
      localStorage.setItem('aurasub_cd_spin', String(enabled));
    } catch {}
  };

  const handleChangeColorMode = (mode: ColorMode) => {
    setColorMode(mode);
    try {
      localStorage.setItem('aurasub_color_mode', mode);
    } catch {}
  };

  const handleToggleColorMode = () => {
    handleChangeColorMode(colorMode === 'dark' ? 'light' : 'dark');
  };

  const handleOpenSettingsWithTab = (tab: SettingsTabId = 'subwoofer') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  const userModifiedLibraryRef = React.useRef(false);
  const tracksRef = React.useRef<AudioTrack[]>(tracks);
  tracksRef.current = tracks;

  // Sync state with audioEngine & check offline / IndexedDB
  useEffect(() => {
    // Load saved offline music library from phone's IndexedDB + native backup (excluding any legacy demo tracks)
    MusicDatabase.loadSavedTracks().then((savedTracks) => {
      const userSavedTracks = savedTracks.filter((t) => t.sourceType !== 'demo');
      if (userSavedTracks.length > 0) {
        const keyFor = (t: AudioTrack) => (t.nativePath || t.id).toLowerCase();
        const byKey = new Map<string, AudioTrack>();

        // Preserve any tracks the user added while IndexedDB was initializing
        const currentUserTracks = tracksRef.current.filter((t) => t.sourceType !== 'demo');
        for (const t of currentUserTracks) {
          byKey.set(keyFor(t), t);
        }
        for (const s of userSavedTracks) {
          const k = keyFor(s);
          if (!byKey.has(k)) {
            byKey.set(k, s);
          }
        }

        const recoveredFileTracks = Array.from(byKey.values());
        setSavedCount(recoveredFileTracks.length);
        setTracks(recoveredFileTracks);

        if (!userModifiedLibraryRef.current) {
          const lastId = MusicDatabase.getLastTrackId();
          const resumedTrack =
            (lastId ? recoveredFileTracks.find((t) => t.id === lastId) : undefined) ||
            recoveredFileTracks[0];
          setCurrentTrack(resumedTrack);
          audioEngine.setTrack(resumedTrack);
        }
      }
    });

    // 2b. If running inside Capacitor Android APK, request runtime Notification, Storage & Nearby Devices (BT) permissions
    if (NativeBridge.isNativeApk()) {
      const perms = NativeBridge.getPermissionStatus();
      if (!perms.notificationsGranted || !perms.storageGranted || perms.bluetoothGranted === false) {
        NativeBridge.requestAllPermissions();
      }
      NativeBridge.widgetBridgeReady();
    }

    // 3. AudioEngine subscriber (config, play/pause, hardware changes only — zero progress ticks)
    let lastConfigVer = -1;
    let lastIsPlaying = audioEngine.isPlaying;
    let lastHwSr = audioEngine.getHardwareSampleRate();
    let lastNativeSig = '';

    const unsubscribe = audioEngine.subscribe(() => {
      if (audioEngine.isPlaying !== lastIsPlaying) {
        lastIsPlaying = audioEngine.isPlaying;
        setIsPlaying(lastIsPlaying);
      }

      const nextHwSr = audioEngine.getHardwareSampleRate();
      if (nextHwSr !== lastHwSr) {
        lastHwSr = nextHwSr;
        setHardwareSampleRate(nextHwSr);
      }

      const st = audioEngine.getNativeDirectStatus();
      const nativeSig = st
        ? `${st.active}|${st.sampleRate}|${st.pcmBits}|${st.pcmEncodingLabel}|${st.activeDriver}|${st.activeRouteKind}|${st.btCodecName}|${st.btSampleRateHz}|${st.btBitsPerSample}|${st.btCodecVerified}|${st.usbConnected}|${st.activeDeviceName}|${Boolean(st.dsdActive)}|${st.dsdFormatLabel || ''}|${Boolean(st.dsdDopLocked)}|${st.usedFormatLabel || ''}|${st.outputFormatLabel || ''}`
        : 'none';
      if (nativeSig !== lastNativeSig) {
        lastNativeSig = nativeSig;
        setNativeDirectState(st ? { ...st } : null);
      }

      if (audioEngine.configVersion !== lastConfigVer) {
        lastConfigVer = audioEngine.configVersion;
        setVolume(audioEngine.volume);
        setIsMuted(audioEngine.isMuted);
        setPreAmpDb(audioEngine.preAmpGainDb);
        setLimiterEnabled(audioEngine.limiterEnabled);
        setSubConfig({ ...audioEngine.subConfig });
        setDolbyConfig({ ...audioEngine.dolbyConfig });
        setViperConfig({ ...audioEngine.viperConfig });
        setBinauralConfig({ ...audioEngine.binauralConfig });
        setMidSideConfig({ ...audioEngine.midSideConfig });
        setDacConfig({ ...audioEngine.dacConfig });
        setBluetoothConfig({ ...audioEngine.bluetoothConfig });
        setTransitionConfig({ ...audioEngine.transitionConfig });
        setEqBands([...audioEngine.eqBands]);
        setParametricEqConfig({ ...audioEngine.parametricEqConfig });
        deviceProfileManagerRef.current?.scheduleAutoSaveForCurrentDevice(
          audioEngine.getDeviceAudioProfileSettings()
        );
      }

      const nextSmartDj = audioEngine.getSmartDjStatus();
      setSmartDjState((prev) =>
        prev.currentBpm === nextSmartDj.currentBpm &&
        prev.nextBpm === nextSmartDj.nextBpm &&
        prev.isAnalyzingBpm === nextSmartDj.isAnalyzingBpm &&
        prev.smartDjEnabled === nextSmartDj.smartDjEnabled &&
        prev.tempoSyncEnabled === nextSmartDj.tempoSyncEnabled &&
        prev.bars === nextSmartDj.bars &&
        prev.activeTempoSyncRatio === nextSmartDj.activeTempoSyncRatio
          ? prev
          : nextSmartDj
      );
    });

    // 3b. Google Drive auth prompt + async embedded cover/lyrics enrichment
    audioEngine.setDriveHandlers({
      onDriveAuthRequired: (track, reason) => {
        pendingDrivePlayTrackRef.current = track;
        setDriveAuthReason(reason);
        setIsDriveModalOpen(true);
      },
      onTrackMetadataEnriched: (trackId, patch) => {
        setTracks((prev) =>
          prev.map((item) => (item.id === trackId ? { ...item, ...patch } : item))
        );
        setCurrentTrack((prev) =>
          prev && prev.id === trackId ? { ...prev, ...patch } : prev
        );
        const found = tracksRef.current.find((item) => item.id === trackId);
        if (found && found.sourceType !== 'demo') {
          void MusicDatabase.saveTracks([{ ...found, ...patch }]);
        }
      },
    });

    // Flush library metadata snapshot if app moves to background
    const handleBackgroundFlush = () => {
      if (document.hidden) {
        const fileTracks = tracksRef.current.filter((t) => t.sourceType !== 'demo');
        if (fileTracks.length > 0) {
          MusicDatabase.saveTracks(fileTracks);
        }
      }
    };
    document.addEventListener('visibilitychange', handleBackgroundFlush);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', handleBackgroundFlush);
    };
  }, []);

  // Poll & listen for real-time audio hardware changes (Bluetooth codec / USB DAC / Wired / Sample rate)
  useEffect(() => {
    let cancelled = false;
    let lastWinDefaultId = '';
    let lastHwInfoSig = '';
    let lastNativeStateSig = '';

    const refreshLiveHardware = async () => {
      try {
        const diag = audioEngine.getContextDiagnostics();
        const info = await NativeBridge.getAudioHardwareInfo(
          diag.sampleRate || audioEngine.getHardwareSampleRate(),
          diag.baseLatency
        );
        if (!cancelled) {
          if (NativeBridge.isWindowsExe() && info.activeWinDefaultId) {
            if (info.activeWinDefaultId !== lastWinDefaultId) {
              lastWinDefaultId = info.activeWinDefaultId;
              await audioEngine.syncWindowsAudioOutput(
                info.activeWinDefaultId,
                info.activeWinDefaultName,
                false
              );
            }
          }
          const hwSig = `${info.nativeSampleRateHz}|${info.activeBluetooth?.deviceName || ''}|${info.activeBluetooth?.codecName || ''}|${info.activeUsbDac?.deviceName || ''}|${info.activeWinDefaultId || ''}|${info.activeWinDefaultName || ''}|${info.activeWinBitsPerSample || 0}|${info.outputDevices?.length || 0}`;
          if (hwSig !== lastHwInfoSig) {
            const hadPrev = lastHwInfoSig !== '';
            lastHwInfoSig = hwSig;
            setHardwareInfo(info);
            if (hadPrev) {
              void deviceProfileManagerRef.current?.detectActiveOutputDevice();
            }
          }
          const nextRate = audioEngine.getHardwareSampleRate();
          setHardwareSampleRate((prev) => (prev === nextRate ? prev : nextRate));
          if (NativeBridge.isNativeApk()) {
            const st = NativeBridge.nativeGetPlaybackState();
            if (st) {
              const stSig = `${st.active}|${st.isPlaying}|${st.sampleRate}|${st.pcmBits}|${st.activeDriver}|${st.activeRouteKind}|${st.btCodecName}|${st.activeDeviceName}`;
              if (stSig !== lastNativeStateSig) {
                lastNativeStateSig = stSig;
                setNativeDirectState(st);
              }
            }
          }
        }
      } catch {}
    };

    refreshLiveHardware();
    const intervalMs = NativeBridge.isNativeApk() || NativeBridge.isWindowsExe() ? 4500 : 10000;
    const pollTimer = window.setInterval(() => {
      if (!document.hidden) {
        refreshLiveHardware();
      }
    }, intervalMs);

    const handleDeviceChange = () => {
      refreshLiveHardware();
    };
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);
    window.addEventListener('aurasub-hw-changed', handleDeviceChange);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      window.removeEventListener('aurasub-hw-changed', handleDeviceChange);
    };
  }, [
    isPlaying,
    currentTrack?.id,
    dacConfig.outputDriver,
    dacConfig.sampleRateMode,
    dacConfig.sampleFormatMode,
    dacConfig.targetSampleRate,
    dacConfig.usbDacMode,
    bluetoothConfig.codec,
    isSettingsOpen,
  ]);

  // Bluetooth & Audio Output Auto Profile Manager (enumerateDevices + devicechange + native hw events)
  useEffect(() => {
    const showProfileNotice = (msg: string) => {
      setDeviceProfileNotice(msg);
      if (profileNoticeTimerRef.current) {
        window.clearTimeout(profileNoticeTimerRef.current);
      }
      profileNoticeTimerRef.current = window.setTimeout(() => {
        setDeviceProfileNotice(null);
      }, 4200);
    };

    const manager = new DeviceAudioProfileManager(
      (settings, deviceLabel, reason) => {
        audioEngine.applyDeviceAudioProfile(settings);
        const msg =
          reason === 'auto'
            ? `${deviceLabel} bağlandı · Kayıtlı ses profili otomatik yüklendi`
            : `${deviceLabel} ses profili uygulandı`;
        showProfileNotice(msg);
      },
      (deviceLabel) => {
        audioEngine.applyHeadphoneProfile('flat');
        showProfileNotice(`${deviceLabel} · Varsayılan (Flat) profil yüklendi`);
      }
    );
    deviceProfileManagerRef.current = manager;
    setDeviceProfileState(manager.getState());
    const unsubscribe = manager.subscribe((nextState) => {
      setDeviceProfileState(nextState);
    });
    void manager.initDeviceListener();

    return () => {
      unsubscribe();
      manager.destroy();
      deviceProfileManagerRef.current = null;
      if (profileNoticeTimerRef.current) {
        window.clearTimeout(profileNoticeTimerRef.current);
      }
    };
  }, []);

  const activeAutoEqLabel = React.useMemo(() => {
    const pid = parametricEqConfig.selectedProfileId;
    if (!pid || pid === 'flat') return 'Flat';
    if (pid === 'custom_imported') return 'AutoEQ .txt';
    const match = AUTO_EQ_DATABASE.find((p) => p.id === pid);
    if (match) return match.name;
    return pid.replace(/_/g, ' ');
  }, [parametricEqConfig.selectedProfileId]);

  const realAudioQuality = React.useMemo(
    () =>
      resolveRealAudioQuality({
        currentTrack,
        dacConfig,
        bluetoothConfig,
        nativeDirect: nativeDirectState,
        hardwareInfo,
        hardwareSampleRate,
        isPlaying,
        t,
      }),
    [currentTrack, dacConfig, bluetoothConfig, nativeDirectState, hardwareInfo, hardwareSampleRate, isPlaying, t]
  );

  const volumeRef = React.useRef(volume);
  volumeRef.current = volume;

  const handlePlayPause = async () => {
    if (audioEngine.isPlaying) {
      audioEngine.pause();
    } else if (currentTrack) {
      await audioEngine.play();
    }
  };
  const handlePlayPauseRef = React.useRef(handlePlayPause);
  handlePlayPauseRef.current = handlePlayPause;

  // Keyboard controls (registered once for zero listener churn)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayPauseRef.current();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        audioEngine.seek(audioEngine.currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        audioEngine.seek(Math.max(0, audioEngine.currentTime - 5));
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        audioEngine.setVolume(Math.min(1, volumeRef.current + 0.05));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        audioEngine.setVolume(Math.max(0, volumeRef.current - 0.05));
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        audioEngine.toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectTrack = async (track: AudioTrack) => {
    setCurrentTrack(track);
    MusicDatabase.saveLastTrackId(track.id);
    await audioEngine.setTrack(track);
    await audioEngine.play();
  };

  const handleNextTrack = async () => {
    if (tracks.length === 0) return;
    if (isShuffle) {
      const randomIndex = Math.floor(Math.random() * tracks.length);
      handleSelectTrack(tracks[randomIndex]);
      return;
    }
    const currentIndex = tracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIndex = (currentIndex + 1) % tracks.length;
    handleSelectTrack(tracks[nextIndex]);
  };
  const handleNextTrackRef = React.useRef(handleNextTrack);
  handleNextTrackRef.current = handleNextTrack;

  const handlePreviousTrack = async () => {
    if (tracks.length === 0) return;
    if (audioEngine.currentTime > 3) {
      audioEngine.seek(0);
      return;
    }
    const currentIndex = tracks.findIndex((t) => t.id === currentTrack?.id);
    const prevIndex = (currentIndex - 1 + tracks.length) % tracks.length;
    handleSelectTrack(tracks[prevIndex]);
  };
  const handlePreviousTrackRef = React.useRef(handlePreviousTrack);
  handlePreviousTrackRef.current = handlePreviousTrack;

  // Sleep Timer Countdown Engine (wall-clock based, decoupled from audio currentTime updates)
  const sleepTargetEndMsRef = React.useRef<number | null>(null);
  const sleepFadeBaseVolumeRef = React.useRef<number | null>(null);
  const sleepTimerRef = React.useRef(sleepTimer);
  sleepTimerRef.current = sleepTimer;

  useEffect(() => {
    if (!sleepTimer.isActive) {
      sleepTargetEndMsRef.current = null;
      return;
    }

    if (sleepTargetEndMsRef.current === null) {
      sleepTargetEndMsRef.current =
        Date.now() + Math.max(0, sleepTimerRef.current.remainingSeconds) * 1000;
    }

    const tick = () => {
      const targetMs = sleepTargetEndMsRef.current;
      const latest = sleepTimerRef.current;
      if (targetMs === null || !latest.isActive) return;

      const nextSec = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));

      if (nextSec > 0) {
        if (latest.fadeOut && nextSec <= 15) {
          if (sleepFadeBaseVolumeRef.current === null) {
            sleepFadeBaseVolumeRef.current = audioEngine.volume;
          }
          const factor = Math.max(0.05, nextSec / 15);
          audioEngine.setVolume(sleepFadeBaseVolumeRef.current * factor);
        }

        setSleepTimer((prev) => {
          if (!prev.isActive || prev.remainingSeconds === nextSec) return prev;
          return { ...prev, remainingSeconds: nextSec };
        });
        return;
      }

      // Countdown reached 0: check if we should wait for the current track to finish
      if (latest.stopOnTrackEnd && audioEngine.isPlaying) {
        const liveDur = audioEngine.duration || 0;
        const livePos = audioEngine.currentTime || 0;
        const trackRemaining = liveDur - livePos;
        if (liveDur > 0 && trackRemaining > 3) {
          setSleepTimer((prev) => {
            if (!prev.isActive || prev.remainingSeconds === 0) return prev;
            return { ...prev, remainingSeconds: 0 };
          });
          return;
        }
      }

      // Complete! Stop playback and restore pre-fade volume cleanly outside state updater
      sleepTargetEndMsRef.current = null;
      audioEngine.pause();
      if (sleepFadeBaseVolumeRef.current !== null) {
        audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
        sleepFadeBaseVolumeRef.current = null;
      }

      if (latest.powerSaveOnComplete) {
        setPowerSaveReason(t.sleepCompletedReason);
        setIsPowerSavingMode(true);
      }

      setSleepTimer((prev) => ({
        ...prev,
        isActive: false,
        remainingSeconds: prev.durationMinutes * 60,
      }));
    };

    tick();
    const interval = setInterval(tick, 500);
    const handleVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [sleepTimer.isActive]);

  const handleStartSleepTimer = (
    minutes: number,
    options?: { stopOnTrackEnd?: boolean; fadeOut?: boolean; powerSaveOnComplete?: boolean }
  ) => {
    const totalSec = Math.max(60, minutes * 60);
    if (sleepFadeBaseVolumeRef.current !== null) {
      audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
      sleepFadeBaseVolumeRef.current = null;
    }
    sleepTargetEndMsRef.current = Date.now() + totalSec * 1000;
    const updated: SleepTimerConfig = {
      isActive: true,
      durationMinutes: minutes,
      remainingSeconds: totalSec,
      totalSeconds: totalSec,
      stopOnTrackEnd: options?.stopOnTrackEnd ?? sleepTimer.stopOnTrackEnd,
      fadeOut: options?.fadeOut ?? sleepTimer.fadeOut,
      powerSaveOnComplete: options?.powerSaveOnComplete ?? sleepTimer.powerSaveOnComplete,
    };
    setSleepTimer(updated);
    try {
      localStorage.setItem('aurasub_sleeptimer_config', JSON.stringify(updated));
    } catch {}
  };

  const handleCancelSleepTimer = () => {
    sleepTargetEndMsRef.current = null;
    if (sleepFadeBaseVolumeRef.current !== null) {
      audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
      sleepFadeBaseVolumeRef.current = null;
    } else {
      audioEngine.setVolume(volume);
    }
    setSleepTimer((prev) => ({
      ...prev,
      isActive: false,
      remainingSeconds: prev.durationMinutes * 60,
    }));
  };

  const handleExtendSleepTimer = (additionalMinutes: number) => {
    const addSec = additionalMinutes * 60;
    const now = Date.now();
    const baseMs = sleepTargetEndMsRef.current !== null
      ? Math.max(now, sleepTargetEndMsRef.current)
      : now;
    const nextEndMs = baseMs + addSec * 1000;
    sleepTargetEndMsRef.current = nextEndMs;
    const nextRemainingSec = Math.max(0, Math.ceil((nextEndMs - now) / 1000));
    if (nextRemainingSec > 15 && sleepFadeBaseVolumeRef.current !== null) {
      audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
      sleepFadeBaseVolumeRef.current = null;
    }
    setSleepTimer((prev) => ({
      ...prev,
      isActive: true,
      remainingSeconds: nextRemainingSec,
      totalSeconds: prev.totalSeconds + addSec,
      durationMinutes: Math.round((prev.totalSeconds + addSec) / 60),
    }));
  };

  const handleUpdateSleepTimerOptions = (options: Partial<SleepTimerConfig>) => {
    setSleepTimer((prev) => {
      const next = { ...prev, ...options };
      try {
        localStorage.setItem('aurasub_sleeptimer_config', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleTriggerPowerSavingNow = () => {
    audioEngine.pause();
    setPowerSaveReason(t.powerSaveManualReason);
    setIsPowerSavingMode(true);
  };

  const formatRemainingMmSs = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Connect native Android notification panel, lock screen controls and crossfade transitions (stable ref binding)
  const sleepTrackEndReasonRef = React.useRef(t.sleepTrackEndReason);
  sleepTrackEndReasonRef.current = t.sleepTrackEndReason;

  useEffect(() => {
    audioEngine.setMediaCallbacks({
      onPlay: () => handlePlayPauseRef.current(),
      onPause: () => handlePlayPauseRef.current(),
      onNext: () => {
        const latestSleep = sleepTimerRef.current;
        if (latestSleep.isActive && latestSleep.remainingSeconds <= 0 && latestSleep.stopOnTrackEnd) {
          sleepTargetEndMsRef.current = null;
          audioEngine.pause();
          if (sleepFadeBaseVolumeRef.current !== null) {
            audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
            sleepFadeBaseVolumeRef.current = null;
          } else {
            audioEngine.setVolume(volumeRef.current);
          }
          if (latestSleep.powerSaveOnComplete) {
            setPowerSaveReason(sleepTrackEndReasonRef.current);
            setIsPowerSavingMode(true);
          }
          setSleepTimer((prev) => ({
            ...prev,
            isActive: false,
            remainingSeconds: prev.durationMinutes * 60,
          }));
          return;
        }
        handleNextTrackRef.current();
      },
      onPrevious: () => handlePreviousTrackRef.current(),
      onSeek: (seconds) => audioEngine.seek(seconds),
      onTrackTransition: (track) => {
        const latestSleep = sleepTimerRef.current;
        if (latestSleep.isActive && latestSleep.remainingSeconds <= 0 && latestSleep.stopOnTrackEnd) {
          sleepTargetEndMsRef.current = null;
          audioEngine.pause();
          if (sleepFadeBaseVolumeRef.current !== null) {
            audioEngine.setVolume(sleepFadeBaseVolumeRef.current);
            sleepFadeBaseVolumeRef.current = null;
          } else {
            audioEngine.setVolume(volumeRef.current);
          }
          if (latestSleep.powerSaveOnComplete) {
            setPowerSaveReason(sleepTrackEndReasonRef.current);
            setIsPowerSavingMode(true);
          }
          setSleepTimer((prev) => ({
            ...prev,
            isActive: false,
            remainingSeconds: prev.durationMinutes * 60,
          }));
          return;
        }
        setCurrentTrack(track);
      },
    });
  }, []);

  // Synchronize queue for buffer-ahead preloading and gapless transitions
  useEffect(() => {
    audioEngine.setPlaylistContext(tracks, currentTrack?.id || null, {
      isShuffle,
      repeatMode,
    });
  }, [tracks, currentTrack, isShuffle, repeatMode]);

  // Automatically resolve embedded or online 1000x1000 album cover if missing or unrenderable
  const attemptedCoverTrackIds = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    const track = currentTrack;
    if (!track || track.sourceType === 'demo') return;
    if (isUsableCoverUrl(track.coverUrl)) return;
    if (attemptedCoverTrackIds.current.has(track.id)) return;
    attemptedCoverTrackIds.current.add(track.id);

    let cancelled = false;
    (async () => {
      // 1. Try native embedded picture inside local FLAC/MP3 first (supports file path or content:// URI)
      const embeddedSource = track.nativePath || track.contentUri;
      let resolvedUrl = embeddedSource
        ? NativeBridge.extractEmbeddedCoverDataUrl(embeddedSource)
        : undefined;
      let resolvedArtist: string | undefined;
      let resolvedAlbum: string | undefined;

      // 2. Fallback to online iTunes / Deezer high-res artwork lookup
      if (!resolvedUrl) {
        const meta = await searchOnlineMetadata(track.title, track.artist);
        if (meta?.coverUrl) {
          resolvedUrl = meta.coverUrl;
          resolvedArtist = meta.artist;
          resolvedAlbum = meta.album;
        }
      }

      if (cancelled || !resolvedUrl) return;

      const patch: Partial<AudioTrack> = { coverUrl: resolvedUrl };
      if (
        resolvedArtist &&
        (!track.artist ||
          track.artist === 'Bilinmeyen Sanatçı' ||
          track.artist === t.unknownArtist ||
          track.artist === '<unknown>')
      ) {
        patch.artist = resolvedArtist;
      }
      if (
        resolvedAlbum &&
        (!track.album ||
          track.album === 'Telefon Hafızası' ||
          track.album === 'Bilinmeyen Albüm' ||
          track.album === t.localFilesFolder ||
          track.album === t.unknownAlbum)
      ) {
        patch.album = resolvedAlbum;
      }

      setTracks((prev) =>
        prev.map((t) => (t.id === track.id ? { ...t, ...patch } : t))
      );
      setCurrentTrack((prev) =>
        prev && prev.id === track.id ? { ...prev, ...patch } : prev
      );
      audioEngine.updateCurrentTrackMetadata(track.id, patch);

      if (track.sourceType === 'file') {
        await MusicDatabase.saveTracks([{ ...track, ...patch }]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.coverUrl]);

  useEffect(() => {
    if (!NativeBridge.isNativeApk()) return;
    let cancelled = false;
    const title = currentTrack?.title || 'AURA Hi RES Müzik Çalar';
    const artist = currentTrack?.artist || 'Hi-Res Audio';
    const rawCover = currentTrack?.coverUrl || '';
    const coverCandidate = isUsableCoverUrl(rawCover) ? rawCover : '';

    if (coverCandidate.startsWith('blob:')) {
      NativeBridge.updateWidgetState(title, artist, isPlaying, '');
      void NativeBridge.resolveNativeCoverUrl(coverCandidate).then((resolved) => {
        if (cancelled) return;
        NativeBridge.updateWidgetState(title, artist, isPlaying, resolved);
      });
    } else {
      NativeBridge.updateWidgetState(title, artist, isPlaying, coverCandidate);
    }

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist, currentTrack?.coverUrl, isPlaying]);

  const handleAddFiles = async (fileList: FileList) => {
    const newTracks: AudioTrack[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const track = await createTrackFromFile(file);
      newTracks.push(track);
    }
    if (newTracks.length > 0) {
      userModifiedLibraryRef.current = true;
      const keyFor = (t: AudioTrack) => (t.nativePath || t.id).toLowerCase();
      const currentTracks = tracksRef.current;
      const byKey = new Map<string, AudioTrack>();
      const nextList: AudioTrack[] = [];

      for (const nt of newTracks) {
        const k = keyFor(nt);
        if (!byKey.has(k)) {
          byKey.set(k, nt);
          nextList.push(nt);
        }
      }
      for (const existing of currentTracks) {
        const k = keyFor(existing);
        if (!byKey.has(k)) {
          byKey.set(k, existing);
          nextList.push(existing);
        }
      }

      setTracks(nextList);
      setSavedCount(nextList.filter((t) => t.sourceType !== 'demo').length);
      await MusicDatabase.saveTracks(newTracks);
      handleSelectTrack(newTracks[0]);
    }
  };

  const handleDriveTracksImported = async (
    importedTracks: AudioTrack[],
    playFirst = false
  ) => {
    if (importedTracks.length === 0) return;
    userModifiedLibraryRef.current = true;
    const keyFor = (t: AudioTrack) =>
      (t.nativePath || t.driveFileId || t.id).toLowerCase();
    const currentTracks = tracksRef.current;
    const byKey = new Map<string, AudioTrack>();
    const nextList: AudioTrack[] = [];

    for (const nt of importedTracks) {
      const k = keyFor(nt);
      if (!byKey.has(k)) {
        byKey.set(k, nt);
        nextList.push(nt);
      }
    }
    for (const existing of currentTracks) {
      const k = keyFor(existing);
      if (!byKey.has(k)) {
        byKey.set(k, existing);
        nextList.push(existing);
      }
    }

    setTracks(nextList);
    setSavedCount(nextList.filter((t) => t.sourceType !== 'demo').length);
    await MusicDatabase.saveTracks(importedTracks);
    if (playFirst && importedTracks[0]) {
      await handleSelectTrack(importedTracks[0]);
    }
  };

  const handleTracksScanned = async (
    scannedTracks: AudioTrack[],
    options?: { replaceExisting?: boolean; selectedFolders?: string[] }
  ) => {
    if (options?.selectedFolders) {
      setSelectedMusicFolders(options.selectedFolders);
      try {
        localStorage.setItem('aurasub_selected_folders', JSON.stringify(options.selectedFolders));
      } catch {}
    }

    if (scannedTracks.length === 0) return;

    userModifiedLibraryRef.current = true;
    const currentTracks = tracksRef.current;
    const keyFor = (t: AudioTrack) => (t.nativePath || t.contentUri || t.id).toLowerCase();
    const mergedMap = new Map<string, AudioTrack>();
    for (const existing of currentTracks) {
      mergedMap.set(keyFor(existing), existing);
    }

    const nextList: AudioTrack[] = [];
    const seenKeys = new Set<string>();

    for (const incoming of scannedTracks) {
      const k = keyFor(incoming);
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);

      const prevTrack = mergedMap.get(k);
      if (prevTrack) {
        nextList.push({
          ...prevTrack,
          ...incoming,
          file: incoming.file || prevTrack.file,
          coverUrl: incoming.coverUrl || prevTrack.coverUrl,
          lyrics: incoming.lyrics || prevTrack.lyrics,
          syncedLyrics:
            incoming.syncedLyrics && incoming.syncedLyrics.length > 0
              ? incoming.syncedLyrics
              : prevTrack.syncedLyrics,
          lrcFileName: incoming.lrcFileName || prevTrack.lrcFileName,
          hasSeparateLrc: incoming.hasSeparateLrc || prevTrack.hasSeparateLrc,
          duration: incoming.duration > 0 ? incoming.duration : prevTrack.duration,
        });
      } else {
        nextList.push(incoming);
      }
    }

    if (!options?.replaceExisting) {
      for (const existing of currentTracks) {
        const k = keyFor(existing);
        if (!seenKeys.has(k)) {
          seenKeys.add(k);
          nextList.push(existing);
        }
      }
    }

    setTracks(nextList);
    const fileTracks = nextList.filter((t) => t.sourceType !== 'demo');
    setSavedCount(fileTracks.length);

    if (options?.replaceExisting) {
      await MusicDatabase.clearAll();
    }
    await MusicDatabase.saveTracks(fileTracks.length > 0 ? fileTracks : scannedTracks);
    handleSelectTrack(nextList[0] || scannedTracks[0]);
  };

  const handleClearLibrary = async () => {
    userModifiedLibraryRef.current = true;
    setSelectedMusicFolders([]);
    try {
      localStorage.removeItem('aurasub_selected_folders');
    } catch {}
    await MusicDatabase.clearAll();
    setSavedCount(0);
    setTracks([]);
    setCurrentTrack(null);
    audioEngine.clearTrack();
  };

  const handleRemoveTrack = async (trackId: string) => {
    userModifiedLibraryRef.current = true;
    await MusicDatabase.removeTrack(trackId);
    const remaining = tracksRef.current.filter((t) => t.id !== trackId);
    setTracks(remaining);
    setSavedCount(remaining.filter((t) => t.sourceType !== 'demo').length);
    if (currentTrack?.id === trackId) {
      if (remaining.length > 0) {
        handleSelectTrack(remaining[0]);
      } else {
        setCurrentTrack(null);
        audioEngine.clearTrack();
      }
    }
  };

  const handleUpdateLyrics = async (trackId: string, newLyrics: string, lrcFileName?: string) => {
    const parsed = parseLrcLyrics(newLyrics);
    const updated = tracks.map((t) => {
      if (t.id === trackId) {
        return {
          ...t,
          lyrics: newLyrics,
          syncedLyrics: parsed,
          lrcFileName: lrcFileName || t.lrcFileName,
          hasSeparateLrc: !!(lrcFileName || t.hasSeparateLrc),
        };
      }
      return t;
    });

    setTracks(updated);
    if (currentTrack?.id === trackId) {
      setCurrentTrack({
        ...currentTrack,
        lyrics: newLyrics,
        syncedLyrics: parsed,
        lrcFileName: lrcFileName || currentTrack.lrcFileName,
        hasSeparateLrc: !!(lrcFileName || currentTrack.hasSeparateLrc),
      });
    }

    // Persist updated lyrics in IndexedDB & local dedicated lyric store
    const target = updated.find((t) => t.id === trackId);
    if (target) {
      await MusicDatabase.saveTracks([target]);
      await MusicDatabase.saveTrackLyric(trackId, newLyrics, lrcFileName);
    }
  };

  const handleUpdateCover = async (trackId: string, coverUrl: string) => {
    const updated = tracks.map((t) => {
      if (t.id === trackId) {
        return { ...t, coverUrl };
      }
      return t;
    });
    setTracks(updated);
    if (currentTrack?.id === trackId) {
      setCurrentTrack({ ...currentTrack, coverUrl });
      audioEngine.updateCurrentTrackMetadata(trackId, { coverUrl });
    }
    const target = updated.find((t) => t.id === trackId);
    if (target && target.sourceType !== 'demo') {
      await MusicDatabase.saveTracks([target]);
    }
  };

  const handleToggleLike = (trackId: string) => {
    setLikedTrackIds((prev) => {
      const next = prev.includes(trackId)
        ? prev.filter((id) => id !== trackId)
        : [trackId, ...prev];
      try {
        localStorage.setItem('aurasub_liked_tracks', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleShufflePlaySubset = async (subset?: AudioTrack[]) => {
    const pool = subset && subset.length > 0 ? subset : tracks;
    if (pool.length === 0) return;
    setIsShuffle(true);
    try {
      localStorage.setItem('aurasub_is_shuffle', 'true');
    } catch {}
    const pick = pool[Math.floor(Math.random() * pool.length)];
    await handleSelectTrack(pick);
  };

  const handleSelectView = (view: 'player' | 'library' | 'video') => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      data-theme={currentTheme}
      data-color-mode={colorMode}
      data-design={designSkin}
      className={`aura-shell text-[#f2efeb] flex flex-col w-full max-w-full overflow-x-hidden transition-colors duration-300 relative ${
        activeView === 'player'
          ? designSkin === 'liquid_glass' || designSkin === 'bento_spatial'
            ? 'h-[100dvh] overflow-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:h-auto lg:min-h-screen lg:overflow-visible lg:pb-24'
            : 'h-[100dvh] overflow-hidden pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:h-auto lg:min-h-screen lg:overflow-visible lg:pb-24'
          : 'min-h-screen pb-36'
      }`}
    >
      {/* Clean Header (Brand + Language, Design Studio & Dark/Light Mode) */}
      <Header
        activeView={activeView}
        onSelectView={handleSelectView}
        onOpenSettings={() => handleOpenSettingsWithTab('subwoofer')}
        onOpenDesignStudio={() => setIsDesignStudioOpen(true)}
        colorMode={colorMode}
        onToggleColorMode={handleToggleColorMode}
        designSkin={designSkin}
      />

      <main
        className={`flex-1 min-h-0 max-w-6xl w-full mx-auto px-3 sm:px-6 flex flex-col ${
          activeView === 'player'
            ? 'py-1 lg:py-5 justify-center lg:justify-start lg:gap-5'
            : 'py-3 sm:py-5 gap-5'
        }`}
      >
        {activeView === 'player' ? (
          <>
            {/* Desktop DAC / Audio Status Ribbon */}
            <div className="hidden lg:block">
              <StreamTelemetry
                currentTrack={currentTrack}
                dacConfig={dacConfig}
                subConfig={subConfig}
                dolbyConfig={dolbyConfig}
                viperConfig={viperConfig}
                bluetoothConfig={bluetoothConfig}
                transitionConfig={transitionConfig}
                hardwareSampleRate={hardwareSampleRate}
                limiterEnabled={limiterEnabled}
                realQuality={realAudioQuality}
                onOpenSettings={() => handleOpenSettingsWithTab('output')}
                onOpenDolbySettings={() => handleOpenSettingsWithTab('dolby')}
                onOpenViperSettings={() => handleOpenSettingsWithTab('viper')}
              />
            </div>

            {/* Main Stage: Single-Viewport Mobile Player + Desktop Side Analyzers */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center lg:items-start">
              {/* Primary Player Stage */}
              <section
                id="player"
                className="h-full lg:h-auto lg:col-span-7 w-full flex flex-col items-center justify-center min-h-0"
              >
                <NowPlayingCoverCard
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  onPlayPause={handlePlayPause}
                  onNext={handleNextTrack}
                  onPrevious={handlePreviousTrack}
                  onSeek={(seconds) => audioEngine.seek(seconds)}
                  onOpenLyricsModal={() => setIsLyricsOpen(true)}
                  isShuffle={isShuffle}
                  onToggleShuffle={() => {
                    setIsShuffle((prev) => {
                      const next = !prev;
                      try {
                        localStorage.setItem('aurasub_is_shuffle', String(next));
                      } catch {}
                      return next;
                    });
                  }}
                  repeatMode={repeatMode}
                  onCycleRepeat={() => {
                    setRepeatMode((prev) => {
                      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
                      try {
                        localStorage.setItem('aurasub_repeat_mode', next);
                      } catch {}
                      return next;
                    });
                  }}
                  onOpenSettings={(tab) =>
                    handleOpenSettingsWithTab((tab as SettingsTabId) || 'subwoofer')
                  }
                  onOpenPlaylist={() => handleSelectView('library')}
                  sleepTimerActive={sleepTimer.isActive}
                  sleepTimerRemaining={formatRemainingMmSs(sleepTimer.remainingSeconds)}
                  isLiked={currentTrack ? likedTrackIds.includes(currentTrack.id) : false}
                  onToggleLike={handleToggleLike}
                  cutoffHz={subConfig.cutoffHz}
                  subwooferEnabled={subConfig.enabled}
                  isPowerSaving={isPowerSavingMode}
                  dacBitDepth={dacConfig.bitDepth}
                  nativePcmBits={
                    nativeDirectState?.active ? nativeDirectState.pcmBits : undefined
                  }
                  realQuality={realAudioQuality}
                  designSkin={designSkin}
                  coverAuraSync={coverAuraSync}
                  cdSpinEnabled={cdSpinEnabled}
                  trackBpm={smartDjState.currentBpm}
                  isAnalyzingBpm={smartDjState.isAnalyzingBpm}
                  smartDjEnabled={smartDjState.smartDjEnabled}
                  activeTempoSyncRatio={smartDjState.activeTempoSyncRatio}
                  activeAutoEqLabel={activeAutoEqLabel}
                  activeAutoEqEnabled={parametricEqConfig.enabled}
                  onOpenAutoEqSheet={() => setIsAutoEqSheetOpen(true)}
                />
              </section>

              {/* Desktop Secondary Stage: VU Meters & FFT Spectrum */}
              <aside className="hidden lg:flex lg:col-span-5 flex-col gap-4 w-full">
                <div className="flex flex-col gap-1.5">
                  <span className="label-industrial text-[10px] text-[#f2efeb]/60 tracking-wider px-1">
                    {t.stereoVuMeters}
                  </span>
                  <AnalogVuMeters isPowerSaving={isPowerSavingMode} />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="label-industrial text-[10px] text-[#f2efeb]/60 tracking-wider px-1">
                    {t.fftSpectrumTitle}
                  </span>
                  <SpectrumVisualizer
                    cutoffHz={subConfig.cutoffHz}
                    subwooferEnabled={subConfig.enabled}
                    isPowerSaving={isPowerSavingMode}
                  />
                </div>
              </aside>
            </div>
          </>
        ) : activeView === 'video' ? (
          /* Dedicated 8K UHD & All-Format Video Player Section */
          <VideoPlayerView
            onRequestStopMusic={() => {
              if (audioEngine.isPlaying) {
                audioEngine.pause();
              }
            }}
          />
        ) : (
          /* Dedicated Organized Music Library (Kitaplık) View */
          <MusicLibrary
            tracks={tracks}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            likedTrackIds={likedTrackIds}
            onToggleLike={handleToggleLike}
            onSelectTrack={handleSelectTrack}
            onRemoveTrack={handleRemoveTrack}
            onAddFiles={handleAddFiles}
            onOpenScanner={() => {
              setScannerInitialMode('main');
              setIsScannerOpen(true);
            }}
            onOpenFolderPicker={() => {
              setScannerInitialMode('folderPicker');
              setIsScannerOpen(true);
            }}
            onOpenGoogleDrive={() => {
              setDriveAuthReason(null);
              setIsDriveModalOpen(true);
            }}
            selectedFolders={selectedMusicFolders}
            onShufflePlayAll={handleShufflePlaySubset}
          />
        )}
      </main>

      {/* Floating Mini-Player Bar when browsing Kitaplık */}
      {activeView === 'library' && (
        <MiniPlayerBar
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onPlayPause={handlePlayPause}
          onNext={handleNextTrack}
          onOpenPlayer={() => handleSelectView('player')}
        />
      )}

      {/* Persistent Bottom Navigation Dock */}
      <PowerampBottomDock
        activeView={activeView}
        onSelectView={handleSelectView}
        onOpenAudioSettings={(tab) => handleOpenSettingsWithTab(tab)}
        onOpenScanner={() => {
          setScannerInitialMode('main');
          setIsScannerOpen(true);
        }}
        designSkin={designSkin}
      />

      {/* Quick Design & Theme Switcher Studio */}
      <DesignStudioModal
        isOpen={isDesignStudioOpen}
        onClose={() => setIsDesignStudioOpen(false)}
        designSkin={designSkin}
        onSelectDesignSkin={handleSelectDesignSkin}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        colorMode={colorMode}
        onChangeColorMode={handleChangeColorMode}
        coverAuraSync={coverAuraSync}
        onToggleCoverAuraSync={handleToggleCoverAuraSync}
        cdSpinEnabled={cdSpinEnabled}
        onToggleCdSpin={handleToggleCdSpin}
        onOpenFullThemeSettings={() => handleOpenSettingsWithTab('theme_rgb')}
      />

      {/* Unified Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        colorMode={colorMode}
        onChangeColorMode={handleChangeColorMode}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        designSkin={designSkin}
        onSelectDesignSkin={handleSelectDesignSkin}
        coverAuraSync={coverAuraSync}
        onToggleCoverAuraSync={handleToggleCoverAuraSync}
        cdSpinEnabled={cdSpinEnabled}
        onToggleCdSpin={handleToggleCdSpin}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        subConfig={subConfig}
        onSubConfigChange={(updates) => audioEngine.setSubwooferConfig(updates)}
        dolbyConfig={dolbyConfig}
        onDolbyConfigChange={(updates) => audioEngine.setDolbyConfig(updates)}
        onApplyDolbyProfile={(profile) => audioEngine.applyDolbyProfile(profile)}
        onResetDolby={() => audioEngine.resetDolbyConfig()}
        viperConfig={viperConfig}
        onViperConfigChange={(updates) => audioEngine.setViperConfig(updates)}
        onApplyViperProfile={(profile) => audioEngine.applyViperProfile(profile)}
        onResetViper={() => audioEngine.resetViperConfig()}
        dacConfig={dacConfig}
        onDacConfigChange={(updates) => audioEngine.setDacConfig(updates)}
        bluetoothConfig={bluetoothConfig}
        onSelectBluetoothCodec={(codec) => audioEngine.setBluetoothCodec(codec)}
        onToggleHardwareBypass={(enabled) => audioEngine.setHardwareBypass(enabled)}
        onToggleUsbDacMode={(enabled) => audioEngine.setUsbDacMode(enabled)}
        onSelectUsbDevice={(device) => audioEngine.setUsbDacDevice(device)}
        hardwareSampleRate={audioEngine.getHardwareSampleRate()}
        audioDiagnostics={audioEngine.getContextDiagnostics()}
        transitionConfig={transitionConfig}
        onTransitionConfigChange={(updates) => audioEngine.setTransitionConfig(updates)}
        eqBands={eqBands}
        onBandChange={(idx, gain) => audioEngine.setEqualizerGain(idx, gain)}
        onApplyPreset={(id) => audioEngine.applyEqPreset(id)}
        onResetEq={() => audioEngine.resetEq()}
        preAmpDb={preAmpDb}
        onPreAmpChange={(db) => audioEngine.setPreAmp(db)}
        limiterEnabled={limiterEnabled}
        onLimiterToggle={() => audioEngine.setLimiter(!limiterEnabled)}
        parametricEqConfig={parametricEqConfig}
        onParametricEqChange={(cfg) => audioEngine.setParametricEqConfig(cfg)}
        onApplyHeadphoneProfile={(pid) => audioEngine.applyHeadphoneProfile(pid)}
        onImportAutoEqTxt={(txt) => audioEngine.importAutoEqTxt(txt)}
        onUpdateParametricBand={(idx, patch) => audioEngine.updateParametricBand(idx, patch)}
        onAddParametricBand={() => audioEngine.addParametricBand()}
        onRemoveParametricBand={(idx) => audioEngine.removeParametricBand(idx)}
        binauralConfig={binauralConfig}
        onBinauralConfigChange={(updates) => audioEngine.setBinauralConfig(updates)}
        midSideConfig={midSideConfig}
        onMidSideConfigChange={(updates) => audioEngine.setMidSideConfig(updates)}
        realAudioQuality={realAudioQuality}
        currentTrack={currentTrack}
        deviceProfileState={deviceProfileState}
        onSaveDeviceProfile={() =>
          deviceProfileManagerRef.current?.saveProfileForCurrentDevice(
            audioEngine.getDeviceAudioProfileSettings()
          )
        }
        onAutoSwitchDeviceProfile={(enabled) =>
          deviceProfileManagerRef.current?.setAutoSwitchEnabled(enabled)
        }
        onDeleteDeviceProfile={(deviceId) =>
          deviceProfileManagerRef.current?.deleteProfile(deviceId)
        }
        onApplySavedDeviceProfile={(deviceId) =>
          deviceProfileManagerRef.current?.applyProfileById(deviceId)
        }
        onRefreshAudioDevices={() =>
          void deviceProfileManagerRef.current?.detectActiveOutputDevice()
        }
        initialTab={settingsTab}
        sleepTimerConfig={sleepTimer}
        onStartSleepTimer={handleStartSleepTimer}
        onCancelSleepTimer={handleCancelSleepTimer}
        onExtendSleepTimer={handleExtendSleepTimer}
        onUpdateSleepTimerOptions={handleUpdateSleepTimerOptions}
        onTriggerPowerSavingNow={handleTriggerPowerSavingNow}
        onOpenMusicScanner={() => {
          setScannerInitialMode('main');
          setIsScannerOpen(true);
        }}
        onInternalTracksAdded={handleTracksScanned}
        onAddFiles={handleAddFiles}
        onOpenMobileTest={() => setIsMobileTestOpen(true)}
      />

      {/* Synchronized Lyrics & Fullscreen Editor Modal */}
      <LyricsModal
        isOpen={isLyricsOpen}
        onClose={() => setIsLyricsOpen(false)}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onSeek={(sec) => audioEngine.seek(sec)}
        onUpdateLyrics={handleUpdateLyrics}
        onUpdateCover={handleUpdateCover}
      />

      {/* Mobile QR & APK Builder Modal */}
      <MobileTestModal
        isOpen={isMobileTestOpen}
        onClose={() => setIsMobileTestOpen(false)}
      />

      {/* Automatic Music Folder Scanner Modal */}
      <MusicScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onTracksAdded={handleTracksScanned}
        onClearLibrary={handleClearLibrary}
        savedTrackCount={savedCount}
        existingTracks={tracks}
        selectedFolders={selectedMusicFolders}
        initialMode={scannerInitialMode}
        onUpdateTracks={(updated) => {
          setTracks(updated);
          MusicDatabase.saveTracks(updated);
          if (currentTrack) {
            const found = updated.find((t) => t.id === currentTrack.id);
            if (found) {
              setCurrentTrack(found);
              audioEngine.updateCurrentTrackMetadata(found.id, found);
            }
          }
        }}
      />

      {/* Google Drive Cloud Audio Browser & Streaming Modal */}
      <GoogleDriveModal
        isOpen={isDriveModalOpen}
        onClose={() => {
          setIsDriveModalOpen(false);
          setDriveAuthReason(null);
        }}
        authPromptReason={driveAuthReason}
        onImportTracks={handleDriveTracksImported}
        onAuthRestored={() => {
          const pending = pendingDrivePlayTrackRef.current;
          pendingDrivePlayTrackRef.current = null;
          setDriveAuthReason(null);
          if (pending) {
            setIsDriveModalOpen(false);
            void handleSelectTrack(pending);
          }
        }}
      />

      {/* OLED Low-Power Sleep & Screen Dimming Overlay */}
      <PowerSavingOverlay
        isOpen={isPowerSavingMode}
        onWake={() => setIsPowerSavingMode(false)}
        onResumePlayback={async () => {
          setIsPowerSavingMode(false);
          await audioEngine.play();
        }}
        lastTrack={currentTrack}
        stoppedReason={powerSaveReason}
      />

      {/* Quick Headphone AutoEQ Bottom Sheet & Bundled Database */}
      <QuickAutoEqSheet
        isOpen={isAutoEqSheetOpen}
        onClose={() => setIsAutoEqSheetOpen(false)}
        parametricEqConfig={parametricEqConfig}
        activeDeviceLabel={deviceProfileState.currentDeviceLabel}
        onToggleEnabled={() => {
          audioEngine.setParametricEqConfig({
            ...parametricEqConfig,
            enabled: !parametricEqConfig.enabled,
          });
          setParametricEqConfig({ ...audioEngine.parametricEqConfig });
        }}
        onSelectDatabaseProfile={(entry) => {
          audioEngine.applyAutoEqDatabaseProfile(entry);
          setParametricEqConfig({ ...audioEngine.parametricEqConfig });
          deviceProfileManagerRef.current?.saveProfileForCurrentDevice(
            audioEngine.getDeviceAudioProfileSettings()
          );
        }}
        onSelectFlat={() => {
          audioEngine.applyHeadphoneProfile('flat');
          setParametricEqConfig({ ...audioEngine.parametricEqConfig });
          deviceProfileManagerRef.current?.saveProfileForCurrentDevice(
            audioEngine.getDeviceAudioProfileSettings()
          );
        }}
        onImportTxt={(text) => {
          const ok = audioEngine.importAutoEqTxt(text);
          if (ok) {
            setParametricEqConfig({ ...audioEngine.parametricEqConfig });
            deviceProfileManagerRef.current?.saveProfileForCurrentDevice(
              audioEngine.getDeviceAudioProfileSettings()
            );
          }
          return ok;
        }}
      />

      {/* Non-blocking Device Audio Profile Auto-Load Banner */}
      {deviceProfileNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-2xl bg-[#0a1b14]/95 border border-emerald-500/45 text-emerald-100 shadow-xl shadow-emerald-950/50 backdrop-blur-md flex items-center gap-2.5 pointer-events-none animate-in fade-in duration-150"
        >
          <Headphones className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold truncate">{deviceProfileNotice}</span>
        </div>
      )}
    </div>
  );
}
