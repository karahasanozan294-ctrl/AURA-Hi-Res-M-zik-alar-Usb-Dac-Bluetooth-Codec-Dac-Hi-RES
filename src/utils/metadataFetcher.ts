/**
 * Automatic Internet Album Art & Metadata Scraper Engine
 * Fetches high-resolution 24-bit TrueColor album covers and metadata via iTunes & MusicBrainz APIs
 */

import { AudioTrack } from '../types/audio';
import { normalizeSongKey } from './folderScanner';
import { MusicDatabase } from './musicDatabase';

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

/**
 * Searches iTunes Search API for song metadata and 1000x1000 high-resolution album artwork
 */
export async function searchOnlineMetadata(
  title: string,
  artist?: string
): Promise<FetchedMetadata | null> {
  const cleanTitle = normalizeSongKey(title);
  if (!cleanTitle || cleanTitle.length < 2) return null;

  const searchQuery = artist ? `${artist} ${title}` : title;
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    searchQuery
  )}&entity=song&limit=6`;

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) return null;

    const data = await response.json();
    if (!data.results || data.results.length === 0) {
      // If combined search failed, try searching with just clean title
      if (artist) {
        return searchOnlineMetadata(title);
      }
      return null;
    }

    // Rank results to find the best match
    let bestResult = data.results[0];
    let highestScore = 0;

    for (const item of data.results) {
      const itemTitle = normalizeSongKey(item.trackName || '');
      const itemArtist = normalizeSongKey(item.artistName || '');

      let score = 50;
      if (itemTitle === cleanTitle) score += 35;
      else if (itemTitle.includes(cleanTitle) || cleanTitle.includes(itemTitle)) score += 20;

      if (artist) {
        const cleanArtist = normalizeSongKey(artist);
        if (itemArtist === cleanArtist) score += 25;
        else if (itemArtist.includes(cleanArtist) || cleanArtist.includes(itemArtist)) score += 15;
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
      title: bestResult.trackName || title,
      artist: bestResult.artistName || artist || 'Bilinmeyen Sanatçı',
      album: bestResult.collectionName || bestResult.trackName || 'Bilinmeyen Albüm',
      coverUrl: highResCoverUrl,
      releaseYear,
      genre: bestResult.primaryGenreName,
      source: 'itunes',
      score: highestScore,
    };
  } catch (err) {
    console.warn('iTunes metadata search error:', err);
    return null;
  }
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

    // Only skip if track already has non-procedural cover and valid album/artist
    const hasRealCover =
      track.coverUrl && !track.coverUrl.startsWith('data:image/svg+xml');

    if (onProgress) {
      onProgress(i + 1, enrichedTracks.length, track.title, false);
    }

    try {
      const metadata = await searchOnlineMetadata(track.title, track.artist);

      if (metadata && metadata.coverUrl) {
        let changed = false;

        if (!hasRealCover || !track.coverUrl) {
          track.coverUrl = metadata.coverUrl;
          changed = true;
        }

        if (metadata.artist && (!track.artist || track.artist === 'Bilinmeyen' || track.artist === 'AuraSub Master Lab')) {
          track.artist = metadata.artist;
          changed = true;
        }

        if (metadata.album && (!track.album || track.album === 'Bilinmeyen Albüm')) {
          track.album = metadata.album;
          changed = true;
        }

        if (changed) {
          updatedCount++;
          if (onProgress) {
            onProgress(i + 1, enrichedTracks.length, track.title, true);
          }

          // Persist enriched track to IndexedDB
          if (track.sourceType === 'file') {
            await MusicDatabase.saveTracks([track]);
          }
        }
      }
    } catch (e) {
      console.warn('Could not enrich track:', track.title, e);
    }

    // Small courteous pause between queries
    await new Promise((resolve) => setTimeout(resolve, 200));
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
