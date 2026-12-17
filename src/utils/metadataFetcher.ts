/**
 * Automatic Internet Album Art & Metadata Scraper Engine
 * Fetches high-resolution 24-bit TrueColor album covers and metadata via iTunes & MusicBrainz APIs
 */

import { AudioTrack } from '../types/audio';
import { normalizeSongKey } from './folderScanner';
import { MusicDatabase } from './musicDatabase';
import { NativeBridge } from './nativeBridge';

export interface FetchedMetadata {
  title: string;
  artist: string;
  album: string;
  coverUrl?: string;
  releaseYear?: string;
  genre?: string;
  source: 'itunes' | 'musicbrainz' | 'embedded';
  score: number; // 0 to 100 confidence
}

const UNKNOWN_ARTIST_TOKENS = new Set([
  'bilinmeyen sanatçı',
  'bilinmeyen',
  'unknown',
  '<unknown>',
  'unknown artist',
  'aurasub master lab',
  'telefon hafızası',
  'various artists',
]);

export function isUsableCoverUrl(coverUrl?: string): boolean {
  if (!coverUrl || coverUrl.trim().length === 0) return false;
  if (coverUrl.startsWith('data:image/svg+xml')) return false;
  if (coverUrl.startsWith('content://media/external/audio/albumart')) return false;
  return true;
}

function cleanQueryText(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/\([^)]*(official|video|audio|lyrics|klip|hd|hq|flac|mp3|320|kbps|24bit|96khz|remix)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\.(mp3|flac|wav|m4a|aac|ogg|alac|opus)$/i, '')
    .replace(/[_|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeArtist(artist?: string): string {
  const cleaned = cleanQueryText(artist);
  if (!cleaned || UNKNOWN_ARTIST_TOKENS.has(cleaned.toLowerCase())) {
    return '';
  }
  return cleaned;
}

/**
 * Searches Android Native HTTP (iTunes TR/Global + Deezer) and Browser iTunes API
 * for high-resolution 1000x1000 album artwork and metadata.
 */
export async function searchOnlineMetadata(
  title: string,
  artist?: string
): Promise<FetchedMetadata | null> {
  const cleanedTitle = cleanQueryText(title);
  const cleanedArtist = sanitizeArtist(artist);
  const cleanTitleKey = normalizeSongKey(cleanedTitle || title);
  if (!cleanTitleKey || cleanTitleKey.length < 2) return null;

  // 1. In Android APK, try native Java HttpURLConnection (bypasses WebView CORS, searches iTunes TR + Global + Deezer)
  if (NativeBridge.isNativeApk()) {
    const nativeHit = NativeBridge.fetchOnlineCoverNative(cleanedTitle || title, cleanedArtist);
    if (nativeHit?.coverUrl) {
      return {
        title: nativeHit.title || cleanedTitle || title,
        artist: nativeHit.artist || cleanedArtist || artist || 'Bilinmeyen Sanatçı',
        album: nativeHit.album || cleanedTitle || title,
        coverUrl: nativeHit.coverUrl,
        source: 'itunes',
        score: 95,
      };
    }
  }

  const searchQuery = cleanedArtist ? `${cleanedArtist} ${cleanedTitle}` : cleanedTitle;
  const candidateUrls = [
    `https://itunes.apple.com/search?term=${encodeURIComponent(searchQuery)}&country=tr&entity=song&limit=6`,
    `https://itunes.apple.com/search?term=${encodeURIComponent(searchQuery)}&entity=song&limit=6`,
  ];

  for (const url of candidateUrls) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) continue;

      const data = await response.json();
      if (!data.results || data.results.length === 0) {
        continue;
      }

      // Rank results to find the best match
      let bestResult = data.results[0];
      let highestScore = 0;

      for (const item of data.results) {
        const itemTitle = normalizeSongKey(item.trackName || '');
        const itemArtist = normalizeSongKey(item.artistName || '');

        let score = 50;
        if (itemTitle === cleanTitleKey) score += 35;
        else if (itemTitle.includes(cleanTitleKey) || cleanTitleKey.includes(itemTitle)) score += 20;

        if (cleanedArtist) {
          const cleanArtistKey = normalizeSongKey(cleanedArtist);
          if (itemArtist === cleanArtistKey) score += 25;
          else if (itemArtist.includes(cleanArtistKey) || cleanArtistKey.includes(itemArtist)) score += 15;
        }

        if (score > highestScore) {
          highestScore = score;
          bestResult = item;
        }
      }

      // Convert standard 100x100 thumbnail to ultra-high-res 1000x1000 24-bit TrueColor cover art
      let highResCoverUrl = bestResult.artworkUrl100 || bestResult.artworkUrl60;
      if (highResCoverUrl) {
        highResCoverUrl = highResCoverUrl
          .replace('/100x100bb.jpg', '/1000x1000bb.jpg')
          .replace('/60x60bb.jpg', '/1000x1000bb.jpg')
          .replace('/100x100bb.png', '/1000x1000bb.png');
      }

      const releaseYear = bestResult.releaseDate ? bestResult.releaseDate.substring(0, 4) : undefined;

      return {
        title: bestResult.trackName || cleanedTitle || title,
        artist: bestResult.artistName || cleanedArtist || 'Bilinmeyen Sanatçı',
        album: bestResult.collectionName || bestResult.trackName || 'Bilinmeyen Albüm',
        coverUrl: highResCoverUrl,
        releaseYear,
        genre: bestResult.primaryGenreName,
        source: 'itunes',
        score: highestScore,
      };
    } catch (err) {
      console.warn('iTunes metadata search error:', err);
    }
  }

  // Retry with title only if combined artist+title search failed
  if (cleanedArtist) {
    return searchOnlineMetadata(cleanedTitle || title);
  }

  return null;
}

