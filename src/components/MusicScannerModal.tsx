import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Folder,
  FolderOpen,
  FolderSearch,
  FolderTree,
  HardDrive,
  Loader2,
  Music,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
  Globe,
  Check,
  Search,
  AlertCircle,
  Smartphone,
  ArrowLeft,
  ChevronRight,
  CornerLeftUp,
} from 'lucide-react';
import {
  processScannedFileList,
  scanDirectoryViaApi,
  matchLyricFilesToLibrary,
} from '../utils/folderScanner';
import { batchEnrichTracksMetadata, searchOnlineMetadata } from '../utils/metadataFetcher';
import { MusicDatabase } from '../utils/musicDatabase';
import {
  DeviceMusicFolderInfo,
  DeviceStorageRootInfo,
  DirectoryBrowseResult,
  NativeBridge,
} from '../utils/nativeBridge';
import { AudioTrack } from '../types/audio';
import { useLanguage } from '../i18n/LanguageContext';

interface MusicScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTracksAdded: (
    newTracks: AudioTrack[],
    options?: { replaceExisting?: boolean; selectedFolders?: string[] }
  ) => void;
  onClearLibrary: () => void;
  savedTrackCount: number;
  existingTracks?: AudioTrack[];
  onUpdateTracks?: (updatedTracks: AudioTrack[]) => void;
  selectedFolders?: string[];
  initialMode?: 'main' | 'folderPicker';
}

