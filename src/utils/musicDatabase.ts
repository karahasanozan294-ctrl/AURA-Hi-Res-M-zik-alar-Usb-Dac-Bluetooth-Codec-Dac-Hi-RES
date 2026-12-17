import { AudioTrack } from '../types/audio';
import { parseLrcLyrics } from './lyricsParser';
import { convertNativeFilePathToUrl, NativeBridge } from './nativeBridge';

const DB_NAME = 'AuraSubAudioLibrary';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';
const NATIVE_BACKUP_KEY = 'aurasub_native_library_v1';
const LAST_TRACK_KEY = 'aurasub_last_track_id';

interface StoredTrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  format: string;
  sampleRate: number;
  bitDepth: string;
  bitrateKbps: number;
  sourceType?: 'file' | 'gdrive';
  fileBlob?: Blob;
  fileName?: string;
  nativePath?: string;
  contentUri?: string;
  driveFileId?: string;
  driveMimeType?: string;
  driveSizeBytes?: number;
  driveFolderName?: string;
  objectUrl?: string;
  coverColor?: string;
  coverUrl?: string;
  lyrics?: string;
  lrcFileName?: string;
  hasSeparateLrc?: boolean;
}

function isPersistentCoverUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('blob:')) return false;
  if (url.startsWith('data:image/svg+xml')) return false;
  return true;
}

function compactCoverForJson(url?: string): string | undefined {
  if (!url || !isPersistentCoverUrl(url)) return undefined;
  if (url.startsWith('data:image/') && url.length > 90000) return undefined;
  return url;
}

export class MusicDatabase {
  private static dbPromise: Promise<IDBDatabase> | null = null;
  private static persistentRequested = false;
  private static pendingBackupTracks = new Map<string, AudioTrack>();
  private static backupTimer: ReturnType<typeof setTimeout> | null = null;
  private static backupIdleHandle: number | null = null;
  private static lifecycleHookAttached = false;

  private static ensurePersistentStorage(): void {
    if (this.persistentRequested || typeof navigator === 'undefined') return;
    this.persistentRequested = true;
    try {
      const storageApi = (navigator as Navigator & {
        storage?: { persist?: () => Promise<boolean> };
      }).storage;
      if (storageApi && typeof storageApi.persist === 'function') {
        storageApi.persist().catch(() => {});
      }
    } catch {}
  }

