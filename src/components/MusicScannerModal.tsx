import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Disc,
  FolderOpen,
  FolderSearch,
  HardDrive,
  Loader2,
  Music,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
  FileText,
  Globe,
  Image as ImageIcon,
  Check,
  Search,
  AlertCircle,
  Smartphone,
} from 'lucide-react';
import {
  processScannedFileList,
  scanDirectoryViaApi,
  matchLyricFilesToLibrary,
} from '../utils/folderScanner';
import { batchEnrichTracksMetadata, searchOnlineMetadata } from '../utils/metadataFetcher';
import { MusicDatabase } from '../utils/musicDatabase';
import { NativeBridge } from '../utils/nativeBridge';
import { AudioTrack } from '../types/audio';

interface MusicScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTracksAdded: (newTracks: AudioTrack[]) => void;
  onClearLibrary: () => void;
  savedTrackCount: number;
  existingTracks?: AudioTrack[];
  onUpdateTracks?: (updatedTracks: AudioTrack[]) => void;
}

export const MusicScannerModal: React.FC<MusicScannerModalProps> = ({
  isOpen,
  onClose,
  onTracksAdded,
  onClearLibrary,
  savedTrackCount,
  existingTracks = [],
  onUpdateTracks,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [currentStatusText, setCurrentStatusText] = useState('');
  const [foundCount, setFoundCount] = useState(0);
  const [matchedLyricsCount, setMatchedLyricsCount] = useState(0);
  const [scanComplete, setScanComplete] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [matchedDetails, setMatchedDetails] = useState<Array<{ trackTitle: string; lrcFileName: string }>>([]);
  const isNativeApk = NativeBridge.isNativeApk();

  const folderInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);
  const lrcFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // 0. Direct Android Internal Storage Scan (MediaStore Audio + .LRC Lyrics)
  const handleInternalStorageScan = async () => {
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
    setCurrentStatusText('Telefonun dahili depolaması & müzik klasörleri taranıyor...');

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
        await MusicDatabase.saveTracks(result.tracks);
        onTracksAdded(result.tracks);
        setScanMessage(
          `Telefon hafızasından ${result.tracks.length} müzik ve ${result.matchedLyricsCount} adet .LRC şarkı sözü dosyası otomatik okunup eklendi!`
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

  // 1. Scan Directory via modern File System Access API (Music + Lyrics + Covers)
  const handleNativeDirScan = async () => {
    setIsScanning(true);
    setScanComplete(false);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);
    setCurrentStatusText('Klasör izni bekleniyor...');

    try {
      const result = await scanDirectoryViaApi((count, name) => {
        setFoundCount(count);
        setCurrentStatusText(`${name} taranıyor...`);
      });

      setIsScanning(false);
      setScanComplete(true);
      setFoundCount(result.tracks.length);
      setMatchedLyricsCount(result.matchedLyricsCount);
      setScanMessage(
        `${result.tracks.length} parça ve ${result.matchedLyricsCount} adet senkronize .LRC şarkı sözü dosyası otomatik taranıp eşleştirildi!`
      );

      if (result.tracks.length > 0) {
        onTracksAdded(result.tracks);
      }
    } catch (err: any) {
      setIsScanning(false);
      if (err?.message === 'DirectoryPickerNotSupported' || err?.name !== 'AbortError') {
        folderInputRef.current?.click();
      }
    }
  };

  // 2. Scan Directory via Fallback HTML Folder Input
  const handleFolderInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    setIsScanning(true);
    setScanComplete(false);
    setFoundCount(0);
    setMatchedLyricsCount(0);
    setScanMessage(null);

    const files = e.target.files;
    const result = await processScannedFileList(files, (processed, total, name) => {
      setFoundCount(processed);
      setCurrentStatusText(`${name} (${processed}/${total})`);
    });

    setIsScanning(false);
    setScanComplete(true);
    setFoundCount(result.tracks.length);
    setMatchedLyricsCount(result.matchedLyricsCount);
    setScanMessage(
      `${result.tracks.length} parça eklendi. ${result.matchedLyricsCount} şarkı sözü (.lrc) uygun müziklere otomatik gömüldü!`
    );
    e.target.value = '';

    if (result.tracks.length > 0) {
      onTracksAdded(result.tracks);
    }
  };

  // 3. Scan & Match Standalone .LRC Lyric Files from Phone Storage
  const handleLrcFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;

    const files = e.target.files;
    setIsScanning(true);
    setCurrentStatusText('Telefondaki .LRC şarkı sözleri müzik kütüphanesiyle eşleştiriliyor...');

    try {
      const result = await matchLyricFilesToLibrary(files, existingTracks);

      setIsScanning(false);
      setScanComplete(true);
      setMatchedDetails(result.matchedDetails);
      setScanMessage(
        `${result.matchedCount} adet .LRC şarkı sözü dosyası başarıyla uygun müziklere gömüldü!`
      );

      if (onUpdateTracks) {
        onUpdateTracks(result.updatedTracks);
      }
    } catch (err) {
      console.warn('LRC match error:', err);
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
      <div className="bg-[#17171a] border border-neutral-800 rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl relative flex flex-col gap-5 max-h-[92vh] overflow-y-auto text-[#f2efeb]">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={isScanning}
          className="absolute right-5 top-5 p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors disabled:opacity-30"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <FolderSearch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-neutral-100 flex items-center gap-2">
              Müzik, Şarkı Sözü (.LRC) ve Albüm Kapağı Tarama
            </h2>
            <p className="text-xs text-neutral-400">
              Telefonunuzdaki şarkıları, ayrı lyric dosyalarını ve kapak görsellerini otomatik eşleştirin
            </p>
          </div>
        </div>

        {/* Feature Explanations Card */}
        <div className="bg-neutral-950/80 p-4 rounded-2xl border border-neutral-800 flex flex-col gap-2.5 text-xs text-neutral-300">
          <div className="flex items-center gap-2 text-amber-400 font-bold">
            <Sparkles className="w-4 h-4" />
            <span>Otomatik Eşleme & Kalıcı Saklama:</span>
          </div>
          <ul className="text-[11px] text-neutral-400 leading-relaxed flex flex-col gap-1 list-disc pl-4">
            <li>
              <strong>Şarkı Sözleri (.LRC):</strong> Telefondaki `.lrc` dosyaları taranır ve isim benzerliğine göre uygun müziğe otomatik gömülür. Her parçanın kendi ayrı söz dosyası saklanır.
            </li>
            <li>
              <strong>Albüm Kapakları:</strong> Hem klasördeki yerel kapak resimleri taranır hem de internet üzerinden (iTunes/Apple Music) 1000x1000 ultra net 24-bit TrueColor kapaklar otomatik bulunur.
            </li>
            <li>
              <strong>Kalıcı Hafıza:</strong> Eşleşen tüm şarkı sözleri ve kapaklar telefonun yerel veritabanında (IndexedDB) saklanır, uygulamayı yeniden açtığınızda kaybolmaz.
            </li>
          </ul>
        </div>

        {/* Active Scanning Status Banner */}
        {isScanning && (
          <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-center animate-pulse">
            <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
            <div className="text-xs font-bold text-neutral-100">İşlem Devam Ediyor...</div>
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
                    <div key={idx}>✓ {m.trackTitle} ⟷ {m.lrcFileName}</div>
                  ))}
                  {matchedDetails.length > 4 && <div>...ve {matchedDetails.length - 4} parça daha</div>}
                </div>
              )}
            </div>
          </div>
        )}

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
          accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,.lrc,.txt,audio/*,video/mp4"
          multiple
          onChange={handleFolderInputChange}
          className="hidden"
        />

        {/* Standalone LRC Lyric File Picker */}
        <input
          ref={lrcFileInputRef}
          type="file"
          accept=".lrc,.txt"
          multiple
          onChange={handleLrcFileInputChange}
          className="hidden"
        />

        {/* Action Buttons Grid */}
        <div className="flex flex-col gap-2.5">
          {/* Action 0: Native Android Internal Storage Auto-Scan */}
          <button
            onClick={handleInternalStorageScan}
            disabled={isScanning}
            className="flex items-center justify-between w-full py-3.5 px-4 bg-gradient-to-r from-emerald-500 to-amber-400 hover:brightness-110 text-neutral-950 font-extrabold rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/15 active:scale-98 disabled:opacity-50"
          >
            <div className="flex items-center gap-2.5 text-left">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>
                {isNativeApk
                  ? 'Telefonun Dahili Depolamasını Otomatik Tara (Müzik + .LRC)'
                  : 'Telefon Hafızasından Müzik Klasörünü Seç & Otomatik Tara'}
              </span>
            </div>
            <span className="text-[10px] font-mono bg-neutral-950/20 px-2 py-0.5 rounded shrink-0 ml-2">
              {isNativeApk ? 'APK Tam Tarama' : 'Depolama'}
            </span>
          </button>

          {/* Action 1: Scan Music Folder (Audio + LRC + Covers) */}
          <button
            onClick={handleNativeDirScan}
            disabled={isScanning}
            className="flex items-center justify-between w-full py-3 px-4 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold rounded-xl text-xs transition-all shadow-md shadow-amber-500/20 active:scale-98 disabled:opacity-50"
          >
            <div className="flex items-center gap-2.5">
              <FolderOpen className="w-4 h-4" />
              <span>1. Müzik Klasörünü Seç & Otomatik Tara (Müzik + LRC)</span>
            </div>
            <span className="text-[10px] font-mono bg-neutral-950/20 px-2 py-0.5 rounded">Klasör</span>
          </button>

          {/* Action 2: Dedicated Lyric (.LRC) Auto-Matcher */}
          <button
            onClick={() => lrcFileInputRef.current?.click()}
            disabled={isScanning}
            className="flex items-center justify-between w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-emerald-400 border border-emerald-500/40 font-bold rounded-xl text-xs transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2.5">
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>2. Telefondaki .LRC Söz Dosyalarını Seç & Otomatik Eşleştir</span>
            </div>
            <span className="text-[10px] font-mono bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              LRC Eşle
            </span>
          </button>

          {/* Action 3: Fetch Album Art & Metadata from Internet */}
          <button
            onClick={handleEnrichMetadataFromInternet}
            disabled={isScanning || existingTracks.length === 0}
            className="flex items-center justify-between w-full py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-cyan-400 border border-cyan-500/40 font-bold rounded-xl text-xs transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>3. İnternetten 24-Bit Albüm Kapağı & Metadata Tara</span>
            </div>
            <span className="text-[10px] font-mono bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              iTunes HD
            </span>
          </button>

          {/* Action 4: Multi-File Selection */}
          <button
            onClick={() => multiFileInputRef.current?.click()}
            disabled={isScanning}
            className="flex items-center justify-between w-full py-2 px-4 bg-neutral-950 hover:bg-neutral-850 text-neutral-300 border border-neutral-800 rounded-xl text-xs transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-2">
              <Music className="w-3.5 h-3.5 text-neutral-400" />
              <span>Dosyaları Tek Tek veya Toplu Seç (Müzik & LRC)</span>
            </div>
          </button>
        </div>

        {/* Existing Tracks Preview with Lyric & Cover Status */}
        {existingTracks.length > 0 && (
          <div className="flex flex-col gap-2 pt-2 border-t border-neutral-800">
            <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center justify-between">
              <span>Kütüphanedeki Parçalar & Söz / Kapak Durumu ({existingTracks.length})</span>
            </span>

            <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5 p-1">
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
                    {/* Lyric Status Badge */}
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

                    {/* Single Track Internet Cover Search Button */}
                    <button
                      onClick={() => handleFetchSingleTrackCover(track)}
                      className="p-1 text-neutral-400 hover:text-cyan-400 hover:bg-neutral-800 rounded transition-colors"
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

        {/* Database Status & Clear Library */}
        <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2 text-neutral-400">
            <HardDrive className="w-4 h-4 text-neutral-500" />
            <span>
              Kayıtlı Parça: <strong className="text-amber-400">{savedTrackCount}</strong>
            </span>
          </div>

          {savedTrackCount > 0 && (
            <button
              onClick={() => {
                if (confirm('Kayıtlı tüm müzikleri kütüphaneden silmek istediğinize emin misiniz?')) {
                  onClearLibrary();
                }
              }}
              className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kütüphaneyi Temizle</span>
            </button>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold transition-colors"
        >
          Kapat
        </button>
      </div>
    </div>
  );
};
