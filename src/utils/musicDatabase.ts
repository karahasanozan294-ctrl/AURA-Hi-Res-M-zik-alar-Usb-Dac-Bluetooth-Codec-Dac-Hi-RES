import { AudioTrack } from '../types/audio';
import { createTrackFromFile } from '../audio/defaultTracks';
import { parseLrcLyrics } from './lyricsParser';

const DB_NAME = 'AuraSubAudioLibrary';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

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

  public static async saveTracks(tracks: AudioTrack[]): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      for (const track of tracks) {
        if (track.sourceType === 'file' && track.file) {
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
            fileName: track.file.name,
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

  public static async loadSavedTracks(): Promise<AudioTrack[]> {
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      return new Promise((resolve) => {
        request.onsuccess = () => {
          const records: StoredTrackRecord[] = request.result || [];
          const tracks: AudioTrack[] = records
            .filter((r) => r.fileBlob)
            .map((r) => {
              const file = new File([r.fileBlob!], r.fileName || `${r.title}.${r.format.toLowerCase()}`, {
                type: r.fileBlob?.type || 'audio/*',
              });
              const objectUrl = URL.createObjectURL(file);

              // Check for lyric overrides
              const lyricOverride = MusicDatabase.getTrackLyric(r.id);
              const lyrics = lyricOverride?.lyrics || r.lyrics;
              const lrcFileName = lyricOverride?.lrcFileName || r.lrcFileName;

              return {
                id: r.id,
                title: r.title,
                artist: r.artist,
                album: r.album,
                duration: r.duration,
                format: r.format as any,
                sampleRate: r.sampleRate,
                bitDepth: r.bitDepth as any,
                bitrateKbps: r.bitrateKbps,
                sourceType: 'file' as const,
                file,
                objectUrl,
                coverColor: r.coverColor || '#d97706',
                coverUrl: r.coverUrl,
                lyrics,
                syncedLyrics: lyrics ? parseLrcLyrics(lyrics) : undefined,
                lrcFileName,
                hasSeparateLrc: !!lrcFileName || !!r.hasSeparateLrc,
              };
            });
          resolve(tracks);
        };

        request.onerror = () => {
          resolve([]);
        };
      });
    } catch {
      return [];
    }
  }

  public static async removeTrack(trackId: string): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(trackId);
    } catch {
      // Ignored
    }
  }

  public static async clearAll(): Promise<void> {
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
    } catch {
      // Ignored
    }
  }
}
