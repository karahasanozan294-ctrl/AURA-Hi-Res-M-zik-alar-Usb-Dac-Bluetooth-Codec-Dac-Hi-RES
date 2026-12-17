import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import { AudioTrack } from '../types/audio';
import { detectAudioFormat } from '../audio/defaultTracks';
import { generateProceduralCoverArt, parseLrcLyrics } from './lyricsParser';

export const SCOPES = ['https://www.googleapis.com/auth/drive.readonly'];

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';

const resolvedFirebaseConfig = {
  ...defaultFirebaseConfig,
  ...(import.meta.env.VITE_FIREBASE_API_KEY
    ? { apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY).trim() }
    : {}),
  ...(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
    ? { authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN).trim() }
    : {}),
  ...(import.meta.env.VITE_FIREBASE_PROJECT_ID
    ? { projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID).trim() }
    : {}),
  ...(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET
    ? { storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET).trim() }
    : {}),
  ...(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
    ? { messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID).trim() }
    : {}),
  ...(import.meta.env.VITE_FIREBASE_APP_ID
    ? { appId: String(import.meta.env.VITE_FIREBASE_APP_ID).trim() }
    : {}),
};

const DRIVE_API_KEY = (import.meta.env.VITE_GOOGLE_DRIVE_API_KEY || '').trim();

const app = getApps().length > 0 ? getApp() : initializeApp(resolvedFirebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

// Strict in-memory caching ONLY (never store OAuth access tokens in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const authInvalidatedListeners = new Set<(reason: 'missing' | 'expired') => void>();

export class DriveAuthError extends Error {
  public readonly code: 'AUTH_REQUIRED' | 'TOKEN_EXPIRED';

  constructor(code: 'AUTH_REQUIRED' | 'TOKEN_EXPIRED', message?: string) {
    super(message || code);
    this.name = 'DriveAuthError';
    this.code = code;
  }
}

export interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  isAudio: boolean;
  isLyric: boolean;
  sizeBytes: number;
  modifiedTime?: string;
  thumbnailLink?: string;
}

export interface DriveListResult {
  items: DriveItem[];
  nextPageToken?: string;
}

const AUDIO_EXTENSIONS = new Set([
  'flac',
  'alac',
  'wav',
  'mp3',
  'm4a',
  'mp4',
  'aac',
  'ogg',
  'opus',
  'aiff',
  'aif',
]);

function getExtension(fileName: string): string {
  const parts = fileName.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}

function isSupportedAudioFile(name: string, mimeType: string): boolean {
  const ext = getExtension(name);
  if (AUDIO_EXTENSIONS.has(ext)) return true;
  const lowerMime = (mimeType || '').toLowerCase();
  return lowerMime.startsWith('audio/');
}

function isSupportedLyricFile(name: string): boolean {
  return getExtension(name) === 'lrc';
}

function notifyAuthInvalidated(reason: 'missing' | 'expired') {
  authInvalidatedListeners.forEach((cb) => {
    try {
      cb(reason);
    } catch {}
  });
}

export function subscribeDriveAuthInvalidated(
  cb: (reason: 'missing' | 'expired') => void
): () => void {
  authInvalidatedListeners.add(cb);
  return () => {
    authInvalidatedListeners.delete(cb);
  };
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function googleDriveSignIn(): Promise<{ user: User; accessToken: string }> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token could not be retrieved');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getDriveAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export function getDriveAccessTokenSync(): string | null {
  return cachedAccessToken;
}

export function getCurrentDriveUser(): User | null {
  return auth.currentUser;
}

export async function logoutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

