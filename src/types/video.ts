import { inspectVideoAudioFromFile } from '../utils/videoAudioInspector';

export type VideoResolutionTier =
  | '8K UHD'
  | '4K UHD'
  | '2K QHD'
  | '1080p FHD'
  | '720p HD'
  | 'SD'
  | 'Hazır';

export interface VideoItem {
  id: string;
  title: string;
  fileName: string;
  format: string;
  width: number;
  height: number;
  resolutionTag: VideoResolutionTier;
  duration: number; // seconds
  sizeBytes: number;
  objectUrl: string;
  nativePath?: string;
  contentUri?: string;
  file?: File;
  subtitleText?: string;
  subtitleName?: string;
  addedAt: number;
  codecHint?: string;
  audioCodec?: string;
  audioSampleRate?: number;
  audioBitDepth?: string;
  audioChannels?: number;
  audioBitrateKbps?: number;
}

export const ALL_VIDEO_EXTENSIONS = [
  '.mp4',
  '.m4v',
  '.mkv',
  '.webm',
  '.mov',
  '.avi',
  '.wmv',
  '.flv',
  '.ts',
  '.m2ts',
  '.mts',
  '.mpg',
  '.mpeg',
  '.3gp',
  '.3g2',
  '.ogv',
  '.vob',
  '.asf',
  '.f4v',
  '.divx',
  '.hevc',
  '.h265',
  '.265',
  '.av1',
  '.rmvb',
];

export const ALL_SUBTITLE_EXTENSIONS = ['.srt', '.vtt', '.ass', '.ssa'];

export const VIDEO_FILE_ACCEPT = [
  ...ALL_VIDEO_EXTENSIONS,
  ...ALL_SUBTITLE_EXTENSIONS,
  'video/*',
  '.mkv',
  '.mp4',
  '.mov',
  '.avi',
  '.webm',
].join(',');