export const MusicScannerModal: React.FC<MusicScannerModalProps> = ({
  isOpen,
  onClose,
  onTracksAdded,
  onClearLibrary,
  savedTrackCount,
  existingTracks = [],
  onUpdateTracks,
  selectedFolders = [],
  initialMode = 'main',
}) => {
  const { t } = useLanguage();
  const [isScanning, setIsScanning] = useState(false);
  const [currentStatusText, setCurrentStatusText] = useState('');
  const [foundCount, setFoundCount] = useState(0);
  const [matchedLyricsCount, setMatchedLyricsCount] = useState(0);
  const [scanComplete, setScanComplete] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [matchedDetails, setMatchedDetails] = useState<
    Array<{ trackTitle: string; lrcFileName: string }>
  >([]);

  // Selective folder scan options
  const [selectiveFolderOnly, setSelectiveFolderOnly] = useState(selectedFolders.length > 0);
  const [replaceExistingOnFolderScan, setReplaceExistingOnFolderScan] = useState(true);
  const [includeSubfolders, setIncludeSubfolders] = useState(true);

  // Android Native Interactive Folder Browser state
  const [showNativeFolderPicker, setShowNativeFolderPicker] = useState(false);
  const [folderPickerTab, setFolderPickerTab] = useState<'detected' | 'browse'>('detected');
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [deviceRoots, setDeviceRoots] = useState<DeviceStorageRootInfo[]>([]);
  const [deviceFolders, setDeviceFolders] = useState<DeviceMusicFolderInfo[]>([]);
  const [folderSearchQuery, setFolderSearchQuery] = useState('');
  const [pickedFolderPaths, setPickedFolderPaths] = useState<string[]>(selectedFolders);
  const [browseState, setBrowseState] = useState<DirectoryBrowseResult | null>(null);

  const isNativeApk = NativeBridge.isNativeApk();
  const isWindowsExe = NativeBridge.isWindowsExe();

  const folderInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);

  const loadNativeFolders = async () => {
    setIsLoadingFolders(true);
    setScanError(null);
    try {
      const res = await NativeBridge.listDeviceMusicFolders();
      if (res.permissionDenied) {
        setScanError(
          'Depolama izni verilmedi. Klasörleri listeleyebilmek için lütfen Android izin penceresinden "Müzik ve Ses" erişimine izin verin.'
        );
      } else {
        setDeviceRoots(res.roots);
        setDeviceFolders(res.folders);
      }
      const rootBrowse = await NativeBridge.listDirectoryChildren(res.roots[0]?.path || '');
      if (!rootBrowse.permissionDenied) {
        setBrowseState(rootBrowse);
      }
    } catch (e) {
      console.warn('loadNativeFolders error:', e);
    } finally {
      setIsLoadingFolders(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setPickedFolderPaths(selectedFolders);
    setScanError(null);
    if (initialMode === 'folderPicker') {
      setSelectiveFolderOnly(true);
      if (isNativeApk) {
        setShowNativeFolderPicker(true);
        loadNativeFolders();
      } else {
        setShowNativeFolderPicker(false);
      }
    } else {
      setSelectiveFolderOnly(selectedFolders.length > 0);
      setShowNativeFolderPicker(false);
    }
  }, [isOpen, initialMode]);

  const filteredDeviceFolders = useMemo(() => {
    const q = folderSearchQuery.trim().toLowerCase();
    if (!q) return deviceFolders;
    return deviceFolders.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.displayPath.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q)
    );
  }, [deviceFolders, folderSearchQuery]);

  if (!isOpen) return null;

  const togglePickedFolder = (path: string) => {
    setPickedFolderPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleBrowseDirectory = async (dirPath: string) => {
    setIsLoadingFolders(true);
    try {
      const res = await NativeBridge.listDirectoryChildren(dirPath);
      if (res.permissionDenied) {
        setScanError('Depolama izni gerekli. Lütfen "Müzik ve Ses" iznini onaylayın.');
      } else {
        setBrowseState(res);
      }
    } finally {
      setIsLoadingFolders(false);
    }
  };

  // Scan ONLY selected native Android folder(s)
  const handleScanPickedNativeFolders = async (overridePaths?: string[]) => {
    const targets = overridePaths && overridePaths.length > 0 ? overridePaths : pickedFolderPaths;
    if (targets.length === 0) {
      setScanError('Lütfen taramak istediğiniz en az bir klasör seçin.');
      return;
    }

    setIsScanning(true);
    setScanComplete(false);
    setScanError(null);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);
    setCurrentStatusText(
      `Sadece seçili ${targets.length} klasör taranıyor (${targets
        .map((p) => p.split('/').pop() || p)
        .join(', ')})...`
    );

    try {
      const result = await NativeBridge.scanSpecificFolders(targets, includeSubfolders);
      setIsScanning(false);

      if (result.permissionDenied) {
        setScanError(
          'Dahili depolama izni verilmedi. Lütfen Android izin penceresinden "Müzik ve Ses" erişimine izin verin.'
        );
        return;
      }

      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(result.matchedLyricsCount);

      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks, {
          replaceExisting: replaceExistingOnFolderScan,
          selectedFolders: targets,
        });
        setShowNativeFolderPicker(false);
        const folderLabel = targets.map((p) => p.split('/').pop() || p).join(', ');
        setScanMessage(
          `"${folderLabel}" klasöründen yalnızca ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC şarkı sözü taranıp kitaplığa yüklendi!`
        );
      } else {
        setScanMessage(
          'Seçili klasörde desteklenen müzik dosyası bulunamadı. "Alt klasörleri de dahil et" seçeneğini açabilir veya başka klasör seçebilirsiniz.'
        );
      }
    } catch (err) {
      console.warn('Selective folder scan failed:', err);
      setIsScanning(false);
      setScanError('Seçili klasör taranırken beklenmeyen bir hata oluştu.');
    }
  };

  // 0. Direct Android Internal Storage OR Windows Music Scan
  const handleInternalStorageScan = async () => {
    if (isWindowsExe) {
      setIsScanning(true);
      setScanComplete(false);
      setScanError(null);
      setFoundCount(0);
      setMatchedLyricsCount(0);
      setScanMessage(null);
      setCurrentStatusText('Windows Müzik & İndirilenler klasörleri taranıyor...');

      try {
        let result = await NativeBridge.scanWindowsDefaultMusic(includeSubfolders);
        if (!result.tracks.length) {
          setCurrentStatusText('Varsayılan klasörlerde parça bulunamadı, Windows klasör seçici açılıyor...');
          result = await NativeBridge.pickWindowsMusicFolder(includeSubfolders);
        }
        setIsScanning(false);
        if (result.canceled) return;

        setScanComplete(true);
        setFoundCount(result.tracks.length);
        setMatchedLyricsCount(result.matchedLyricsCount);

        if (result.tracks.length > 0) {
          onTracksAdded(result.tracks, {
            replaceExisting: false,
            selectedFolders: result.folderPaths,
          });
          setScanMessage(
            `Bilgisayardan ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC şarkı sözü taranıp eklendi!`
          );
        } else {
          setScanMessage('Seçilen Windows klasöründe desteklenen müzik dosyası bulunamadı.');
        }
      } catch (err) {
        console.warn('Windows default scan failed:', err);
        setIsScanning(false);
        setScanError('Windows müzik klasörü taranırken hata oluştu.');
      }
      return;
    }

    if (!NativeBridge.isNativeApk()) {
      await handleNativeDirScan();
      return;
    }

    setIsScanning(true);
    setScanComplete(false);
    setScanError(null);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);
    setCurrentStatusText('Telefonun tüm dahili depolaması & müzik klasörleri taranıyor...');

    try {
      const result = await NativeBridge.scanInternalStorageMusic();
      setIsScanning(false);

      if (result.permissionDenied) {
        setScanError(
          'Dahili depolama izni verilmedi. Lütfen Android izin penceresinden "Müzik ve Ses" erişimine izin verip tekrar deneyin.'
        );
        return;
      }

      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(result.matchedLyricsCount);

      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks, { replaceExisting: false, selectedFolders: [] });
        setScanMessage(
          `Telefon hafızasından ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC şarkı sözü otomatik okunup eklendi!`
        );
      } else {
        setScanMessage(
          'Telefonun dahili depolamasında yeni ses dosyası bulunamadı. Müzik dosyalarınızın Music veya Download klasöründe olduğundan emin olun.'
        );
      }
    } catch (err) {
      console.warn('Internal storage scan failed:', err);
      setIsScanning(false);
      setScanError('Dahili depolama taranırken beklenmeyen bir hata oluştu.');
    }
  };

  const handleWindowsRescanFolders = async (targets: string[]) => {
    setIsScanning(true);
    setScanComplete(false);
    setScanError(null);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);
    setCurrentStatusText('Windows seçili klasörler yeniden taranıyor...');

    try {
      const result = await NativeBridge.scanWindowsSpecificFolders(targets, includeSubfolders);
      setIsScanning(false);
      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(result.matchedLyricsCount);
      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks, {
          replaceExisting: replaceExistingOnFolderScan,
          selectedFolders: targets,
        });
        setScanMessage(
          `Seçili klasörlerden ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC söz yenilendi!`
        );
      } else {
        setScanMessage('Seçili Windows klasöründe müzik dosyası bulunamadı.');
      }
    } catch {
      setIsScanning(false);
      setScanError('Windows klasörü yeniden taranırken hata oluştu.');
    }
  };

  // 1. Open Folder Picker: Native Folder Picker on APK / Windows Explorer on EXE / Web File System Access API
  const handleOpenFolderSelection = async () => {
    if (isWindowsExe) {
      setIsScanning(true);
      setScanComplete(false);
      setScanError(null);
      setCurrentStatusText('Windows klasör seçim penceresi açılıyor...');
      try {
        const result = await NativeBridge.pickWindowsMusicFolder(includeSubfolders);
        setIsScanning(false);
        if (result.canceled) return;
        setScanComplete(true);
        setFoundCount(result.tracks.length);
        setMatchedLyricsCount(result.matchedLyricsCount);
        if (result.tracks.length > 0) {
          onTracksAdded(result.tracks, {
            replaceExisting: replaceExistingOnFolderScan,
            selectedFolders: result.folderPaths,
          });
          const folderLabel = result.folderPaths.map((p) => p.split(/[\\/]/).pop() || p).join(', ');
          setScanMessage(
            `"${folderLabel}" klasöründen ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC söz yüklendi!`
          );
        } else {
          setScanMessage('Seçilen Windows klasöründe desteklenen müzik dosyası bulunamadı.');
        }
      } catch {
        setIsScanning(false);
        setScanError('Windows klasörü taranırken hata oluştu.');
      }
      return;
    }

    if (isNativeApk) {
      setShowNativeFolderPicker(true);
      await loadNativeFolders();
      return;
    }
    await handleNativeDirScan();
  };

  // Scan Directory via modern File System Access API (Music + Lyrics + Covers)
  const handleNativeDirScan = async () => {
    setIsScanning(true);
    setScanComplete(false);
    setScanError(null);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);
    setCurrentStatusText('Klasör seçimi bekleniyor...');

    try {
      const result = await scanDirectoryViaApi(
        (count, name) => {
          setFoundCount(count);
          setCurrentStatusText(`${name} taranıyor...`);
        },
        { includeSubfolders }
      );

      setIsScanning(false);
      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(result.matchedLyricsCount);

      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks, {
          replaceExisting: replaceExistingOnFolderScan,
          selectedFolders: [result.folderName],
        });
        setScanMessage(
          `"${result.folderName}" klasöründen ${result.tracks.length} parça ve ${result.matchedLyricsCount} adet .LRC şarkı sözü taranıp yüklendi!`
        );
      } else {
        setScanMessage(`"${result.folderName}" klasöründe ses dosyası bulunamadı.`);
      }
    } catch (err: any) {
      setIsScanning(false);
      if (err?.message === 'DirectoryPickerNotSupported' || err?.name !== 'AbortError') {
        folderInputRef.current?.click();
      }
    }
  };

  // Unified Single Scan Handler: Music + Lyrics (.LRC)
  const handleUnifiedMusicAndLyricsScan = async () => {
    if (selectiveFolderOnly) {
      await handleOpenFolderSelection();
      return;
    }
    if (isNativeApk || isWindowsExe) {
      await handleInternalStorageScan();
      return;
    }
    multiFileInputRef.current?.click();
  };

  // 2. Scan Directory or Multi-Files (Handles BOTH Music + .LRC matching)
  const handleFolderInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    setIsScanning(true);
    setScanComplete(false);
    setScanError(null);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setMatchedDetails([]);
    setScanMessage(null);

    const isFromDirectoryInput = e.target === folderInputRef.current;
    const files = e.target.files;

    try {
      const result = await processScannedFileList(
        files,
        (processed, total, name) => {
          setFoundCount(processed);
          setCurrentStatusText(`${name} (${processed}/${total})`);
        },
        { includeSubfolders: isFromDirectoryInput ? includeSubfolders : true }
      );

      // Also match any standalone .lrc / .txt files against already-loaded library tracks
      let extraLrcMatches = 0;
      if (existingTracks.length > 0) {
        const lrcMatchResult = await matchLyricFilesToLibrary(files, existingTracks);
        if (lrcMatchResult.matchedCount > 0) {
          extraLrcMatches = lrcMatchResult.matchedCount;
          setMatchedDetails(lrcMatchResult.matchedDetails);
          if (onUpdateTracks) {
            onUpdateTracks(lrcMatchResult.updatedTracks);
          }
        }
      }

      const totalLrc = Math.max(result.matchedLyricsCount, result.matchedLyricsCount + extraLrcMatches);
      setIsScanning(false);
      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(totalLrc);

      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks, {
          replaceExisting: isFromDirectoryInput ? replaceExistingOnFolderScan : false,
          selectedFolders: result.folderName ? [result.folderName] : undefined,
        });
        setScanMessage(
          result.folderName
            ? `"${result.folderName}" klasöründen ${result.tracks.length} parça ve ${totalLrc} şarkı sözü (.lrc) yüklendi!`
            : `${result.tracks.length} müzik ve ${totalLrc} şarkı sözü (.lrc) eşleştirilip eklendi!`
        );
      } else if (extraLrcMatches > 0) {
        setScanMessage(
          `${extraLrcMatches} adet .LRC şarkı sözü dosyası mevcut müziklerle eşleştirildi!`
        );
      } else {
        setScanMessage('Seçilen dosya/klasörde yeni müzik veya eşleşen .LRC bulunamadı.');
      }
    } catch (err) {
      console.warn('Unified file scan error:', err);
      setIsScanning(false);
    }

    e.target.value = '';
  };

  // 4. Automatically Fetch Album Art & Metadata from Internet (iTunes & MusicBrainz)
  const handleEnrichMetadataFromInternet = async () => {
    if (existingTracks.length === 0) return;

    setIsScanning(true);
    setScanComplete(false);
    setScanMessage(null);
    setCurrentStatusText('İnternet üzerinden 1000x1000 24-Bit albüm kapakları ve metadata taranıyor...');

    try {
      const result = await batchEnrichTracksMetadata(
        existingTracks,
        (processed, total, title, matched) => {
          setFoundCount(processed);
          setCurrentStatusText(
            matched
              ? `✓ ${title} için 24-bit albüm kapağı bulundu! (${processed}/${total})`
              : `Aranıyor: ${title} (${processed}/${total})`
          );
        }
      );

      setIsScanning(false);
      setScanComplete(true);
      setScanMessage(
        `${result.updatedCount} parçanın albüm kapağı ve metadata bilgileri internet üzerinden taranıp başarıyla güncellendi!`
      );

      if (onUpdateTracks) {
        onUpdateTracks(result.enrichedTracks);
      }
    } catch (e) {
      console.warn('Metadata enrichment error:', e);
      setIsScanning(false);
    }
  };

  // Single track internet cover fetcher
  const handleFetchSingleTrackCover = async (track: AudioTrack) => {
    try {
      setCurrentStatusText(`${track.title} için kapak aranıyor...`);
      const meta = await searchOnlineMetadata(track.title, track.artist);
      if (meta && meta.coverUrl) {
        track.coverUrl = meta.coverUrl;
        if (meta.artist && (!track.artist || track.artist === 'Bilinmeyen')) track.artist = meta.artist;
        if (meta.album && (!track.album || track.album === 'Bilinmeyen Albüm')) track.album = meta.album;

        if (track.sourceType === 'file') {
          await MusicDatabase.saveTracks([track]);
        }
        if (onUpdateTracks) {
          onUpdateTracks([...existingTracks]);
        }
        setScanMessage(`"${track.title}" için 1000x1000 24-bit albüm kapağı bulundu ve eklendi!`);
      } else {
        setScanComplete(true);
        setScanMessage(`"${track.title}" için internette uygun albüm kapağı bulunamadı.`);
      }
    } catch (e) {
      console.warn('Single cover fetch error:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#17171a] border border-neutral-800 rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl relative flex flex-col gap-4 max-h-[92vh] overflow-y-auto text-[#f2efeb]">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={isScanning}
          className="absolute right-5 top-5 p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors disabled:opacity-30 cursor-pointer"
          aria-label={t.close}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3 pr-8">
          {showNativeFolderPicker ? (
            <button
              type="button"
              onClick={() => setShowNativeFolderPicker(false)}
              className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/50 flex items-center justify-center text-neutral-200 transition-colors cursor-pointer shrink-0"
              title={t.back}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <FolderSearch className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold text-neutral-100 truncate">
              {showNativeFolderPicker ? t.pickFolderBtn : t.scannerTitle}
            </h2>
            <p className="text-xs text-neutral-400">
              {showNativeFolderPicker
                ? 'Yalnızca taramak istediğiniz klasörü veya klasörleri seçin'
                : t.scannerSubtitle}
            </p>
          </div>
        </div>

        {/* Active Scanning Status Banner */}
        {isScanning && (
          <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-center animate-pulse">
            <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
            <div className="text-xs font-bold text-neutral-100">
              İşlem Devam Ediyor... {foundCount > 0 ? `(${foundCount})` : ''}
            </div>
            <div className="text-[11px] font-mono text-neutral-400 truncate max-w-sm">
              {currentStatusText}
            </div>
          </div>
        )}

        {/* Error Banner */}
        {scanError && !isScanning && (
          <div className="bg-rose-500/10 border border-rose-500/30 p-3.5 rounded-2xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <div className="text-xs font-bold text-rose-300">İzin veya Tarama Uyarısı</div>
              <div className="text-[11px] text-neutral-300 leading-relaxed">{scanError}</div>
            </div>
          </div>
        )}

        {/* Success Message Banner */}
        {scanComplete && !isScanning && scanMessage && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-3.5 rounded-2xl flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <div className="text-xs font-bold text-emerald-300">İşlem Başarıyla Tamamlandı!</div>
              <div className="text-[11px] text-neutral-300 leading-relaxed">{scanMessage}</div>
              {matchedDetails.length > 0 && (
                <div className="mt-1 pt-1 border-t border-emerald-500/20 text-[10px] font-mono text-emerald-400/90 flex flex-col gap-0.5">
                  {matchedDetails.slice(0, 4).map((m, idx) => (
                    <div key={idx}>
                      ✓ {m.trackTitle} ⟷ {m.lrcFileName}
                    </div>
                  ))}
                  {matchedDetails.length > 4 && (
                    <div>...ve {matchedDetails.length - 4} parça daha</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* ANDROID NATIVE SELECTIVE FOLDER PICKER VIEW                           */}
        {/* ===================================================================== */}
        {showNativeFolderPicker && isNativeApk ? (
          <div className="flex flex-col gap-3">
            {/* Switch between Detected Music Folders & Full Storage Browser */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-neutral-950 border border-neutral-800">
              <button
                type="button"
                onClick={() => setFolderPickerTab('detected')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  folderPickerTab === 'detected'
                    ? 'bg-amber-400 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <FolderSearch className="w-3.5 h-3.5" />
                <span>Müzik Klasörleri ({deviceFolders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setFolderPickerTab('browse')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  folderPickerTab === 'browse'
                    ? 'bg-amber-400 text-neutral-950'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span>Depolamada Gezin</span>
              </button>
            </div>

            {isLoadingFolders ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-neutral-400 text-xs">
                <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                <span>Telefondaki klasörler taranıyor...</span>
              </div>
            ) : folderPickerTab === 'detected' ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="text"
                      value={folderSearchQuery}
                      onChange={(e) => setFolderSearchQuery(e.target.value)}
                      placeholder="Klasör adı ara (örn: FLAC, Music, Download)..."
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-9 pr-3 py-2 text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={loadNativeFolders}
                    className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/50 text-neutral-300 cursor-pointer"
                    title="Listeyi Yenile"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {filteredDeviceFolders.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-neutral-950 border border-neutral-800 text-center text-xs text-neutral-400 flex flex-col items-center gap-2">
                    <Folder className="w-6 h-6 text-neutral-600" />
                    <span>
                      Müzik içeren klasör bulunamadı. &ldquo;Depolamada Gezin&rdquo; sekmesinden manuel klasör seçebilirsiniz.
                    </span>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto flex flex-col gap-1.5 pr-1">
                    {filteredDeviceFolders.map((folder) => {
                      const isSelected = pickedFolderPaths.includes(folder.path);
                      return (
                        <button
                          key={folder.path}
                          type="button"
                          onClick={() => togglePickedFolder(folder.path)}
                          className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-400/15 border-amber-400/60 text-neutral-100'
                              : 'bg-neutral-950 border-neutral-800/90 hover:border-neutral-700 text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-amber-400 border-amber-400 text-neutral-950'
                                  : 'border-neutral-700 bg-neutral-900'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                            <FolderOpen
                              className={`w-4 h-4 shrink-0 ${
                                isSelected ? 'text-amber-400' : 'text-neutral-500'
                              }`}
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold truncate">{folder.name}</span>
                              <span className="text-[10px] font-mono text-neutral-500 truncate">
                                {folder.displayPath}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-mono">
                            <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-300">
                              {folder.audioCount} {t.tracksUnit}
                            </span>
                            {folder.lrcCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                                {folder.lrcCount} LRC
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              /* Full Storage Directory Browser Tab */
              <div className="flex flex-col gap-2.5">
                {deviceRoots.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {deviceRoots.map((r) => (
                      <button
                        key={r.path}
                        type="button"
                        onClick={() => handleBrowseDirectory(r.path)}
                        className="px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-amber-400/50 text-[11px] font-semibold text-neutral-300 cursor-pointer"
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                )}

                {browseState && (
                  <>
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-neutral-950 border border-neutral-800">
                      <div className="flex items-center gap-2 min-w-0">
                        {browseState.parentPath && (
                          <button
                            type="button"
                            onClick={() => handleBrowseDirectory(browseState.parentPath)}
                            className="p-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 shrink-0 cursor-pointer"
                            title="Üst Klasör"
                          >
                            <CornerLeftUp className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="text-[11px] font-mono text-amber-300 truncate">
                            {browseState.path || '/storage/emulated/0'}
                          </span>
                          <span className="text-[10px] text-neutral-500">
                            Bu klasörde doğrudan {browseState.currentAudioCount} ses dosyası var
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (browseState.path) togglePickedFolder(browseState.path);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                          pickedFolderPaths.includes(browseState.path)
                            ? 'bg-amber-400 text-neutral-950'
                            : 'bg-neutral-900 border border-neutral-700 text-neutral-200 hover:border-amber-400/60'
                        }`}
                      >
                        {pickedFolderPaths.includes(browseState.path) ? 'Seçildi ✓' : 'Bu Klasörü Seç'}
                      </button>
                    </div>

                    <div className="max-h-56 overflow-y-auto flex flex-col gap-1.5 pr-1">
                      {browseState.directories.length === 0 ? (
                        <div className="p-5 rounded-xl bg-neutral-950 border border-neutral-800 text-center text-xs text-neutral-500">
                          Alt klasör yok
                        </div>
                      ) : (
                        browseState.directories.map((dir) => {
                          const isSelected = pickedFolderPaths.includes(dir.path);
                          return (
                            <div
                              key={dir.path}
                              className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                                isSelected
                                  ? 'bg-amber-400/15 border-amber-400/60'
                                  : 'bg-neutral-950 border-neutral-800/90'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => togglePickedFolder(dir.path)}
                                className="p-1 rounded-md cursor-pointer shrink-0"
                                title="Klasörü seç / kaldır"
                              >
                                <div
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                    isSelected
                                      ? 'bg-amber-400 border-amber-400 text-neutral-950'
                                      : 'border-neutral-700 bg-neutral-900'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleBrowseDirectory(dir.path)}
                                className="flex-1 flex items-center justify-between gap-2 text-left min-w-0 py-1 cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <Folder className="w-4 h-4 text-amber-400/80 shrink-0" />
                                  <span className="text-xs font-semibold text-neutral-100 truncate">
                                    {dir.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {dir.directAudioCount > 0 && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 text-neutral-400">
                                      {dir.directAudioCount}
                                    </span>
                                  )}
                                  <ChevronRight className="w-4 h-4 text-neutral-500" />
                                </div>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Scan Mode Toggles */}
            <div className="p-3 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col gap-2">
              <label className="flex items-center justify-between gap-3 cursor-pointer text-xs">
                <span className="text-neutral-200 font-medium">{t.replaceLibraryWithFolderLabel}</span>
                <input
                  type="checkbox"
                  checked={replaceExistingOnFolderScan}
                  onChange={(e) => setReplaceExistingOnFolderScan(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer text-xs">
                <span className="text-neutral-400">{t.includeSubfoldersLabel}</span>
                <input
                  type="checkbox"
                  checked={includeSubfolders}
                  onChange={(e) => setIncludeSubfolders(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>
            </div>

            {/* Footer Actions for Folder Picker */}
            <div className="flex items-center gap-2">
              {pickedFolderPaths.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickedFolderPaths([])}
                  className="px-3 py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-400 text-xs font-semibold cursor-pointer"
                >
                  Temizle
                </button>
              )}
              <button
                type="button"
                disabled={isScanning || pickedFolderPaths.length === 0}
                onClick={() => handleScanPickedNativeFolders()}
                className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-40 cursor-pointer shadow-md shadow-amber-500/20"
              >
                <FolderSearch className="w-4 h-4" />
                <span>
                  {t.scanSelectedFolderOnlyBtn}
                  {pickedFolderPaths.length > 0 ? ` (${pickedFolderPaths.length})` : ''}
                </span>
              </button>
            </div>
          </div>
        ) : (
          /* ===================================================================== */
          /* MAIN SCANNER VIEW (ALL CONTROLS + WEB SELECTIVE FOLDER SCAN)          */
          /* ===================================================================== */
          <>
            {/* Active Selected Folder Summary Banner */}
            {selectedFolders.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 p-3.5 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-bold text-amber-300">
                      {t.selectedFolderActiveLabel} ({selectedFolders.length})
                    </span>
                    <span className="text-[11px] font-mono text-neutral-300 truncate">
                      {selectedFolders.map((p) => p.split(/[\\/]/).pop() || p).join(', ')}
                    </span>
                  </div>
                </div>
                {(isNativeApk || isWindowsExe) && (
                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={() =>
                      isWindowsExe
                        ? handleWindowsRescanFolders(selectedFolders)
                        : handleScanPickedNativeFolders(selectedFolders)
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-400 text-neutral-950 font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t.rescanFolderBtn}</span>
                  </button>
                )}
              </div>
            )}

            {/* Feature Explanations Card */}
            <div className="bg-neutral-950/80 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-2 text-xs text-neutral-300">
              <div className="flex items-center gap-2 text-amber-400 font-bold">
                <Sparkles className="w-4 h-4" />
                <span>Tek Tuşla Müzik + Şarkı Sözü (.LRC) Taraması</span>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Telefonunuzdaki müzikler ve <span className="text-neutral-200 font-semibold">.LRC</span> şarkı sözü dosyaları tek taramada otomatik eşleştirilip kalıcı hafızaya kaydedilir. Albüm kapaklarını internetten ayrı olarak bulabilirsiniz.
              </p>
            </div>

            {/* Hidden inputs */}
            <input
              ref={folderInputRef}
              type="file"
              // @ts-expect-error webkitdirectory is standard in browsers
              webkitdirectory="true"
              directory="true"
              multiple
              onChange={handleFolderInputChange}
              className="hidden"
            />

            <input
              ref={multiFileInputRef}
              type="file"
              accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.opus,.lrc,.txt,audio/*,video/mp4"
              multiple
              onChange={handleFolderInputChange}
              className="hidden"
            />

            {/* Scan Scope Options (All Storage vs Selective Folder) */}
            <div className="p-3.5 rounded-2xl bg-neutral-950 border border-neutral-800 flex flex-col gap-2.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer text-xs">
                <div className="flex flex-col">
                  <span className="text-neutral-100 font-semibold">{t.scanFolderBtn}</span>
                  <span className="text-[10px] text-neutral-500">
                    {selectiveFolderOnly
                      ? 'Sadece seçeceğiniz klasör taranır'
                      : isNativeApk
                      ? 'Telefonun tüm müzik ve .LRC dosyaları taranır'
                      : isWindowsExe
                      ? 'Windows Müzik ve İndirilenler klasörü taranır'
                      : 'Cihazdan çoklu müzik ve .LRC dosyası seçilir'}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={selectiveFolderOnly}
                  onChange={(e) => setSelectiveFolderOnly(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
              </label>

              {selectiveFolderOnly && (
                <div className="pt-2 border-t border-neutral-800/80 flex flex-col gap-2">
                  <label className="flex items-center justify-between gap-3 cursor-pointer text-xs">
                    <span className="text-neutral-300">{t.replaceLibraryWithFolderLabel}</span>
                    <input
                      type="checkbox"
                      checked={replaceExistingOnFolderScan}
                      onChange={(e) => setReplaceExistingOnFolderScan(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 cursor-pointer text-xs">
                    <span className="text-neutral-400">{t.includeSubfoldersLabel}</span>
                    <input
                      type="checkbox"
                      checked={includeSubfolders}
                      onChange={(e) => setIncludeSubfolders(e.target.checked)}
                      className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Unified Action Buttons: 1) Scan Music + Lyrics, 2) Separate Online Album Cover Finder */}
            <div className="flex flex-col gap-3">
              {/* 1. Unified Scan Button (Music + .LRC Lyrics) */}
              <button
                onClick={handleUnifiedMusicAndLyricsScan}
                disabled={isScanning}
                className="flex items-center justify-between w-full py-4 px-4 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold rounded-xl text-xs transition-all shadow-lg shadow-amber-500/20 active:scale-98 disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  {selectiveFolderOnly ? (
                    <FolderOpen className="w-5 h-5 shrink-0" />
                  ) : (
                    <Smartphone className="w-5 h-5 shrink-0" />
                  )}
                  <div className="flex flex-col">
                    <span className="text-[13px] leading-tight">
                      Müzikleri &amp; Şarkı Sözlerini (.LRC) Tara
                    </span>
                    <span className="text-[10px] font-semibold opacity-75">
                      {selectiveFolderOnly
                        ? isWindowsExe
                          ? 'Windows Klasöründen Seç (.FLAC / .MP3 / .LRC)'
                          : t.pickFolderBtn
                        : isNativeApk
                        ? 'Dahili Depolama (Tüm Müzikler + .LRC)'
                        : isWindowsExe
                        ? 'Windows Müzik Klasörlerini Tara (C:\\Users\\...\\Music)'
                        : 'Müzik & .LRC Dosyalarını Seç'}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-mono bg-neutral-950/20 px-2.5 py-1 rounded-lg shrink-0 ml-2">
                  {selectiveFolderOnly ? t.pickFolderBtn : 'TARA'}
                </span>
              </button>

              {/* 2. Separate Internet Album Cover Finder */}
              <button
                onClick={handleEnrichMetadataFromInternet}
                disabled={isScanning || existingTracks.length === 0}
                className="flex items-center justify-between w-full py-3.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-cyan-400 border border-cyan-500/40 font-bold rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>{t.fetchCoversBtn}</span>
                </div>
                <span className="text-[10px] font-mono bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20 shrink-0 ml-2">
                  iTunes HD
                </span>
              </button>
            </div>

            {/* Existing Tracks Preview with Lyric & Cover Status */}
            {existingTracks.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-neutral-800">
                <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center justify-between">
                  <span>Kütüphanedeki Parçalar &amp; Söz / Kapak Durumu ({existingTracks.length})</span>
                </span>

                <div className="max-h-44 overflow-y-auto flex flex-col gap-1.5 p-1">
                  {existingTracks.map((track) => (
                    <div
                      key={track.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-neutral-950 border border-neutral-800 text-xs gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {track.coverUrl ? (
                          <img
                            src={track.coverUrl}
                            alt=""
                            loading="lazy"
                            className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                            <Music className="w-4 h-4 text-neutral-500" />
                          </div>
                        )}
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-neutral-100 truncate">{track.title}</span>
                          <span className="text-[10px] text-neutral-400 truncate">{track.artist}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {track.hasSeparateLrc || track.lyrics ? (
                          <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" />
                            <span>{track.lrcFileName ? track.lrcFileName : 'LRC Gömülü'}</span>
                          </span>
                        ) : (
                          <span className="text-[9px] font-mono text-neutral-500 bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-800">
                            Söz Yok
                          </span>
                        )}

                        <button
                          onClick={() => handleFetchSingleTrackCover(track)}
                          className="p-1 text-neutral-400 hover:text-cyan-400 hover:bg-neutral-800 rounded transition-colors cursor-pointer"
                          title="İnternetten bu parça için kapak ara"
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Database Status & Clear Library */}
        <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2 text-neutral-400">
            <HardDrive className="w-4 h-4 text-neutral-500" />
            <span>
              {t.savedTracksLabel}: <strong className="text-amber-400">{savedTrackCount}</strong>
            </span>
          </div>

          {savedTrackCount > 0 && (
            <button
              onClick={() => {
                if (confirm(`${t.clearLibrary}?`)) {
                  onClearLibrary();
                }
              }}
              className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.clearLibrary}</span>
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold transition-colors cursor-pointer"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
};
