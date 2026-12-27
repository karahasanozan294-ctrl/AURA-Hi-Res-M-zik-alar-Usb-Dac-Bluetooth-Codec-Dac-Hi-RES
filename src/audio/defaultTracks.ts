import { AudioFormat, AudioTrack } from '../types/audio';
import { extractMetadataFromFile, generateProceduralCoverArt, parseLrcLyrics } from '../utils/lyricsParser';

export const DEFAULT_DEMO_TRACKS: AudioTrack[] = [];

export function detectAudioFormat(fileName: string, mimeType: string): AudioFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  if (ext === 'dsf' || mimeType.includes('dsf')) return 'DSF';
  if (ext === 'dff' || mimeType.includes('dsdiff')) return 'DFF';
  if (ext === 'flac' || mimeType.includes('flac')) return 'FLAC';
  if (ext === 'alac') return 'ALAC';
  if (ext === 'm4a') {
    return 'ALAC';
  }
  if (ext === 'mp4' || mimeType.includes('mp4')) return 'MP4';
  if (ext === 'wav' || mimeType.includes('wav')) return 'WAV';
  if (ext === 'mp3' || mimeType.includes('mpeg')) return 'MP3';
  if (ext === 'ogg' || mimeType.includes('ogg')) return 'OGG';
  if (ext === 'aac' || mimeType.includes('aac')) return 'AAC';

  return 'MP3';
}

export async function createTrackFromFile(file: File): Promise<AudioTrack> {
  const format = detectAudioFormat(file.name, file.type);
  const objectUrl = URL.createObjectURL(file);

  // Default high-res profile based on format
  let defaultSampleRate = 48000;
  let defaultBitDepth: '16' | '24' | '32' = '16';
  let defaultBitrate = 320;

  if (format === 'DSF' || format === 'DFF') {
    defaultSampleRate = 2822400;
    defaultBitDepth = '24';
    defaultBitrate = 5645;
  } else if (format === 'FLAC') {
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

  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const parts = baseName.split(' - ');
  const artist = parts.length > 1 ? parts[0].trim() : 'Yerel Müzik Kitaplığı';
  const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;

  // Extract embedded ID3 Cover Art & Lyrics
  const { coverUrl: embeddedCover, lyrics: embeddedLyrics } = await extractMetadataFromFile(file);

  const coverUrl =
    embeddedCover ||
    generateProceduralCoverArt(
      title,
      artist,
      format === 'DSF' || format === 'DFF'
        ? '#10b981'
        : format === 'FLAC'
          ? '#06b6d4'
          : format === 'WAV'
            ? '#f59e0b'
            : '#a855f7'
    );

  const syncedLyrics = embeddedLyrics ? parseLrcLyrics(embeddedLyrics) : undefined;

  const safeFileSlug = `${file.name}-${file.size}-${file.lastModified}`
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  return new Promise((resolve) => {
    const tempAudio = new Audio();
    let settled = false;

    const buildTrack = (dur: number): AudioTrack => ({
      id: `file-${safeFileSlug}`,
      title,
      artist,
      album: `${format} Dosya Kaynağı`,
      duration: Number.isFinite(dur) && dur > 0 ? dur : 180,
      format,
      sampleRate: defaultSampleRate,
      bitDepth: defaultBitDepth,
      bitrateKbps: defaultBitrate,
      sourceType: 'file',
      file,
      objectUrl,
      coverColor: '#d97706',
      coverUrl,
      lyrics: embeddedLyrics,
      syncedLyrics,
    });

    const cleanupAudio = () => {
      tempAudio.removeEventListener('loadedmetadata', onLoaded);
      tempAudio.removeEventListener('error', onError);
      try {
        tempAudio.pause();
        tempAudio.removeAttribute('src');
        tempAudio.load();
      } catch {}
    };

    const finish = (dur: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanupAudio();
      resolve(buildTrack(dur));
    };

    const onLoaded = () => finish(tempAudio.duration || 180);
    const onError = () => finish(180);

    const timeoutId = window.setTimeout(() => finish(180), 2500);

    tempAudio.preload = 'metadata';
    tempAudio.addEventListener('loadedmetadata', onLoaded);
    tempAudio.addEventListener('error', onError);
    tempAudio.src = objectUrl;
  });
}
