import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Captions,
  Check,
  ExternalLink,
  Film,
  FolderOpen,
  HardDrive,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildVideoAudioSummary,
  classifyVideoResolution,
  createVideoItemsFromFiles,
  formatDurationClock,
  formatFileSizeHuman,
  isSupportedSubtitleFile,
  VIDEO_FILE_ACCEPT,
  VideoItem,
} from '../types/video';
import { NativeBridge } from '../utils/nativeBridge';
import { convertSubtitleTextToVttUrl } from '../utils/srtToVtt';
import { inspectVideoAudioFromFile } from '../utils/videoAudioInspector';
import { VideoDatabase } from '../utils/videoDatabase';

interface VideoPlayerViewProps {
  onRequestStopMusic?: () => void;
}

type AspectMode = 'contain' | 'cover' | 'fill';
type FilterTab = 'all' | 'uhd' | 'mkv_avi' | 'mp4_webm';

const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];

export const VideoPlayerView: React.FC<VideoPlayerViewProps> = ({
  onRequestStopMusic,
}) => {
  const { t } = useLanguage();
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [aspectMode, setAspectMode] = useState<AspectMode>('contain');
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [subtitleBlobUrl, setSubtitleBlobUrl] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Screen & Cinema Color Calibration
  const [showCalibration, setShowCalibration] = useState(false);
  const [brightnessPct, setBrightnessPct] = useState(100);
  const [contrastPct, setContrastPct] = useState(102);
  const [saturationPct, setSaturationPct] = useState(104);

  // UI & scanning status
  const [isScanning, setIsScanning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showControlsHud, setShowControlsHud] = useState(true);
  const [liveFps, setLiveFps] = useState<number | null>(null);
  const [droppedFrames, setDroppedFrames] = useState(0);
  const [audioStreamStatus, setAudioStreamStatus] = useState<'idle' | 'active' | 'silent_codec' | 'muted'>('idle');
  const [outputDevices, setOutputDevices] = useState<{ deviceId: string; label: string }[]>([]);
  const [selectedSinkId, setSelectedSinkId] = useState<string>(() => audioEngine.selectedSinkId || '');
  const [cinemaBassBoost, setCinemaBassBoost] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const hudRevealedByTapRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('mouse');
  const videoAudioCtxRef = useRef<AudioContext | null>(null);
  const videoSourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const videoSourceElRef = useRef<HTMLVideoElement | null>(null);
  const videoBassFilterRef = useRef<BiquadFilterNode | null>(null);
  const videoPreAmpRef = useRef<GainNode | null>(null);

  const isWinExe = NativeBridge.isWindowsExe();
  const isAndroidApk = NativeBridge.isNativeApk();

  // Load persisted video library on mount
  useEffect(() => {
    let mounted = true;
    VideoDatabase.loadVideos().then((saved) => {
      if (!mounted || saved.length === 0) return;
      setVideos(saved);
      setActiveId((prev) => prev || saved[0].id);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeId) || videos[0] || null,
    [videos, activeId]
  );

  const activeAudioSummary = useMemo(
    () => (activeVideo ? buildVideoAudioSummary(activeVideo) : ''),
    [activeVideo]
  );

  // Auto-detect real audio codec/sample rate/channels for saved or native videos if missing
  useEffect(() => {
    if (!activeVideo) return;
    if (activeVideo.audioCodec || activeVideo.audioSampleRate) return;
    let cancelled = false;
    const targetId = activeVideo.id;

    (async () => {
      let detected = {};
      if (activeVideo.file) {
        detected = await inspectVideoAudioFromFile(activeVideo.file);
      } else if (activeVideo.nativePath || activeVideo.contentUri) {
        detected = await NativeBridge.inspectNativeVideoAudio(
          activeVideo.nativePath,
          activeVideo.contentUri
        );
      }
      if (cancelled) return;
      const meta = detected as {
        audioCodec?: string;
        audioSampleRate?: number;
        audioBitDepth?: string;
        audioChannels?: number;
        audioBitrateKbps?: number;
      };
      if (!meta.audioCodec && !meta.audioSampleRate && !meta.audioChannels) return;
      setVideos((prev) => {
        const next = prev.map((v) =>
          v.id === targetId
            ? {
                ...v,
                audioCodec: meta.audioCodec || v.audioCodec,
                audioSampleRate: meta.audioSampleRate || v.audioSampleRate,
                audioBitDepth: meta.audioBitDepth || v.audioBitDepth,
                audioChannels: meta.audioChannels || v.audioChannels,
                audioBitrateKbps: meta.audioBitrateKbps || v.audioBitrateKbps,
              }
            : v
        );
        VideoDatabase.saveVideos(next);
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [activeVideo?.id, activeVideo?.audioCodec, activeVideo?.audioSampleRate, activeVideo?.file, activeVideo?.nativePath, activeVideo?.contentUri]);

  // Regenerate WebVTT URL when active subtitle changes
  useEffect(() => {
    if (subtitleBlobUrl) {
      try {
        URL.revokeObjectURL(subtitleBlobUrl);
      } catch {}
    }
    if (activeVideo?.subtitleText) {
      const url = convertSubtitleTextToVttUrl(
        activeVideo.subtitleText,
        activeVideo.subtitleName || `${activeVideo.title}.srt`
      );
      setSubtitleBlobUrl(url);
    } else {
      setSubtitleBlobUrl(null);
    }
    return () => {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVideo?.id, activeVideo?.subtitleText, activeVideo?.subtitleName]);

  // Refresh audio output devices + apply selected audio output sink (Bluetooth/USB/Speaker)
  const refreshOutputDevices = useCallback(async () => {
    try {
      const list = await navigator.mediaDevices?.enumerateDevices?.();
      if (Array.isArray(list)) {
        const outs = list
          .filter((d) => d.kind === 'audiooutput' && d.deviceId)
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || (d.deviceId === 'default' ? 'Varsayılan Sistem Çıkışı' : `Ses Çıkışı #${idx + 1}`),
          }));
        setOutputDevices(outs);
      }
    } catch {}
    setSelectedSinkId(audioEngine.selectedSinkId || '');
  }, []);

  const syncOutputSink = useCallback(async () => {
    const targetSink = audioEngine.selectedSinkId || '';
    const el = videoRef.current as (HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (el && typeof el.setSinkId === 'function') {
      try {
        await el.setSinkId(targetSink);
      } catch {
        if (targetSink) {
          try {
            await el.setSinkId('');
          } catch {}
        }
      }
    }
    const ctx = videoAudioCtxRef.current as (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (ctx && typeof ctx.setSinkId === 'function') {
      try {
        await ctx.setSinkId(targetSink);
      } catch {}
    }
  }, []);

  useEffect(() => {
    refreshOutputDevices();
    syncOutputSink();
    const onHwChanged = () => {
      refreshOutputDevices();
      syncOutputSink();
    };
    window.addEventListener('aurasub-hw-changed', onHwChanged);
    navigator.mediaDevices?.addEventListener?.('devicechange', onHwChanged);
    return () => {
      window.removeEventListener('aurasub-hw-changed', onHwChanged);
      navigator.mediaDevices?.removeEventListener?.('devicechange', onHwChanged);
    };
  }, [refreshOutputDevices, syncOutputSink, activeVideo?.id]);

  // Live audio stream health check (detects active PCM/FLAC/AAC/Opus/AC3 vs unsupported silent surround codec)
  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & {
      webkitAudioDecodedByteCount?: number;
      audioTracks?: { length: number };
      mozHasAudio?: boolean;
    }) | null;
    if (!el || !activeVideo) {
      setAudioStreamStatus('idle');
      return;
    }
    if (isMuted || volume === 0) {
      setAudioStreamStatus('muted');
      return;
    }
    if (!isPlaying) return;

    const timer = window.setInterval(() => {
      const decodedBytes = Number(el.webkitAudioDecodedByteCount);
      const trackCount = el.audioTracks?.length;
      if ((Number.isFinite(decodedBytes) && decodedBytes > 0) || (trackCount !== undefined && trackCount > 0) || el.mozHasAudio === true) {
        setAudioStreamStatus('active');
        return;
      }
      if (el.currentTime > 1.8 && Number.isFinite(decodedBytes) && decodedBytes === 0 && (!trackCount || trackCount === 0)) {
        setAudioStreamStatus('silent_codec');
      }
    }, 700);
    return () => window.clearInterval(timer);
  }, [activeVideo, isPlaying, isMuted, volume]);

  // Optional same-origin Cinema Bass + Pre-Amp Boost (only engages for blob: or app:// to never taint Android content:// streams)
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    const isSafeOrigin =
      activeVideo.objectUrl.startsWith('blob:') ||
      activeVideo.objectUrl.startsWith('app://') ||
      activeVideo.objectUrl.startsWith('http://localhost') ||
      activeVideo.objectUrl.startsWith('https://localhost');

    if (!cinemaBassBoost || !isSafeOrigin) {
      if (videoBassFilterRef.current) videoBassFilterRef.current.gain.value = 0;
      if (videoPreAmpRef.current) videoPreAmpRef.current.gain.value = 1;
      return;
    }

    try {
      if (!videoAudioCtxRef.current) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        videoAudioCtxRef.current = new AudioCtx({ latencyHint: 'playback' });
      }
      const ctx = videoAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!videoSourceNodeRef.current || videoSourceElRef.current !== el) {
        const src = ctx.createMediaElementSource(el);
        const bass = ctx.createBiquadFilter();
        bass.type = 'lowshelf';
        bass.frequency.value = 85;
        bass.gain.value = 4.5;

        const pre = ctx.createGain();
        pre.gain.value = 1.35;

        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -1.5;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;

        src.connect(bass);
        bass.connect(pre);
        pre.connect(limiter);
        limiter.connect(ctx.destination);

        videoSourceNodeRef.current = src;
        videoSourceElRef.current = el;
        videoBassFilterRef.current = bass;
        videoPreAmpRef.current = pre;
      } else {
        if (videoBassFilterRef.current) videoBassFilterRef.current.gain.value = 4.5;
        if (videoPreAmpRef.current) videoPreAmpRef.current.gain.value = 1.35;
      }
      syncOutputSink();
    } catch {
      // Safely stay on direct hardware output
    }
  }, [cinemaBassBoost, activeVideo, syncOutputSink]);

  useEffect(() => {
    return () => {
      try {
        videoAudioCtxRef.current?.close();
      } catch {}
    };
  }, []);

  // Sync fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsStageFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Live hardware FPS counter using requestVideoFrameCallback (supports 24/30/60/120/144/240+ FPS)
  useEffect(() => {
    setLiveFps(null);
    setDroppedFrames(0);
    const el = videoRef.current as (HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { presentedFrames?: number }) => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;
    if (!el || !isPlaying) return;

    let cancelled = false;
    let rafHandle: number | null = null;
    let lastWindowTs = performance.now();
    let frameCount = 0;

    if (typeof el.requestVideoFrameCallback === 'function') {
      const onFrame = (now: number) => {
        if (cancelled) return;
        frameCount++;
        const dt = now - lastWindowTs;
        if (dt >= 500) {
          const fps = Math.max(1, Math.round((frameCount * 1000) / dt));
          setLiveFps(fps);
          const q = el.getVideoPlaybackQuality?.();
          if (q) setDroppedFrames(q.droppedVideoFrames || 0);
          frameCount = 0;
          lastWindowTs = now;
        }
        rafHandle = el.requestVideoFrameCallback!(onFrame);
      };
      rafHandle = el.requestVideoFrameCallback(onFrame);
      return () => {
        cancelled = true;
        if (rafHandle !== null && typeof el.cancelVideoFrameCallback === 'function') {
          try {
            el.cancelVideoFrameCallback(rafHandle);
          } catch {}
        }
      };
    }

    // Fallback using getVideoPlaybackQuality polling at 600ms
    let prevTotal = el.getVideoPlaybackQuality?.()?.totalVideoFrames || 0;
    const interval = window.setInterval(() => {
      const q = el.getVideoPlaybackQuality?.();
      if (!q) return;
      const now = performance.now();
      const dt = now - lastWindowTs;
      const deltaFrames = q.totalVideoFrames - prevTotal;
      if (dt > 0 && deltaFrames >= 0) {
        setLiveFps(Math.max(0, Math.round((deltaFrames * 1000) / dt)));
        setDroppedFrames(q.droppedVideoFrames || 0);
      }
      prevTotal = q.totalVideoFrames;
      lastWindowTs = now;
    }, 600);
    return () => window.clearInterval(interval);
  }, [activeVideo?.id, isPlaying]);

  // Merge new videos cleanly by path/id and persist
  const mergeVideos = useCallback((incoming: VideoItem[], autoSelectFirst = true) => {
    if (incoming.length === 0) return;
    setVideos((prev) => {
      const map = new Map<string, VideoItem>();
      const keyOf = (v: VideoItem) => (v.nativePath || v.contentUri || v.id).toLowerCase();
      for (const item of prev) {
        map.set(keyOf(item), item);
      }
      for (const item of incoming) {
        const k = keyOf(item);
        const existing = map.get(k);
        if (existing) {
          map.set(k, {
            ...existing,
            ...item,
            width: item.width || existing.width,
            height: item.height || existing.height,
            resolutionTag:
              (item.width || existing.width) > 0
                ? classifyVideoResolution(item.width || existing.width, item.height || existing.height)
                : item.resolutionTag,
            subtitleName: item.subtitleName || existing.subtitleName,
            subtitleText: item.subtitleText || existing.subtitleText,
            audioCodec: item.audioCodec || existing.audioCodec,
            audioSampleRate: item.audioSampleRate || existing.audioSampleRate,
            audioBitDepth: item.audioBitDepth || existing.audioBitDepth,
            audioChannels: item.audioChannels || existing.audioChannels,
            audioBitrateKbps: item.audioBitrateKbps || existing.audioBitrateKbps,
          });
        } else {
          map.set(k, item);
        }
      }
      const next = Array.from(map.values());
      VideoDatabase.saveVideos(next);
      return next;
    });
    if (autoSelectFirst && incoming[0]) {
      setActiveId(incoming[0].id);
      setPlaybackError(null);
    }
  }, []);

  // Handle files dropped or selected via <input>
  const handleImportFileList = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      // Check if standalone subtitle file(s) were picked while a video is active
      const subOnly = files.filter((f) => isSupportedSubtitleFile(f));
      const newVideos = await createVideoItemsFromFiles(files);

      if (newVideos.length > 0) {
        mergeVideos(newVideos, true);
        setStatusMessage(`${newVideos.length} video eklendi (${newVideos[0].format}).`);
      } else if (subOnly.length > 0 && activeVideo) {
        try {
          const text = await subOnly[0].text();
          setVideos((prev) => {
            const next = prev.map((v) =>
              v.id === activeVideo.id
                ? { ...v, subtitleName: subOnly[0].name, subtitleText: text }
                : v
            );
            VideoDatabase.saveVideos(next);
            return next;
          });
          setSubtitlesEnabled(true);
          setStatusMessage(`Altyazı yüklendi: ${subOnly[0].name}`);
        } catch {}
      } else {
        setStatusMessage('Seçilen dosyalar arasında tanınan video veya altyazı (.srt/.vtt) bulunamadı.');
      }
    },
    [activeVideo, mergeVideos]
  );

  // Pick individual video files (Windows native dialog or Web file picker)
  const handlePickVideos = async () => {
    setPlaybackError(null);
    if (isWinExe) {
      setIsScanning(true);
      try {
        const res = await NativeBridge.pickWindowsVideoFiles();
        if (!res.canceled && res.videos.length > 0) {
          mergeVideos(res.videos, true);
          setStatusMessage(`${res.videos.length} video Windows üzerinden eklendi.`);
        }
      } finally {
        setIsScanning(false);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  // Pick a video folder
  const handlePickVideoFolder = async () => {
    setPlaybackError(null);
    if (isWinExe) {
      setIsScanning(true);
      try {
        const res = await NativeBridge.pickWindowsVideoFolder(true);
        if (!res.canceled) {
          if (res.videos.length > 0) {
            mergeVideos(res.videos, true);
            setStatusMessage(`Klasörden ${res.videos.length} video bulundu.`);
          } else {
            setStatusMessage('Seçilen klasörde desteklenen video bulunamadı.');
          }
        }
      } finally {
        setIsScanning(false);
      }
      return;
    }
    if (isAndroidApk) {
      await handleAutoScanDeviceVideos();
      return;
    }
    folderInputRef.current?.click();
  };

  // Auto-scan device Videos + Downloads
  const handleAutoScanDeviceVideos = async () => {
    setPlaybackError(null);
    setIsScanning(true);
    try {
      if (isWinExe) {
        const res = await NativeBridge.scanWindowsDefaultVideos(true);
        if (res.videos.length > 0) {
          mergeVideos(res.videos, true);
          setStatusMessage(`Bilgisayardan ${res.videos.length} video tarandı.`);
        } else {
          setStatusMessage('Videolar ve İndirilenler klasöründe video bulunamadı.');
        }
        return;
      }
      if (isAndroidApk) {
        const res = await NativeBridge.scanAndroidInternalVideos();
        if (res.permissionDenied) {
          setStatusMessage('Android video/medya okuma izni reddedildi. Lütfen Ayarlar > İzinler’den izin verin.');
          return;
        }
        if (res.videos.length > 0) {
          mergeVideos(res.videos, true);
          setStatusMessage(`Telefondan ${res.videos.length} video tarandı.`);
        } else {
          setStatusMessage('Telefon hafızasında video bulunamadı veya dosya seçiciyle ekleyin.');
        }
        return;
      }
      fileInputRef.current?.click();
    } finally {
      setIsScanning(false);
    }
  };

  // Generate an instant built-in GPU test video clip (WebM VP9/VP8) if user wants immediate check
  const handleGenerateTestCinemaClip = async () => {
    if (typeof MediaRecorder === 'undefined') {
      setStatusMessage('Tarayıcı yerleşik test klibi kaydını desteklemiyor; cihazdan video dosyası seçin.');
      return;
    }
    setIsScanning(true);
    setStatusMessage('4K/HD GPU test klibi hazırlanıyor...');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context unavailable');

      const canvasStream = canvas.captureStream(60);
      let combinedStream: MediaStream = canvasStream;
      let testAudioCtx: AudioContext | null = null;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        testAudioCtx = new AudioCtx();
        const dest = testAudioCtx.createMediaStreamDestination();
        const osc = testAudioCtx.createOscillator();
        const gain = testAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, testAudioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, testAudioCtx.currentTime + 1.5);
        gain.gain.setValueAtTime(0.08, testAudioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.02, testAudioCtx.currentTime + 3.0);
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...dest.stream.getAudioTracks(),
        ]);
      } catch {}

      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(combinedStream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          try {
            testAudioCtx?.close();
          } catch {}
          resolve(new Blob(chunks, { type: mime }));
        };
      });

      rec.start();
      let frame = 0;
      const startTs = performance.now();
      const renderLoop = () => {
        const elapsed = performance.now() - startTs;
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const hue = (frame * 3) % 360;
        const grad = ctx.createRadialGradient(
          canvas.width / 2 + Math.sin(frame * 0.05) * 260,
          canvas.height / 2 + Math.cos(frame * 0.04) * 140,
          40,
          canvas.width / 2,
          canvas.height / 2,
          760
        );
        grad.addColorStop(0, `hsla(${hue}, 90%, 58%, 0.55)`);
        grad.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
        grad.addColorStop(1, 'rgba(9, 9, 11, 1)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 2;
        for (let x = 120; x < canvas.width; x += 240) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }

        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 42px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('AURA 8K / 4K CINEMA GPU PIPELINE', canvas.width / 2, canvas.height / 2 - 20);
        ctx.fillStyle = '#f2efeb';
        ctx.font = '26px monospace';
        ctx.fillText(
          `DONANIM TESTI · 1920x1080 @ 60 FPS · ${(elapsed / 1000).toFixed(2)}s`,
          canvas.width / 2,
          canvas.height / 2 + 40
        );

        frame++;
        if (elapsed < 3200) {
          requestAnimationFrame(renderLoop);
        } else {
          rec.stop();
        }
      };
      requestAnimationFrame(renderLoop);

      const blob = await done;
      const file = new File([blob], 'AURA_Cinema_GPU_Test_1080p.webm', { type: mime });
      const created = await createVideoItemsFromFiles([file]);
      if (created.length > 0) {
        created[0].title = 'AURA Cinema GPU Test Klibi';
        created[0].width = 1920;
        created[0].height = 1080;
        created[0].resolutionTag = '1080p FHD';
        if (!created[0].audioCodec) {
          created[0].audioCodec = 'Opus';
          created[0].audioSampleRate = 48000;
          created[0].audioBitDepth = '24';
          created[0].audioChannels = 2;
        }
        mergeVideos(created, true);
        setStatusMessage('Yerleşik GPU test klibi oluşturuldu ve eklendi.');
      }
    } catch {
      setStatusMessage('Test klibi oluşturulamadı.');
    } finally {
      setIsScanning(false);
    }
  };

  // Playback handlers
  const handleTogglePlayPause = useCallback(async () => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    if (el.paused) {
      if (audioEngine.isPlaying) {
        audioEngine.pause();
      }
      onRequestStopMusic?.();
      await syncOutputSink();
      try {
        await el.play();
        setPlaybackError(null);
      } catch (err) {
        setPlaybackError(
          'Tarayıcı / WebView bu dosya biçimini yerleşik dekoder ile başlatamadı. Alttaki "Harici Oynatıcıda Aç" butonunu kullanabilirsiniz.'
        );
        console.warn('Video play failed:', err);
      }
    } else {
      el.pause();
    }
  }, [activeVideo, onRequestStopMusic, syncOutputSink]);

  const handleSeek = (sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(duration || el.duration || 0, sec));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const handleTogglePiP = async () => {
    const el = videoRef.current as (HTMLVideoElement & {
      requestPictureInPicture?: () => Promise<unknown>;
    }) | null;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof el.requestPictureInPicture === 'function') {
        await el.requestPictureInPicture();
      }
    } catch {}
  };

  const handleToggleStageFullscreen = async () => {
    const container = stageRef.current;
    const vid = videoRef.current as (HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
    }) | null;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container && typeof container.requestFullscreen === 'function') {
        await container.requestFullscreen();
      } else if (vid && typeof vid.webkitEnterFullscreen === 'function') {
        vid.webkitEnterFullscreen();
      }
    } catch {}
  };

  const handleSelectVideo = (vid: VideoItem) => {
    setActiveId(vid.id);
    setPlaybackError(null);
    setCurrentTime(0);
    setDuration(vid.duration || 0);
  };

  const handleRemoveVideo = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target?.objectUrl?.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(target.objectUrl);
        } catch {}
      }
      const next = prev.filter((v) => v.id !== id);
      VideoDatabase.saveVideos(next);
      if (activeId === id) {
        setActiveId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleClearVideos = async () => {
    for (const v of videos) {
      if (v.objectUrl?.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(v.objectUrl);
        } catch {}
      }
    }
    setVideos([]);
    setActiveId(null);
    setIsPlaying(false);
    await VideoDatabase.clearVideos();
    setStatusMessage('Video listesi temizlendi.');
  };

  const handleOpenExternal = async () => {
    if (!activeVideo) return;
    const ok = await NativeBridge.openVideoInExternalPlayer(
      activeVideo.nativePath,
      activeVideo.contentUri
    );
    if (!ok) {
      setStatusMessage(
        isWinExe || isAndroidApk
          ? 'Sistem harici oynatıcısı bu dosya yolu için açılamadı.'
          : 'Harici oynatıcı başlatma yalnızca Windows .exe veya Android APK uygulamasında kullanılabilir.'
      );
    }
  };

  // Sync volume & playback rate onto <video>
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
  }, [volume, isMuted, activeVideo?.id]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
  }, [playbackRate, activeVideo?.id]);

  // Keyboard shortcuts when video view is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeek((videoRef.current?.currentTime || 0) + 10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeek((videoRef.current?.currentTime || 0) - 10);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleStageFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        handleTogglePiP();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleTogglePlayPause]);

  // Auto-hide HUD overlays during video playback (both inline & fullscreen); reveal only on interaction
  const clearHudTimer = useCallback(() => {
    if (hudTimerRef.current) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
  }, []);

  const revealHudTemporarily = useCallback(
    (playingOverride?: boolean) => {
      setShowControlsHud(true);
      clearHudTimer();
      const currentlyPlaying = playingOverride ?? isPlaying;
      if (currentlyPlaying) {
        hudTimerRef.current = window.setTimeout(() => {
          setShowControlsHud(false);
        }, 2500);
      }
    },
    [clearHudTimer, isPlaying]
  );

  useEffect(() => {
    if (!activeVideo) {
      clearHudTimer();
      setShowControlsHud(true);
      return;
    }
    if (isPlaying) {
      revealHudTemporarily(true);
    } else {
      clearHudTimer();
      setShowControlsHud(true);
    }
    return () => clearHudTimer();
  }, [isPlaying, activeVideo?.id, isStageFullscreen, revealHudTemporarily, clearHudTimer]);

  // Reveal HUD briefly if the user touches anywhere else in the app while a video is playing
  useEffect(() => {
    if (!activeVideo || !isPlaying) return;
    const onAppTouch = (ev: PointerEvent) => {
      if (stageRef.current && stageRef.current.contains(ev.target as Node)) return;
      if (ev.pointerType !== 'mouse') {
        revealHudTemporarily(true);
      }
    };
    window.addEventListener('pointerdown', onAppTouch, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onAppTouch);
    };
  }, [activeVideo, isPlaying, revealHudTemporarily]);

  // Filter playlist
  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (filterTab === 'uhd') {
        const isHighRes =
          v.resolutionTag === '8K UHD' ||
          v.resolutionTag === '4K UHD' ||
          v.resolutionTag === '2K QHD' ||
          Math.max(v.width, v.height) >= 2400;
        if (!isHighRes) return false;
      } else if (filterTab === 'mkv_avi') {
        if (!['MKV', 'AVI', 'MOV', 'WMV', 'FLV', 'TS', 'VOB', 'DIVX', 'RMVB', 'HEVC'].includes(v.format)) {
          return false;
        }
      } else if (filterTab === 'mp4_webm') {
        if (!['MP4', 'M4V', 'WEBM', 'OGV', '3GP'].includes(v.format)) {
          return false;
        }
      }
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.fileName.toLowerCase().includes(q) ||
        v.format.toLowerCase().includes(q) ||
        v.resolutionTag.toLowerCase().includes(q)
      );
    });
  }, [videos, searchQuery, filterTab]);

  const activeIndex = activeVideo ? videos.findIndex((v) => v.id === activeVideo.id) : -1;

  const handlePlayNextVideo = () => {
    if (videos.length === 0) return;
    const nextIdx = activeIndex >= 0 ? (activeIndex + 1) % videos.length : 0;
    handleSelectVideo(videos[nextIdx]);
  };

  const handlePlayPrevVideo = () => {
    if (videos.length === 0) return;
    const prevIdx = activeIndex > 0 ? activeIndex - 1 : videos.length - 1;
    handleSelectVideo(videos[prevIdx]);
  };

  const aspectClass =
    aspectMode === 'cover'
      ? 'object-cover'
      : aspectMode === 'fill'
      ? 'object-fill'
      : 'object-contain';

  const aspectLabel =
    aspectMode === 'contain' ? 'Orijinal' : aspectMode === 'cover' ? 'Doldur' : 'Tam Uzat';

  const cycleAspectMode = () => {
    setAspectMode((prev) =>
      prev === 'contain' ? 'cover' : prev === 'cover' ? 'fill' : 'contain'
    );
  };

  const cyclePlaybackRate = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(playbackRate);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    setPlaybackRate(next);
  };

  return (
    <div className="w-full flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Hidden native pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={VIDEO_FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleImportFileList(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        // @ts-expect-error webkitdirectory is standard in Chromium/WebView
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleImportFileList(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={subtitleInputRef}
        type="file"
        accept=".srt,.vtt,.ass,.ssa"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f && activeVideo) {
            try {
              const txt = await f.text();
              setVideos((prev) => {
                const next = prev.map((v) =>
                  v.id === activeVideo.id ? { ...v, subtitleName: f.name, subtitleText: txt } : v
                );
                VideoDatabase.saveVideos(next);
                return next;
              });
              setSubtitlesEnabled(true);
              setStatusMessage(`Altyazı eşlendi: ${f.name}`);
            } catch {}
          }
          e.target.value = '';
        }}
      />

      {/* Top Toolbar */}
      <div className="industrial-card rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-amber-400 shrink-0" />
            <h1 className="font-syne text-base sm:text-lg font-extrabold tracking-tight truncate">
              {t.videoPlayerTitle}
            </h1>
          </div>
          <p className="text-xs opacity-65 mt-0.5 truncate">
            8K 4320p · 4K 2160p · HEVC / H.265 · AV1 · VP9 · MKV · MP4 · MOV · AVI · TS · WEBM
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePickVideos}
            disabled={isScanning}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-400 text-neutral-950 hover:brightness-105 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.addVideosBtn}</span>
          </button>

          <button
            type="button"
            onClick={handlePickVideoFolder}
            disabled={isScanning}
            className="min-h-[44px] px-3.5 py-2 rounded-xl btn-industrial-outline text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t.scanVideoFolderBtn}</span>
          </button>

          {(isWinExe || isAndroidApk) && (
            <button
              type="button"
              onClick={handleAutoScanDeviceVideos}
              disabled={isScanning}
              className="min-h-[44px] px-3.5 py-2 rounded-xl btn-industrial-outline text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <HardDrive className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t.scanVideosBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {statusMessage && (
        <div className="industrial-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="truncate">{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            aria-label={t.close}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 12-Column Cinema Stage + Playlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 8 Columns: Hardware Cinema Video Stage */}
        <section className="lg:col-span-8 flex flex-col gap-3 min-w-0">
          <div
            ref={stageRef}
            data-oled-dark="true"
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse') {
                revealHudTemporarily();
              }
            }}
            onPointerDownCapture={(e) => {
              lastPointerTypeRef.current = e.pointerType || 'touch';
              if (isPlaying && !showControlsHud) {
                hudRevealedByTapRef.current = true;
              }
              revealHudTemporarily();
            }}
            onClick={() => {
              if (!activeVideo || playbackError) return;
              if (hudRevealedByTapRef.current) {
                hudRevealedByTapRef.current = false;
                revealHudTemporarily();
                return;
              }
              if (lastPointerTypeRef.current === 'touch' && isPlaying && showControlsHud) {
                clearHudTimer();
                setShowControlsHud(false);
                return;
              }
              revealHudTemporarily();
              handleTogglePlayPause();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              if (e.dataTransfer?.files?.length) {
                handleImportFileList(e.dataTransfer.files);
              }
            }}
            className={`relative w-full bg-black text-white rounded-2xl overflow-hidden border transition-colors shadow-2xl ${
              isStageFullscreen ? 'h-screen rounded-none border-none' : 'aspect-video min-h-[240px]'
            } ${isStageFullscreen && isPlaying && !showControlsHud ? 'cursor-none' : ''} ${
              isDraggingOver ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-white/10'
            }`}
          >
            {activeVideo ? (
              <>
                <video
                  ref={videoRef}
                  key={activeVideo.id}
                  src={activeVideo.objectUrl}
                  playsInline
                  preload="metadata"
                  crossOrigin="anonymous"
                  style={{
                    filter: `brightness(${brightnessPct}%) contrast(${contrastPct}%) saturate(${saturationPct}%)`,
                  }}
                  className={`w-full h-full ${aspectClass} bg-black transition-[filter] duration-150`}
                  onLoadedMetadata={(e) => {
                    const el = e.currentTarget;
                    const vw = el.videoWidth || activeVideo.width || 0;
                    const vh = el.videoHeight || activeVideo.height || 0;
                    const dur = Number.isFinite(el.duration) ? el.duration : activeVideo.duration || 0;
                    setDuration(dur);
                    setPlaybackError(null);
                    syncOutputSink();
                    if (vw > 0 || dur > 0) {
                      const nextTier = vw > 0 ? classifyVideoResolution(vw, vh) : activeVideo.resolutionTag;
                      setVideos((prev) => {
                        const changed = prev.some(
                          (item) =>
                            item.id === activeVideo.id &&
                            (item.width !== vw || item.height !== vh || Math.abs((item.duration || 0) - dur) > 1)
                        );
                        if (!changed) return prev;
                        const next = prev.map((item) =>
                          item.id === activeVideo.id
                            ? {
                                ...item,
                                width: vw || item.width,
                                height: vh || item.height,
                                resolutionTag: nextTier,
                                duration: dur || item.duration,
                              }
                            : item
                        );
                        VideoDatabase.saveVideos(next);
                        return next;
                      });
                    }
                  }}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
                  onPlay={() => {
                    setIsPlaying(true);
                    if (audioEngine.isPlaying) audioEngine.pause();
                    onRequestStopMusic?.();
                  }}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => {
                    setIsPlaying(false);
                    if (videos.length > 1) handlePlayNextVideo();
                  }}
                  onError={() => {
                    setIsPlaying(false);
                    setPlaybackError(
                      `Bu tarayıcı/WebView motoru "${activeVideo.format}" içindeki video veya ses kodeğini doğrudan çözemedi. "Harici Oynatıcıda Aç" ile sisteminizdeki oynatıcıda (VLC / Filmler / MX Player) anında açabilirsiniz.`
                    );
                  }}
                >
                  {subtitleBlobUrl && subtitlesEnabled && (
                    <track
                      kind="subtitles"
                      label={activeVideo.subtitleName || 'Altyazı'}
                      src={subtitleBlobUrl}
                      default
                    />
                  )}
                </video>

                {/* Top Overlay Spec Bar */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute top-0 inset-x-0 p-3 sm:p-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-2 transition-opacity duration-200 ${
                    showControlsHud || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-white truncate">
                      {activeVideo.title}
                    </p>
                    <p className="text-[11px] font-mono-numbers text-amber-300/95 truncate">
                      {activeVideo.resolutionTag}
                      {activeVideo.width > 0 ? ` (${activeVideo.width}×${activeVideo.height})` : ''}
                      {liveFps ? ` · ${liveFps} FPS` : ''}
                      {droppedFrames > 0 ? ` (${droppedFrames} drop)` : ''}
                      {' · '}
                      {activeVideo.format}
                      {activeAudioSummary ? ` · ${activeAudioSummary}` : ''}
                      {' · '}
                      {formatFileSizeHuman(activeVideo.sizeBytes)}
                      {activeVideo.subtitleName ? ` · Altyazı: ${activeVideo.subtitleName}` : ''}
                    </p>
                  </div>

                  {(isWinExe || isAndroidApk) && (
                    <button
                      type="button"
                      onClick={handleOpenExternal}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      title={t.externalPlayerBtn}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.externalPlayerBtn}</span>
                    </button>
                  )}
                </div>

                {/* Codec Fallback Banner Overlay */}
                {playbackError && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 bg-black/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center gap-3 z-20"
                  >
                    <AlertTriangle className="w-9 h-9 text-amber-400" />
                    <p className="text-sm font-bold text-white max-w-md">{activeVideo.fileName}</p>
                    <p className="text-xs text-white/75 max-w-md leading-relaxed">{playbackError}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                      {(isWinExe || isAndroidApk) && (
                        <button
                          type="button"
                          onClick={handleOpenExternal}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-neutral-950 font-bold text-xs flex items-center gap-2 cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>{t.externalPlayerBtn}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPlaybackError(null)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                      >
                        {t.close}
                      </button>
                    </div>
                  </div>
                )}

                {/* Bottom Interactive Transport HUD */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute bottom-0 inset-x-0 p-3 sm:p-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent flex flex-col gap-2 transition-opacity duration-200 ${
                    showControlsHud || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  {/* Timeline Scrubber */}
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-mono-numbers text-white/85 w-12 text-right shrink-0">
                      {formatDurationClock(currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(duration, 1)}
                      step={0.1}
                      value={Math.min(currentTime, Math.max(duration, 1))}
                      onChange={(e) => {
                        revealHudTemporarily();
                        handleSeek(Number(e.target.value));
                      }}
                      aria-label="Video zaman çubuğu"
                      className="flex-1 h-2 accent-amber-400 cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-numbers text-white/70 w-12 shrink-0">
                      {formatDurationClock(duration)}
                    </span>
                  </div>

                  {/* Controls Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={handleTogglePlayPause}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-amber-400 text-neutral-950 flex items-center justify-center hover:brightness-105 cursor-pointer"
                        title={isPlaying ? t.pause : t.play}
                      >
                        {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSeek(currentTime - 10)}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                        title="-10 sn"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSeek(currentTime + 10)}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                        title="+10 sn"
                      >
                        <RotateCw className="w-4 h-4" />
                      </button>

                      {/* Volume */}
                      <div className="flex items-center gap-1.5 pl-1">
                        <button
                          type="button"
                          onClick={() => setIsMuted((m) => !m)}
                          className="min-w-[40px] min-h-[44px] rounded-xl hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                          title={isMuted ? 'Sesi Aç' : 'Sessize Al'}
                        >
                          {isMuted || volume === 0 ? (
                            <VolumeX className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={isMuted ? 0 : volume}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setVolume(val);
                            if (val > 0 && isMuted) setIsMuted(false);
                          }}
                          aria-label="Video ses düzeyi"
                          className="w-16 sm:w-24 accent-amber-400 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={cyclePlaybackRate}
                        className="min-h-[44px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono-numbers font-bold cursor-pointer"
                        title="Oynatma Hızı"
                      >
                        {playbackRate}x
                      </button>

                      <button
                        type="button"
                        onClick={cycleAspectMode}
                        className="min-h-[44px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer hidden sm:flex items-center"
                        title="En-Boy Oranı"
                      >
                        {aspectLabel}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (activeVideo.subtitleText) {
                            setSubtitlesEnabled((s) => !s);
                          } else {
                            subtitleInputRef.current?.click();
                          }
                        }}
                        className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer ${
                          activeVideo.subtitleText && subtitlesEnabled
                            ? 'bg-amber-400/25 text-amber-300 border border-amber-400/40'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                        title={t.loadSubtitleBtn}
                      >
                        <Captions className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowCalibration((c) => !c)}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer ${
                          showCalibration
                            ? 'bg-amber-400/25 text-amber-300'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                        title="Görüntü Kalibrasyonu"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleTogglePiP}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white hidden sm:flex items-center justify-center cursor-pointer"
                        title="Resim İçinde Resim (PiP)"
                      >
                        <PictureInPicture2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleToggleStageFullscreen}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                        title={isStageFullscreen ? t.exitFullscreen : t.fullscreen}
                      >
                        {isStageFullscreen ? (
                          <Minimize2 className="w-4 h-4" />
                        ) : (
                          <Maximize2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              /* Clean Empty Cinema Dropzone */
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-3"
              >
                <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
                  <Upload className="w-7 h-7" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white">{t.noVideosTitle}</h2>
                <p className="text-xs text-white/70 max-w-md leading-relaxed">{t.noVideosDesc}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={handlePickVideos}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-neutral-950 text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t.addVideosBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateTestCinemaClip}
                    disabled={isScanning}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>GPU Test Klibi Oluştur</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Subtitle, Hi-Res Audio Output & Screen Calibration Panel */}
          {(showCalibration || activeVideo) && (
            <div className="industrial-card rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
              {audioStreamStatus === 'silent_codec' && activeVideo && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate sm:whitespace-normal">
                      Bu videodaki özel ses izi (örn. DTS-HD MA / TrueHD / AC-3) tarayıcı dekoderinde sessiz görünüyor — kayıpsız tam ses için harici oynatıcıyı kullanabilirsiniz.
                    </span>
                  </div>
                  {(isWinExe || isAndroidApk) && (
                    <button
                      type="button"
                      onClick={handleOpenExternal}
                      className="min-h-[36px] px-3 rounded-lg bg-amber-400 text-neutral-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t.externalPlayerBtn}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {activeVideo ? (
                    <span className="font-mono-numbers opacity-85">
                      Donanım GPU Akışı · {activeVideo.resolutionTag} · {activeVideo.format}
                      {activeVideo.width > 0 ? ` · ${activeVideo.width}×${activeVideo.height}` : ''}
                      {liveFps ? ` · Canlı ${liveFps} FPS` : ' · 60 / 120+ FPS Hazır'}
                      {activeAudioSummary ? ` · Ses Kalitesi: ${activeAudioSummary}` : ''}
                      {audioStreamStatus === 'active'
                        ? ' · Ses Aktif (Direct)'
                        : audioStreamStatus === 'muted'
                        ? ' · Sessiz'
                        : ''}
                    </span>
                  ) : (
                    <span className="opacity-70">Video seçildiğinde çözünürlük, FPS ve ses çıkışı analizi burada görünür.</span>
                  )}
                </div>

                {activeVideo && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCinemaBassBoost((b) => !b)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        cinemaBassBoost
                          ? 'bg-amber-400 text-neutral-950 font-bold'
                          : 'btn-industrial-outline'
                      }`}
                      title="Sinema Sub-Bas (+4.5dB) & Pre-Amp Güçlendirici"
                    >
                      <Volume2 className={`w-3.5 h-3.5 ${cinemaBassBoost ? 'text-neutral-950' : 'text-amber-400'}`} />
                      <span>Sinema Bas + PreAmp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => subtitleInputRef.current?.click()}
                      className="min-h-[38px] px-3 rounded-xl btn-industrial-outline text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Captions className="w-3.5 h-3.5 text-amber-400" />
                      <span>{activeVideo.subtitleName ? `Altyazı: ${activeVideo.subtitleName}` : t.loadSubtitleBtn}</span>
                    </button>

                    {(isWinExe || isAndroidApk) && (
                      <button
                        type="button"
                        onClick={handleOpenExternal}
                        className="min-h-[38px] px-3 rounded-xl btn-industrial-outline text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                        <span>{t.externalPlayerBtn}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {outputDevices.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                  <span className="opacity-75 font-semibold flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                    <span>Video Ses Çıkışı (BT / USB DAC / Hoparlör)</span>
                  </span>
                  <select
                    value={selectedSinkId || 'default'}
                    onChange={async (e) => {
                      const nextId = e.target.value === 'default' ? '' : e.target.value;
                      setSelectedSinkId(nextId);
                      await audioEngine.setOutputSinkId(nextId);
                      await syncOutputSink();
                    }}
                    className="bg-black/25 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs max-w-xs truncate focus:outline-none focus:border-amber-400/60"
                  >
                    {outputDevices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId} className="bg-neutral-900 text-neutral-100">
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {showCalibration && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between font-mono-numbers">
                      <span>Parlaklık</span>
                      <span>{brightnessPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      value={brightnessPct}
                      onChange={(e) => setBrightnessPct(Number(e.target.value))}
                      className="accent-amber-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between font-mono-numbers">
                      <span>Kontrast</span>
                      <span>{contrastPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={150}
                      value={contrastPct}
                      onChange={(e) => setContrastPct(Number(e.target.value))}
                      className="accent-amber-400 cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    <div className="flex justify-between font-mono-numbers">
                      <span>Canlılık</span>
                      <span>{saturationPct}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={saturationPct}
                        onChange={(e) => setSaturationPct(Number(e.target.value))}
                        className="flex-1 accent-amber-400 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setBrightnessPct(100);
                          setContrastPct(102);
                          setSaturationPct(104);
                        }}
                        className="text-[11px] font-semibold text-amber-400 hover:underline cursor-pointer shrink-0"
                      >
                        Sıfırla
                      </button>
                    </div>
                  </label>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right 4 Columns: Video Library & Format Filter Queue */}
        <aside className="lg:col-span-4 industrial-card rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider opacity-80">
              Video Listesi ({videos.length})
            </h2>
            {videos.length > 0 && (
              <button
                type="button"
                onClick={handleClearVideos}
                className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Temizle</span>
              </button>
            )}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 opacity-50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Video, 8K, MKV, MP4 ara..."
              className="w-full bg-black/20 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-amber-400/60"
            />
          </div>

          {/* Filter Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-black/20 p-1 rounded-xl">
            {(
              [
                ['all', 'Tümü'],
                ['uhd', '8K / 4K'],
                ['mkv_avi', 'MKV / AVI'],
                ['mp4_webm', 'MP4 / WEB'],
              ] as [FilterTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilterTab(id)}
                className={`min-h-[34px] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  filterTab === id
                    ? 'bg-amber-400 text-neutral-950 font-bold'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Video Items List */}
          <div className="flex flex-col gap-1.5 max-h-[460px] overflow-y-auto pr-0.5">
            {filteredVideos.length === 0 ? (
              <div className="py-8 text-center text-xs opacity-60">
                {videos.length === 0
                  ? 'Henüz video eklenmedi. Üstten dosya seçin veya videoyu ekrana sürükleyin.'
                  : 'Arama kriterine uyan video bulunamadı.'}
              </div>
            ) : (
              filteredVideos.map((vid) => {
                const isSelected = activeVideo?.id === vid.id;
                return (
                  <div
                    key={vid.id}
                    onClick={() => handleSelectVideo(vid)}
                    className={`group rounded-xl p-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors border ${
                      isSelected
                        ? 'bg-amber-400/15 border-amber-400/60'
                        : 'bg-black/15 border-transparent hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-white/10 text-amber-400'
                        }`}
                      >
                        {isSelected && isPlaying ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Film className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{vid.title}</p>
                        <p className="text-[11px] font-mono-numbers opacity-70 truncate">
                          {vid.resolutionTag} · {vid.format}
                          {buildVideoAudioSummary(vid) ? ` · ${buildVideoAudioSummary(vid)}` : ''}
                          {' · '}
                          {formatFileSizeHuman(vid.sizeBytes)}
                          {vid.duration > 0 ? ` · ${formatDurationClock(vid.duration)}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleRemoveVideo(vid.id, e)}
                      className="min-w-[34px] min-h-[34px] rounded-lg opacity-50 hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-400 flex items-center justify-center cursor-pointer shrink-0"
                      title="Listeden kaldır"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {videos.length > 1 && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handlePlayPrevVideo}
                className="flex-1 min-h-[40px] rounded-xl btn-industrial-outline text-xs font-semibold justify-center cursor-pointer"
              >
                Önceki Video
              </button>
              <button
                type="button"
                onClick={handlePlayNextVideo}
                className="flex-1 min-h-[40px] rounded-xl btn-industrial-outline text-xs font-semibold justify-center cursor-pointer"
              >
                Sonraki Video
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