function buildDriveUrl(path: string, params: Record<string, string>): string {
  const url = new URL(`${DRIVE_API_BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }
  if (DRIVE_API_KEY) {
    url.searchParams.set('key', DRIVE_API_KEY);
  }
  return url.toString();
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function listDriveFolderContents(
  folderId = 'root',
  searchQuery = '',
  pageToken?: string
): Promise<DriveListResult> {
  const token = cachedAccessToken;
  if (!token) {
    notifyAuthInvalidated('missing');
    throw new DriveAuthError('AUTH_REQUIRED');
  }

  const trimmedQuery = searchQuery.trim();
  const safeParent = escapeDriveQueryValue(folderId || 'root');

  let q = '';
  if (trimmedQuery.length > 0) {
    const escaped = escapeDriveQueryValue(trimmedQuery);
    q =
      `trashed = false and name contains '${escaped}' and (` +
      `mimeType = 'application/vnd.google-apps.folder' or ` +
      `mimeType contains 'audio/' or ` +
      `mimeType = 'video/mp4' or ` +
      `name contains '.flac' or name contains '.wav' or name contains '.mp3' or ` +
      `name contains '.m4a' or name contains '.alac' or name contains '.aac' or ` +
      `name contains '.ogg' or name contains '.opus' or name contains '.lrc')`;
  } else {
    q = `'${safeParent}' in parents and trashed = false`;
  }

  const url = buildDriveUrl('/files', {
    q,
    pageSize: '100',
    orderBy: 'folder,name',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,thumbnailLink)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    ...(pageToken ? { pageToken } : {}),
  });

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthInvalidated('expired');
    throw new DriveAuthError('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Drive API error (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as {
    nextPageToken?: string;
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      thumbnailLink?: string;
    }>;
  };

  const items: DriveItem[] = [];
  for (const raw of data.files || []) {
    const isFolder = raw.mimeType === 'application/vnd.google-apps.folder';
    const isAudio = !isFolder && isSupportedAudioFile(raw.name, raw.mimeType);
    const isLyric = !isFolder && isSupportedLyricFile(raw.name);
    if (!isFolder && !isAudio && !isLyric) continue;
    items.push({
      id: raw.id,
      name: raw.name,
      mimeType: raw.mimeType,
      isFolder,
      isAudio,
      isLyric,
      sizeBytes: Number(raw.size || 0) || 0,
      modifiedTime: raw.modifiedTime,
      thumbnailLink: raw.thumbnailLink,
    });
  }

  return {
    items,
    nextPageToken: data.nextPageToken,
  };
}

export async function fetchDriveFileBlob(
  fileId: string,
  fallbackMimeType = 'audio/mpeg',
  onProgress?: (loaded: number, total: number) => void
): Promise<Blob> {
  const token = cachedAccessToken;
  if (!token) {
    notifyAuthInvalidated('missing');
    throw new DriveAuthError('AUTH_REQUIRED');
  }

  const url = buildDriveUrl(`/files/${encodeURIComponent(fileId)}`, {
    alt: 'media',
    supportsAllDrives: 'true',
  });

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthInvalidated('expired');
    throw new DriveAuthError('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    throw new Error(`Google Drive download failed (${res.status})`);
  }

  const contentType = res.headers.get('content-type') || fallbackMimeType || 'audio/mpeg';
  const totalBytes = Number(res.headers.get('content-length') || 0) || 0;

  if (!onProgress || !res.body?.getReader) {
    const blob = await res.blob();
    return blob.type ? blob : new Blob([blob], { type: contentType });
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      const copy = new Uint8Array(value.byteLength);
      copy.set(value);
      chunks.push(copy);
      loaded += value.byteLength;
      onProgress(loaded, totalBytes);
    }
  }

  return new Blob(chunks, { type: contentType });
}

export async function fetchDriveTextFile(fileId: string): Promise<string> {
  const token = cachedAccessToken;
  if (!token) {
    notifyAuthInvalidated('missing');
    throw new DriveAuthError('AUTH_REQUIRED');
  }

  const url = buildDriveUrl(`/files/${encodeURIComponent(fileId)}`, {
    alt: 'media',
    supportsAllDrives: 'true',
  });

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthInvalidated('expired');
    throw new DriveAuthError('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    throw new Error(`Failed to fetch Drive text file (${res.status})`);
  }

  return await res.text();
}

export function createTrackFromDriveItem(
  item: DriveItem,
  options?: { folderName?: string; lrcText?: string; lrcFileName?: string }
): AudioTrack {
  const format = detectAudioFormat(item.name, item.mimeType);

  let defaultSampleRate = 48000;
  let defaultBitDepth: '16' | '24' | '32' = '16';
  let defaultBitrate = 320;

  if (format === 'FLAC') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 3100;
  } else if (format === 'WAV') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 4608;
  } else if (format === 'ALAC') {
    defaultSampleRate = 96000;
    defaultBitDepth = '24';
    defaultBitrate = 2800;
  } else if (format === 'MP4') {
    defaultSampleRate = 48000;
    defaultBitDepth = '24';
    defaultBitrate = 512;
  }

  const baseName = item.name.replace(/\.[^/.]+$/, '');
  const parts = baseName.split(' - ');
  const artist = parts.length > 1 ? parts[0].trim() : 'Google Drive';
  const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;

  const accentColor =
    format === 'FLAC' ? '#06b6d4' : format === 'WAV' ? '#f59e0b' : '#4285f4';
  const coverUrl = generateProceduralCoverArt(title, artist, accentColor);

  const lrcText = options?.lrcText;
  const syncedLyrics = lrcText ? parseLrcLyrics(lrcText) : undefined;

  return {
    id: `gdrive-${item.id}`,
    title,
    artist,
    album: options?.folderName ? `Google Drive · ${options.folderName}` : 'Google Drive',
    duration: 180,
    format,
    sampleRate: defaultSampleRate,
    bitDepth: defaultBitDepth,
    bitrateKbps: defaultBitrate,
    sourceType: 'gdrive',
    driveFileId: item.id,
    driveMimeType: item.mimeType,
    driveSizeBytes: item.sizeBytes,
    driveFolderName: options?.folderName || 'My Drive',
    coverColor: accentColor,
    coverUrl,
    lyrics: lrcText,
    syncedLyrics,
    lrcFileName: options?.lrcFileName,
    hasSeparateLrc: !!lrcText,
    addedAt: Date.now(),
  };
}

export function formatDriveFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