/**
 * Automatically scans and enriches a list of tracks with online metadata and album artwork.
 * Updates tracks in place and persists to IndexedDB.
 */
export async function batchEnrichTracksMetadata(
  tracks: AudioTrack[],
  onProgress?: (processed: number, total: number, currentTrack: string, matched: boolean) => void
): Promise<{
  updatedCount: number;
  enrichedTracks: AudioTrack[];
}> {
  let updatedCount = 0;
  const enrichedTracks = [...tracks];

  for (let i = 0; i < enrichedTracks.length; i++) {
    const track = enrichedTracks[i];
    const hasRealCover = isUsableCoverUrl(track.coverUrl);

    if (onProgress) {
      onProgress(i + 1, enrichedTracks.length, track.title, false);
    }

    // Try fast native embedded art first if missing
    if (!hasRealCover && track.nativePath) {
      const embedded = NativeBridge.extractEmbeddedCoverDataUrl(track.nativePath);
      if (embedded) {
        track.coverUrl = embedded;
        updatedCount++;
        if (onProgress) {
          onProgress(i + 1, enrichedTracks.length, track.title, true);
        }
        if (track.sourceType !== 'demo') {
          await MusicDatabase.saveTracks([track]);
        }
        continue;
      }
    }

    if (hasRealCover && track.artist && !UNKNOWN_ARTIST_TOKENS.has(track.artist.toLowerCase())) {
      continue;
    }

    try {
      const metadata = await searchOnlineMetadata(track.title, track.artist);

      if (metadata && metadata.coverUrl) {
        let changed = false;

        if (!isUsableCoverUrl(track.coverUrl)) {
          track.coverUrl = metadata.coverUrl;
          changed = true;
        }

        if (
          metadata.artist &&
          (!track.artist || UNKNOWN_ARTIST_TOKENS.has(track.artist.toLowerCase()))
        ) {
          track.artist = metadata.artist;
          changed = true;
        }

        if (
          metadata.album &&
          (!track.album || track.album === 'Bilinmeyen Albüm' || track.album === 'Telefon Hafızası')
        ) {
          track.album = metadata.album;
          changed = true;
        }

        if (changed) {
          updatedCount++;
          if (onProgress) {
            onProgress(i + 1, enrichedTracks.length, track.title, true);
          }

          // Persist enriched track to IndexedDB
          if (track.sourceType !== 'demo') {
            await MusicDatabase.saveTracks([track]);
          }
        }
      }
    } catch (e) {
      console.warn('Could not enrich track:', track.title, e);
    }

    // Small courteous pause between queries
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  return {
    updatedCount,
    enrichedTracks,
  };
}

/**
 * Searches local directory files for image files (cover.jpg, folder.jpg, [title].jpg)
 * and pairs them with corresponding audio files.
 */
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'bmp']);

export function isImageFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return IMAGE_EXTENSIONS.has(ext);
}

export function matchLocalCoverToTrack(
  track: AudioTrack,
  imageFiles: File[]
): string | null {
  if (!imageFiles || imageFiles.length === 0) return null;

  const cleanTrackTitle = normalizeSongKey(track.title);
  const cleanTrackFileName = track.file ? normalizeSongKey(track.file.name) : '';

  // 1. Look for exact track title match: e.g. "İki Deli.jpg"
  const exactImage = imageFiles.find((img) => {
    const cleanImg = normalizeSongKey(img.name);
    return cleanImg === cleanTrackTitle || (cleanTrackFileName && cleanImg === cleanTrackFileName);
  });
  if (exactImage) return URL.createObjectURL(exactImage);

  // 2. Look for folder/album standard cover: cover.jpg, folder.jpg, albumart.jpg, front.jpg
  const commonCover = imageFiles.find((img) => {
    const lower = img.name.toLowerCase();
    return (
      lower.startsWith('cover.') ||
      lower.startsWith('folder.') ||
      lower.startsWith('front.') ||
      lower.startsWith('albumart.') ||
      lower.startsWith('art.')
    );
  });
  if (commonCover) return URL.createObjectURL(commonCover);

  return null;
}