  private static getDB(): Promise<IDBDatabase> {
    this.ensurePersistentStorage();
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        this.dbPromise = null;
        reject(new Error('IndexedDB not supported'));
        return;
      }

      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        this.dbPromise = null;
        reject(err);
        return;
      }

      request.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          this.dbPromise = null;
        };
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error);
      };

      request.onblocked = () => {
        this.dbPromise = null;
        reject(new Error('IndexedDB open blocked'));
      };
    });

    return this.dbPromise;
  }

  private static serializeTrackCatalog(
    tracks: AudioTrack[],
    existingList: StoredTrackRecord[],
    includeLyrics: boolean,
    maxRecords: number
  ): StoredTrackRecord[] {
    const byKey = new Map<string, StoredTrackRecord>();
    for (const item of existingList) {
      if (!item?.id) continue;
      const key = (item.nativePath || item.id).toLowerCase();
      byKey.set(key, item);
    }

    for (const track of tracks) {
      if (track.sourceType === 'demo') continue;
      if (
        track.sourceType === 'file' &&
        !track.nativePath &&
        !track.contentUri &&
        !track.file
      ) {
        continue;
      }
      if (track.sourceType === 'gdrive' && !track.driveFileId) {
        continue;
      }

      const key = (track.nativePath || track.driveFileId || track.id).toLowerCase();
      const prev = byKey.get(key);
      const coverCandidate = compactCoverForJson(track.coverUrl) || prev?.coverUrl;

      byKey.set(key, {
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        duration: track.duration,
        format: track.format,
        sampleRate: track.sampleRate,
        bitDepth: track.bitDepth,
        bitrateKbps: track.bitrateKbps,
        sourceType: track.sourceType === 'gdrive' ? 'gdrive' : 'file',
        fileName: track.file?.name || track.nativePath?.split(/[\\/]/).pop() || prev?.fileName,
        nativePath: track.nativePath || prev?.nativePath,
        contentUri: track.contentUri || prev?.contentUri,
        driveFileId: track.driveFileId || prev?.driveFileId,
        driveMimeType: track.driveMimeType || prev?.driveMimeType,
        driveSizeBytes: track.driveSizeBytes ?? prev?.driveSizeBytes,
        driveFolderName: track.driveFolderName || prev?.driveFolderName,
        coverColor: track.coverColor || prev?.coverColor,
        coverUrl: coverCandidate,
        lyrics: includeLyrics ? (track.lyrics || prev?.lyrics) : undefined,
        lrcFileName: track.lrcFileName || prev?.lrcFileName,
        hasSeparateLrc: !!(track.hasSeparateLrc || prev?.hasSeparateLrc),
      });
    }

    const values = Array.from(byKey.values());
    return maxRecords > 0 && values.length > maxRecords ? values.slice(0, maxRecords) : values;
  }

  private static attachLifecycleFlush(): void {
    if (this.lifecycleHookAttached || typeof window === 'undefined') return;
    this.lifecycleHookAttached = true;

    const flush = () => {
      this.flushNativeBackup();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush();
    });
  }

  private static scheduleNativeBackup(tracks: AudioTrack[]): void {
    if (typeof window === 'undefined' || !tracks || tracks.length === 0) return;
    this.attachLifecycleFlush();

    let added = false;
    for (const track of tracks) {
      const isPersistableFile =
        track.sourceType === 'file' &&
        (!!track.nativePath || !!track.contentUri || !!track.file);
      const isPersistableDrive =
        track.sourceType === 'gdrive' && !!track.driveFileId;
      if (isPersistableFile || isPersistableDrive) {
        const key = (track.nativePath || track.driveFileId || track.id).toLowerCase();
        this.pendingBackupTracks.set(key, track);
        added = true;
      }
    }
    if (!added) return;

    if (this.backupTimer !== null) {
      clearTimeout(this.backupTimer);
    }

    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (this.backupIdleHandle !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
      winWithIdle.cancelIdleCallback(this.backupIdleHandle);
      this.backupIdleHandle = null;
    }

    // Batch rapid metadata/cover saves into a single off-frame idle write
    this.backupTimer = setTimeout(() => {
      this.backupTimer = null;
      if (typeof winWithIdle.requestIdleCallback === 'function') {
        this.backupIdleHandle = winWithIdle.requestIdleCallback(
          () => {
            this.backupIdleHandle = null;
            this.flushNativeBackup();
          },
          { timeout: 1500 }
        );
      } else {
        this.flushNativeBackup();
      }
    }, 900);
  }

  private static flushNativeBackup(): void {
    if (this.backupTimer !== null) {
      clearTimeout(this.backupTimer);
      this.backupTimer = null;
    }
    if (this.pendingBackupTracks.size === 0) return;
    const queuedTracks = Array.from(this.pendingBackupTracks.values());
    this.pendingBackupTracks.clear();
    this.syncNativeBackup(queuedTracks);
  }

  private static syncNativeBackup(tracks: AudioTrack[]): void {
    if (typeof window === 'undefined') return;
    const fileTracks = tracks.filter(
      (t) =>
        (t.sourceType === 'file' && (!!t.nativePath || !!t.contentUri || !!t.file)) ||
        (t.sourceType === 'gdrive' && !!t.driveFileId)
    );
    if (fileTracks.length === 0) return;

    // 1. Primary unlimited Android APK file persistence (files/aurasub_library.json)
    if (NativeBridge.isNativeApk()) {
      try {
        const existingNativeRaw = NativeBridge.loadNativeLibraryJson();
        const existingNative: StoredTrackRecord[] = existingNativeRaw ? JSON.parse(existingNativeRaw) : [];
        const nativeMerged = this.serializeTrackCatalog(fileTracks, existingNative, true, 0);
        NativeBridge.saveNativeLibraryJson(JSON.stringify(nativeMerged));
      } catch (e) {
        console.warn('Could not sync Android native library file:', e);
      }
    }

    // 1b. Windows EXE unlimited userData/aurasub_library.json persistence
    if (NativeBridge.isWindowsExe()) {
      NativeBridge.loadDesktopLibraryJson()
        .then((existingRaw) => {
          const existingList: StoredTrackRecord[] = existingRaw ? JSON.parse(existingRaw) : [];
          const merged = this.serializeTrackCatalog(fileTracks, existingList, true, 0);
          return NativeBridge.saveDesktopLibraryJson(JSON.stringify(merged));
        })
        .catch((e) => {
          console.warn('Could not sync Windows desktop library file:', e);
        });
    }

    // 2. Compact localStorage backup (kept lean to stay well below ~5MB Chromium limit)
    try {
      const existingRaw = localStorage.getItem(NATIVE_BACKUP_KEY);
      const existingList: StoredTrackRecord[] = existingRaw ? JSON.parse(existingRaw) : [];
      const nativeOnly = fileTracks.filter(
        (t) => !!t.nativePath || !!t.contentUri || (t.sourceType === 'gdrive' && !!t.driveFileId)
      );
      if (nativeOnly.length === 0) return;

      const compact = this.serializeTrackCatalog(nativeOnly, existingList, false, 1500);
      const json = JSON.stringify(compact);
      if (json.length < 2_500_000) {
        localStorage.setItem(NATIVE_BACKUP_KEY, json);
      } else {
        // Strip covers if large collection threatens 5MB localStorage budget
        const minimal = compact.map(({ coverUrl: _drop, ...rest }) => rest);
        localStorage.setItem(NATIVE_BACKUP_KEY, JSON.stringify(minimal));
      }
    } catch (e) {
      console.warn('Could not sync localStorage library backup:', e);
    }
  }

  public static saveLastTrackId(trackId?: string): void {
    if (typeof window === 'undefined' || !trackId) return;
    try {
      localStorage.setItem(LAST_TRACK_KEY, trackId);
    } catch {}
  }

  public static getLastTrackId(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(LAST_TRACK_KEY);
    } catch {
      return null;
    }
  }

  private static async putTrackResilient(db: IDBDatabase, track: AudioTrack): Promise<void> {
    if (track.sourceType === 'demo') return;
    if (track.sourceType === 'file' && !track.file && !track.nativePath && !track.contentUri) {
      return;
    }
    if (track.sourceType === 'gdrive' && !track.driveFileId) {
      return;
    }

    // Preserve existing fileBlob / lyrics / coverUrl if the update call didn't carry them
    const existingRecord: StoredTrackRecord | undefined = await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(track.id);
        req.onsuccess = () => resolve(req.result as StoredTrackRecord | undefined);
        req.onerror = () => resolve(undefined);
      } catch {
        resolve(undefined);
      }
    });

    const safeCover = isPersistentCoverUrl(track.coverUrl)
      ? track.coverUrl
      : existingRecord?.coverUrl;

    // On Android native & Google Drive tracks, avoid duplicating giant audio blobs in IndexedDB
    const blobToStore =
      track.sourceType === 'gdrive' || track.nativePath
        ? undefined
        : track.file || existingRecord?.fileBlob;

    const record: StoredTrackRecord = {
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: track.duration || existingRecord?.duration || 180,
      format: track.format,
      sampleRate: track.sampleRate,
      bitDepth: track.bitDepth,
      bitrateKbps: track.bitrateKbps,
      sourceType: track.sourceType === 'gdrive' ? 'gdrive' : 'file',
      fileBlob: blobToStore,
      fileName: track.file?.name || track.nativePath?.split(/[\\/]/).pop() || existingRecord?.fileName,
      nativePath: track.nativePath || existingRecord?.nativePath,
      contentUri: track.contentUri || existingRecord?.contentUri,
      driveFileId: track.driveFileId || existingRecord?.driveFileId,
      driveMimeType: track.driveMimeType || existingRecord?.driveMimeType,
      driveSizeBytes: track.driveSizeBytes ?? existingRecord?.driveSizeBytes,
      driveFolderName: track.driveFolderName || existingRecord?.driveFolderName,
      coverColor: track.coverColor || existingRecord?.coverColor,
      coverUrl: safeCover,
      lyrics: track.lyrics || existingRecord?.lyrics,
      lrcFileName: track.lrcFileName || existingRecord?.lrcFileName,
      hasSeparateLrc: !!(track.hasSeparateLrc || existingRecord?.hasSeparateLrc),
    };

    const writeRecord = (rec: StoredTrackRecord) =>
      new Promise<void>((resolve, reject) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(rec);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error || new Error('IDB put failed'));
          tx.onabort = () => reject(tx.error || new Error('IDB tx aborted'));
        } catch (err) {
          reject(err);
        }
      });

    try {
      await writeRecord(record);
    } catch {
      // Retry without heavy fileBlob/cover if storage quota was hit so metadata isn't lost
      if (record.fileBlob) {
        try {
          await writeRecord({
            ...record,
            fileBlob: undefined,
            coverUrl: compactCoverForJson(record.coverUrl),
          });
        } catch {}
      }
    }
  }

  public static async saveTracks(tracks: AudioTrack[]): Promise<void> {
    if (!tracks || tracks.length === 0) return;

    this.scheduleNativeBackup(tracks);

    try {
      const db = await this.getDB();
      for (const track of tracks) {
        if (
          (track.sourceType === 'file' && (track.file || track.nativePath || track.contentUri)) ||
          (track.sourceType === 'gdrive' && track.driveFileId)
        ) {
          await this.putTrackResilient(db, track);
        }
      }
    } catch (err) {
      console.warn('Could not save tracks to IndexedDB:', err);
    }
  }

  /**
   * Persists separate lyric data for any individual track (including demo tracks)
   */
  public static async saveTrackLyric(
    trackId: string,
    lyrics: string,
    lrcFileName?: string
  ): Promise<void> {
    try {
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(
            `aurasub_lyrics_${trackId}`,
            JSON.stringify({
              lyrics,
              lrcFileName: lrcFileName || 'lyrics.lrc',
              updatedAt: Date.now(),
            })
          );
        } catch {}
      }

      // Also update in IndexedDB if track exists there
      const db = await this.getDB().catch(() => null);
      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(trackId);
            req.onsuccess = () => {
              if (req.result) {
                store.put({
                  ...req.result,
                  lyrics,
                  lrcFileName: lrcFileName || req.result.lrcFileName || 'lyrics.lrc',
                  hasSeparateLrc: true,
                });
              }
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    } catch (e) {
      console.warn('saveTrackLyric error:', e);
    }
  }

  /**
   * Loads separate lyric data override for a track if available
   */
  public static getTrackLyric(trackId: string): { lyrics: string; lrcFileName?: string } | null {
    if (typeof window === 'undefined') return null;
    try {
      const data = localStorage.getItem(`aurasub_lyrics_${trackId}`);
      if (data) {
        return JSON.parse(data);
      }
    } catch {}
    return null;
  }

  private static hydrateRecord(r: StoredTrackRecord): AudioTrack | null {
    const safeStoredObjectUrl =
      r.objectUrl && !r.objectUrl.startsWith('blob:') ? r.objectUrl : '';

    const isDrive = r.sourceType === 'gdrive' || !!r.driveFileId;

    if (!isDrive && !r.fileBlob && !r.nativePath && !r.contentUri && !safeStoredObjectUrl) {
      return null;
    }

    let file: File | undefined;
    let objectUrl = '';

    if (isDrive) {
      objectUrl = '';
    } else if (r.fileBlob) {
      file = new File([r.fileBlob], r.fileName || `${r.title}.${(r.format || 'mp3').toLowerCase()}`, {
        type: r.fileBlob.type || 'audio/*',
      });
      objectUrl = URL.createObjectURL(file);
    } else if (r.nativePath) {
      objectUrl = convertNativeFilePathToUrl(r.nativePath) || r.contentUri || '';
    } else if (r.contentUri) {
      objectUrl = r.contentUri;
    } else if (safeStoredObjectUrl) {
      objectUrl = safeStoredObjectUrl;
    }

    const lyricOverride = MusicDatabase.getTrackLyric(r.id);
    const lyrics = lyricOverride?.lyrics || r.lyrics;
    const lrcFileName = lyricOverride?.lrcFileName || r.lrcFileName;
    const safeCover = isPersistentCoverUrl(r.coverUrl) ? r.coverUrl : undefined;

    return {
      id: r.id,
      title: r.title,
      artist: r.artist,
      album: r.album,
      duration: r.duration,
      format: r.format as AudioTrack['format'],
      sampleRate: r.sampleRate,
      bitDepth: r.bitDepth as AudioTrack['bitDepth'],
      bitrateKbps: r.bitrateKbps,
      sourceType: isDrive ? 'gdrive' : 'file',
      file,
      nativePath: r.nativePath,
      contentUri: r.contentUri,
      driveFileId: r.driveFileId,
      driveMimeType: r.driveMimeType,
      driveSizeBytes: r.driveSizeBytes,
      driveFolderName: r.driveFolderName,
      objectUrl,
      coverColor: r.coverColor || '#d97706',
      coverUrl: safeCover,
      lyrics,
      syncedLyrics: lyrics ? parseLrcLyrics(lyrics) : undefined,
      lrcFileName,
      hasSeparateLrc: !!lrcFileName || !!r.hasSeparateLrc,
    };
  }

  public static async loadSavedTracks(): Promise<AudioTrack[]> {
    const hydratedByKey = new Map<string, AudioTrack>();
    const trackKey = (t: AudioTrack) => (t.nativePath || t.id).toLowerCase();

    const mergeHydrated = (track: AudioTrack | null) => {
      if (!track) return;
      const key = trackKey(track);
      const prev = hydratedByKey.get(key);
      if (!prev) {
        hydratedByKey.set(key, track);
        return;
      }
      hydratedByKey.set(key, {
        ...prev,
        ...track,
        file: prev.file || track.file,
        objectUrl: prev.file ? prev.objectUrl : track.objectUrl || prev.objectUrl,
        coverUrl: track.coverUrl || prev.coverUrl,
        lyrics: track.lyrics || prev.lyrics,
        syncedLyrics:
          track.syncedLyrics && track.syncedLyrics.length > 0
            ? track.syncedLyrics
            : prev.syncedLyrics,
        lrcFileName: track.lrcFileName || prev.lrcFileName,
        hasSeparateLrc: !!(track.hasSeparateLrc || prev.hasSeparateLrc),
      });
    };

    // 1. Load from IndexedDB (contains fileBlobs for browser/file-picker songs + native metadata)
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      const records: StoredTrackRecord[] = await new Promise((resolve) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => resolve([]);
      });

      for (const r of records) {
        mergeHydrated(this.hydrateRecord(r));
      }
    } catch {
      // Fallback handled below
    }

    // 2. Merge from Android internal JSON library file (files/aurasub_library.json)
    if (NativeBridge.isNativeApk()) {
      try {
        const rawNative = NativeBridge.loadNativeLibraryJson();
        if (rawNative) {
          const nativeRecords: StoredTrackRecord[] = JSON.parse(rawNative);
          if (Array.isArray(nativeRecords)) {
            for (const r of nativeRecords) {
              if (r?.id) mergeHydrated(this.hydrateRecord(r));
            }
          }
        }
      } catch {}
    }

    // 2b. Merge from Windows EXE desktop JSON library file
    if (NativeBridge.isWindowsExe()) {
      try {
        const rawWin = await NativeBridge.loadDesktopLibraryJson();
        if (rawWin) {
          const winRecords: StoredTrackRecord[] = JSON.parse(rawWin);
          if (Array.isArray(winRecords)) {
            for (const r of winRecords) {
              if (r?.id) mergeHydrated(this.hydrateRecord(r));
            }
          }
        }
      } catch {}
    }

    // 3. Merge any remaining tracks from localStorage backup
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(NATIVE_BACKUP_KEY);
        if (raw) {
          const backupRecords: StoredTrackRecord[] = JSON.parse(raw);
          if (Array.isArray(backupRecords)) {
            for (const r of backupRecords) {
              if (r?.id) mergeHydrated(this.hydrateRecord(r));
            }
          }
        }
      } catch {}
    }

    return Array.from(hydratedByKey.values());
  }

  public static async removeTrack(trackId: string): Promise<void> {
    if (NativeBridge.isNativeApk()) {
      try {
        const rawNative = NativeBridge.loadNativeLibraryJson();
        if (rawNative) {
          const list: StoredTrackRecord[] = JSON.parse(rawNative);
          NativeBridge.saveNativeLibraryJson(
            JSON.stringify(list.filter((item) => item.id !== trackId))
          );
        }
      } catch {}
    }

    if (NativeBridge.isWindowsExe()) {
      try {
        const rawWin = await NativeBridge.loadDesktopLibraryJson();
        if (rawWin) {
          const list: StoredTrackRecord[] = JSON.parse(rawWin);
          await NativeBridge.saveDesktopLibraryJson(
            JSON.stringify(list.filter((item) => item.id !== trackId))
          );
        }
      } catch {}
    }

    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(NATIVE_BACKUP_KEY);
        if (raw) {
          const list: StoredTrackRecord[] = JSON.parse(raw);
          localStorage.setItem(
            NATIVE_BACKUP_KEY,
            JSON.stringify(list.filter((item) => item.id !== trackId))
          );
        }
      } catch {}
    }

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(trackId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignored
    }
  }

  public static async clearAll(): Promise<void> {
    this.pendingBackupTracks.clear();
    if (this.backupTimer !== null) {
      clearTimeout(this.backupTimer);
      this.backupTimer = null;
    }

    if (NativeBridge.isNativeApk()) {
      try {
        NativeBridge.saveNativeLibraryJson('[]');
      } catch {}
    }

    if (NativeBridge.isWindowsExe()) {
      try {
        await NativeBridge.saveDesktopLibraryJson('[]');
      } catch {}
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(NATIVE_BACKUP_KEY);
        localStorage.removeItem(LAST_TRACK_KEY);
      } catch {}
    }

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignored
    }
  }
}