export function normalizeVideoBaseName(name: string): string {
  return (name || '')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectVideoFormat(pathOrName: string, mimeType = ''): string {
  const lower = (pathOrName || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();
  if (lower.endsWith('.mkv') || mime.includes('matroska')) return 'MKV';
  if (lower.endsWith('.webm') || mime.includes('webm')) return 'WEBM';
  if (lower.endsWith('.mov') || mime.includes('quicktime')) return 'MOV';
  if (lower.endsWith('.avi') || mime.includes('msvideo')) return 'AVI';
  if (lower.endsWith('.wmv') || lower.endsWith('.asf') || mime.includes('wmv')) return 'WMV';
  if (lower.endsWith('.flv') || lower.endsWith('.f4v') || mime.includes('flv')) return 'FLV';
  if (lower.endsWith('.ts') || lower.endsWith('.m2ts') || lower.endsWith('.mts') || mime.includes('mp2t')) return 'TS';
  if (lower.endsWith('.mpg') || lower.endsWith('.mpeg') || mime.includes('mpeg')) return 'MPEG';
  if (lower.endsWith('.vob')) return 'VOB';
  if (lower.endsWith('.3gp') || lower.endsWith('.3g2') || mime.includes('3gpp')) return '3GP';
  if (lower.endsWith('.ogv') || mime.includes('ogg')) return 'OGV';
  if (lower.endsWith('.m4v')) return 'M4V';
  if (lower.endsWith('.hevc') || lower.endsWith('.h265') || lower.endsWith('.265')) return 'HEVC';
  if (lower.endsWith('.av1')) return 'AV1';
  if (lower.endsWith('.divx')) return 'DIVX';
  if (lower.endsWith('.rmvb')) return 'RMVB';
  if (lower.endsWith('.mp4') || mime.includes('mp4')) return 'MP4';
  const extMatch = /\.([a-z0-9]{2,6})$/i.exec(lower);
  return extMatch ? extMatch[1].toUpperCase() : 'VIDEO';
}

export function classifyVideoResolution(width: number, height: number): VideoResolutionTier {
  const maxDim = Math.max(width || 0, height || 0);
  const minDim = Math.min(width || 0, height || 0);
  if (maxDim <= 0) return 'Hazır';
  if (maxDim >= 7000 || minDim >= 4000) return '8K UHD';
  if (maxDim >= 3600 || minDim >= 2000) return '4K UHD';
  if (maxDim >= 2400 || minDim >= 1300) return '2K QHD';
  if (maxDim >= 1800 || minDim >= 1000) return '1080p FHD';
  if (maxDim >= 1200 || minDim >= 680) return '720p HD';
  return 'SD';
}

export function formatFileSizeHuman(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function formatDurationClock(totalSec: number): string {
  if (!totalSec || !Number.isFinite(totalSec) || totalSec <= 0) return '0:00';
  const s = Math.floor(totalSec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatAudioChannelsLabel(channels?: number): string {
  if (!channels || channels <= 0) return '';
  if (channels === 1) return 'Mono';
  if (channels === 2) return '2.0 Stereo';
  if (channels === 6) return '5.1 Surround';
  if (channels === 8) return '7.1 Surround';
  return `${channels} Ch`;
}

export function buildVideoAudioSummary(v: Pick<VideoItem, 'audioCodec' | 'audioBitDepth' | 'audioSampleRate' | 'audioChannels' | 'audioBitrateKbps'>): string {
  const parts: string[] = [];
  if (v.audioCodec) parts.push(v.audioCodec);
  if (v.audioBitDepth) parts.push(`${v.audioBitDepth}-Bit`);
  if (v.audioSampleRate && v.audioSampleRate > 0) {
    const khz = v.audioSampleRate / 1000;
    parts.push(`${Number.isInteger(khz) ? khz : khz.toFixed(1)} kHz`);
  }
  const ch = formatAudioChannelsLabel(v.audioChannels);
  if (ch) parts.push(ch);
  if (v.audioBitrateKbps && v.audioBitrateKbps > 0) {
    parts.push(v.audioBitrateKbps >= 1000 ? `${(v.audioBitrateKbps / 1000).toFixed(2)} Mbps` : `${v.audioBitrateKbps} kbps`);
  }
  return parts.join(' · ');
}

export function isSupportedVideoFile(file: File): boolean {
  const name = (file.name || '').toLowerCase();
  if (file.type && file.type.startsWith('video/')) return true;
  return ALL_VIDEO_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function isSupportedSubtitleFile(file: File): boolean {
  const name = (file.name || '').toLowerCase();
  return ALL_SUBTITLE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export async function createVideoItemsFromFiles(fileList: FileList | File[]): Promise<VideoItem[]> {
  const files = Array.from(fileList);
  const subtitleMap = new Map<string, { name: string; text: string }>();

  for (const f of files) {
    if (isSupportedSubtitleFile(f) && f.size <= 4 * 1024 * 1024) {
      try {
        const text = await f.text();
        const key = normalizeVideoBaseName(f.name);
        if (key && text.trim()) {
          subtitleMap.set(key, { name: f.name, text });
        }
      } catch {}
    }
  }

  const items: VideoItem[] = [];
  for (const f of files) {
    if (!isSupportedVideoFile(f)) continue;
    const key = normalizeVideoBaseName(f.name);
    const sub = subtitleMap.get(key);
    const title = f.name.replace(/\.[^/.]+$/, '');
    const format = detectVideoFormat(f.name, f.type);

    // Quick heuristic from filename if labeled 8K / 4K before metadata loads
    let width = 0;
    let height = 0;
    let resolutionTag: VideoResolutionTier = 'Hazır';
    if (/\b8k\b|4320p/i.test(f.name)) {
      width = 7680;
      height = 4320;
      resolutionTag = '8K UHD';
    } else if (/\b4k\b|2160p|uhd/i.test(f.name)) {
      width = 3840;
      height = 2160;
      resolutionTag = '4K UHD';
    }

    const audioMeta = await inspectVideoAudioFromFile(f);

    items.push({
      id: `vid-file-${f.name}-${f.size}-${f.lastModified}`,
      title,
      fileName: f.name,
      format,
      width,
      height,
      resolutionTag,
      duration: 0,
      sizeBytes: f.size,
      objectUrl: URL.createObjectURL(f),
      file: f,
      subtitleText: sub?.text,
      subtitleName: sub?.name,
      addedAt: Date.now(),
      audioCodec: audioMeta.audioCodec,
      audioSampleRate: audioMeta.audioSampleRate,
      audioBitDepth: audioMeta.audioBitDepth,
      audioChannels: audioMeta.audioChannels,
      audioBitrateKbps: audioMeta.audioBitrateKbps,
    });
  }

  return items;
}
