import { VideoItem } from '../types/video';
import { convertNativeFilePathToUrl, NativeBridge } from './nativeBridge';

const VIDEO_DB_NAME = 'AURA_VIDEO_DB';
const VIDEO_STORE_NAME = 'videos';
const VIDEO_LOCAL_KEY = 'aurasub_saved_videos_meta';

function openVideoDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(VIDEO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
          db.createObjectStore(VIDEO_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function stripTransientFields(v: VideoItem): Omit<VideoItem, 'file'> {
  return {
    id: v.id,
    title: v.title,
    fileName: v.fileName,
    format: v.format,
    width: v.width || 0,
    height: v.height || 0,
    resolutionTag: v.resolutionTag,
    duration: v.duration || 0,
    sizeBytes: v.sizeBytes || 0,
    objectUrl: v.nativePath ? '' : v.objectUrl?.startsWith('blob:') ? '' : v.objectUrl,
    nativePath: v.nativePath,
    contentUri: v.contentUri,
    subtitleText: v.subtitleText,
    subtitleName: v.subtitleName,
    addedAt: v.addedAt || Date.now(),
    codecHint: v.codecHint,
    audioCodec: v.audioCodec,
    audioSampleRate: v.audioSampleRate,
    audioBitDepth: v.audioBitDepth,
    audioChannels: v.audioChannels,
    audioBitrateKbps: v.audioBitrateKbps,
  };
}

export const VideoDatabase = {
  async saveVideos(items: VideoItem[]): Promise<void> {
    const serializable = items
      .filter((v) => !!(v.nativePath || v.contentUri || v.file))
      .map((v) => ({
        ...stripTransientFields(v),
        file: v.file,
      }));

    // 1. Desktop Windows JSON backup
    if (NativeBridge.isWindowsExe()) {
      const metaOnly = serializable.map(({ file: _f, ...rest }) => rest);
      await NativeBridge.saveDesktopVideoLibraryJson(JSON.stringify(metaOnly));
    }

    // 2. Native-path fallback metadata in localStorage
    try {
      const pathBacked = serializable
        .filter((v) => v.nativePath || v.contentUri)
        .map(({ file: _f, ...rest }) => rest);
      localStorage.setItem(VIDEO_LOCAL_KEY, JSON.stringify(pathBacked));
    } catch {}

    // 3. IndexedDB (stores File blobs for PWA/Web and metadata for Desktop/Android)
    const db = await openVideoDb();
    if (!db) return;
    try {
      const tx = db.transaction(VIDEO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VIDEO_STORE_NAME);
      store.clear();
      for (const item of serializable) {
        store.put(item);
      }
    } catch {}
  },

  async loadVideos(): Promise<VideoItem[]> {
    const hydrate = (rawList: VideoItem[]): VideoItem[] => {
      const out: VideoItem[] = [];
      for (const item of rawList) {
        let objectUrl = item.objectUrl || '';
        if (item.file instanceof Blob) {
          try {
            objectUrl = URL.createObjectURL(item.file);
          } catch {}
        } else if (item.nativePath) {
          objectUrl = convertNativeFilePathToUrl(item.nativePath);
        } else if (item.contentUri) {
          objectUrl = item.contentUri;
        }
        if (!objectUrl) continue;
        out.push({
          ...item,
          objectUrl,
        });
      }
      return out;
    };

    if (NativeBridge.isWindowsExe()) {
      const json = await NativeBridge.loadDesktopVideoLibraryJson();
      if (json) {
        try {
          const parsed = JSON.parse(json);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return hydrate(parsed);
          }
        } catch {}
      }
    }

    const db = await openVideoDb();
    if (db) {
      const fromDb = await new Promise<VideoItem[]>((resolve) => {
        try {
          const tx = db.transaction(VIDEO_STORE_NAME, 'readonly');
          const req = tx.objectStore(VIDEO_STORE_NAME).getAll();
          req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
      if (fromDb.length > 0) {
        return hydrate(fromDb);
      }
    }

    try {
      const raw = localStorage.getItem(VIDEO_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return hydrate(parsed);
      }
    } catch {}

    return [];
  },

  async clearVideos(): Promise<void> {
    if (NativeBridge.isWindowsExe()) {
      await NativeBridge.saveDesktopVideoLibraryJson('[]');
    }
    try {
      localStorage.removeItem(VIDEO_LOCAL_KEY);
    } catch {}
    const db = await openVideoDb();
    if (!db) return;
    try {
      const tx = db.transaction(VIDEO_STORE_NAME, 'readwrite');
      tx.objectStore(VIDEO_STORE_NAME).clear();
    } catch {}
  },
};
