import { AudioTrack } from '../types/audio';
import { parseLrcLyrics } from './lyricsParser';
import { convertNativeFilePathToUrl } from './nativeBridge';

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
  fileBlob?: Blob;
  fileName?: string;
  nativePath?: string;
  contentUri?: string;
  objectUrl?: string;
  coverColor?: string;
  coverUrl?: string;
  lyrics?: string;
  lrcFileName?: string;
  hasSeparateLrc?: boolean;
}

export class MusicDatabase {
  private static dbPromise: Promise<IDBDatabase> | null = null;

  private static getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        reject(new Error('IndexedDB not supported'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  private static syncNativeBackup(tracks: AudioTrack[]): void {
    if (typeof window === 'undefined') return;
    try {
      const nativeTracks = tracks.filter((t) => t.sourceType === 'file' && !!t.nativePath);
      if (nativeTracks.length === 0) return;

      const existingRaw = localStorage.getItem(NATIVE_BACKUP_KEY);
      const existingList: StoredTrackRecord[] = existingRaw ? JSON.parse(existingRaw) : [];
      const byPathOrId = new Map<string, StoredTrackRecord>();
      for (const item of existingList) {
        const key = (item?.nativePath || item?.id || '').toLowerCase();
        if (key) byPathOrId.set(key, item);
      }

      for (const track of nativeTracks) {
        const key = (track.nativePath || track.id).toLowerCase();
        const prev = byPathOrId.get(key);
        const safeCover =
          track.coverUrl && !track.coverUrl.startsWith('data:image/')
            ? track.coverUrl
            : prev?.coverUrl;

        byPathOrId.set(key, {
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: track.album,
          duration: track.duration,
          format: track.format,
          sampleRate: track.sampleRate,
          bitDepth: track.bitDepth,
          bitrateKbps: track.bitrateKbps,
          nativePath: track.nativePath,
          contentUri: track.contentUri || prev?.contentUri,
          coverColor: track.coverColor,
          coverUrl: safeCover,
          lrcFileName: track.lrcFileName,
          hasSeparateLrc: track.hasSeparateLrc,
        });
      }

      localStorage.setItem(NATIVE_BACKUP_KEY, JSON.stringify(Array.from(byPathOrId.values())));
    } catch (e) {
      console.warn('Could not sync native library backup:', e);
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

  public static async saveTracks(tracks: AudioTrack[]): Promise<void> {
    if (!tracks || tracks.length === 0) return;

    this.syncNativeBackup(tracks);

    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      for (const track of tracks) {
        if (track.sourceType === 'file' && (track.file || track.nativePath || track.objectUrl)) {
          const record: StoredTrackRecord = {
            id: track.id,
            title: track.title,
            artist: track.artist,
            album: track.album,
            duration: track.duration,
            format: track.format,
            sampleRate: track.sampleRate,
            bitDepth: track.bitDepth,
            bitrateKbps: track.bitrateKbps,
            fileBlob: track.file,
            fileName: track.file?.name || track.nativePath?.split('/').pop(),
            nativePath: track.nativePath,
            contentUri: track.contentUri,
            objectUrl: track.nativePath ? undefined : track.objectUrl,
            coverColor: track.coverColor,
            coverUrl: track.coverUrl,
            lyrics: track.lyrics,
            lrcFileName: track.lrcFileName,
            hasSeparateLrc: track.hasSeparateLrc,
          };
          store.put(record);
        }
      }

      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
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
        localStorage.setItem(
          `aurasub_lyrics_${trackId}`,
          JSON.stringify({
            lyrics,
            lrcFileName: lrcFileName || 'lyrics.lrc',
            updatedAt: Date.now(),
          })
        );
      }

      // Also update in IndexedDB if track exists there
      const db = await this.getDB().catch(() => null);
      if (db) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(trackId);
        req.onsuccess = () => {
          if (req.result) {
            const updated = {
              ...req.result,
              lyrics,
              lrcFileName: lrcFileName || req.result.lrcFileName || 'lyrics.lrc',
              hasSeparateLrc: true,
            };
            store.put(updated);
          }
        };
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
    if (!r.fileBlob && !r.nativePath && !r.objectUrl) return null;

    let file: File | undefined;
    let objectUrl = '';

    if (r.fileBlob) {
      file = new File([r.fileBlob], r.fileName || `${r.title}.${(r.format || 'mp3').toLowerCase()}`, {
        type: r.fileBlob.type || 'audio/*',
      });
      objectUrl = URL.createObjectURL(file);
    } else if (r.nativePath) {
      objectUrl = convertNativeFilePathToUrl(r.nativePath);
    } else if (r.objectUrl) {
      objectUrl = r.objectUrl;
    }

    const lyricOverride = MusicDatabase.getTrackLyric(r.id);
    const lyrics = lyricOverride?.lyrics || r.lyrics;
    const lrcFileName = lyricOverride?.lrcFileName || r.lrcFileName;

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
      sourceType: 'file',
      file,
      nativePath: r.nativePath,
      contentUri: r.contentUri,
      objectUrl,
      coverColor: r.coverColor || '#d97706',
      coverUrl: r.coverUrl,
      lyrics,
      syncedLyrics: lyrics ? parseLrcLyrics(lyrics) : undefined,
      lrcFileName,
      hasSeparateLrc: !!lrcFileName || !!r.hasSeparateLrc,
    };
  }

  public static async loadSavedTracks(): Promise<AudioTrack[]> {
    const hydratedById = new Map<string, AudioTrack>();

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
        const track = this.hydrateRecord(r);
        if (track) hydratedById.set(track.id, track);
      }
    } catch {
      // Fallback handled below
    }

    // Also merge any native phone storage tracks from localStorage backup if IndexedDB missed them
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(NATIVE_BACKUP_KEY);
        if (raw) {
          const backupRecords: StoredTrackRecord[] = JSON.parse(raw);
          for (const r of backupRecords) {
            if (r?.id && !hydratedById.has(r.id)) {
              const track = this.hydrateRecord(r);
              if (track) hydratedById.set(track.id, track);
            }
          }
        }
      } catch {}
    }

    return Array.from(hydratedById.values());
  }

  public static async removeTrack(trackId: string): Promise<void> {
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
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(trackId);
    } catch {
      // Ignored
    }
  }

  public static async clearAll(): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(NATIVE_BACKUP_KEY);
        localStorage.removeItem(LAST_TRACK_KEY);
      } catch {}
    }

    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
    } catch {
      // Ignored
    }
  }
}
