import { createTrackFromFile } from '../audio/defaultTracks';
import { AudioTrack } from '../types/audio';
import { MusicDatabase } from './musicDatabase';
import { parseLrcLyrics } from './lyricsParser';

const AUDIO_EXTENSIONS = new Set([
  'flac',
  'alac',
  'mp3',
  'mp4',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'oga',
  'caf',
  'opus',
]);

const LYRIC_EXTENSIONS = new Set(['lrc', 'txt']);

export function isAudioFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return AUDIO_EXTENSIONS.has(ext);
}

export function isLyricFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return LYRIC_EXTENSIONS.has(ext);
}

/**
 * Normalizes title/artist/filename for robust fuzzy matching:
 * Handles Turkish characters, removes extensions, track numbers (e.g. 01 - ), and common noise.
 */
export function normalizeSongKey(str: string): string {
  if (!str) return '';

  return str
    .toLowerCase()
    // Strip file extension (including compound .lrc.txt)
    .replace(/(?:\.lrc)?\.[a-z0-9]{2,5}$/i, '')
    // Turkish character replacements
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    // Remove leading track numbers (e.g. "01 - ", "02. ", "1 ")
    .replace(/^\s*\d+[\s._-]+/, '')
    // Remove typical noise tags (e.g. (Official Audio), [Lyrics], [HQ], (Master))
    .replace(/\s*[\(\[][^\)\]]*(official|lyrics|audio|video|master|flac|hq|remix|hd|320)[^\)\]]*[\)\]]/gi, '')
    // Replace non-alphanumeric with spaces
    .replace(/[^a-z0-9]/g, ' ')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts title and artist tags from an LRC file content if present:
 * [ti:Song Title]
 * [ar:Artist Name]
 */
export function extractLrcMetaTags(lrcContent: string): { title?: string; artist?: string } {
  const titleMatch = lrcContent.match(/\[ti:\s*([^\]]+)\]/i);
  const artistMatch = lrcContent.match(/\[ar:\s*([^\]]+)\]/i);

  return {
    title: titleMatch ? titleMatch[1].trim() : undefined,
    artist: artistMatch ? artistMatch[1].trim() : undefined,
  };
}

/**
 * Matches an LRC file to the best fitting track in the given library
 */
export function findBestMatchingTrack(
  lrcFileName: string,
  lrcContent: string,
  tracks: AudioTrack[]
): AudioTrack | null {
  if (!tracks || tracks.length === 0) return null;

  const normalizedLrcName = normalizeSongKey(lrcFileName);
  const { title: tagTitle, artist: tagArtist } = extractLrcMetaTags(lrcContent);
  const normalizedTagTitle = tagTitle ? normalizeSongKey(tagTitle) : '';

  // 1. Try matching against embedded [ti:...] tag in LRC
  if (normalizedTagTitle) {
    const tagMatch = tracks.find((t) => {
      const normTrackTitle = normalizeSongKey(t.title);
      return normTrackTitle === normalizedTagTitle || normTrackTitle.includes(normalizedTagTitle);
    });
    if (tagMatch) return tagMatch;
  }

  // 2. Exact normalized filename match (e.g. "iki_deli.lrc" <-> "iki deli.flac")
  const exactMatch = tracks.find((t) => {
    const normTrackTitle = normalizeSongKey(t.title);
    const normFileName = t.file ? normalizeSongKey(t.file.name) : '';
    return normTrackTitle === normalizedLrcName || (normFileName && normFileName === normalizedLrcName);
  });
  if (exactMatch) return exactMatch;

  // 3. Match if LRC filename contains Track Title and Artist
  const artistTitleMatch = tracks.find((t) => {
    const normTrackTitle = normalizeSongKey(t.title);
    const normArtist = normalizeSongKey(t.artist);
    if (!normTrackTitle || normTrackTitle.length < 3) return false;

    const combinedKey = `${normArtist} ${normTrackTitle}`.trim();
    if (normalizedLrcName.includes(combinedKey) || combinedKey.includes(normalizedLrcName)) {
      return true;
    }

    // Check if both track title and artist are present in the lrc filename
    return normalizedLrcName.includes(normTrackTitle) && (normArtist.length < 3 || normalizedLrcName.includes(normArtist));
  });
  if (artistTitleMatch) return artistTitleMatch;

  // 4. Substring inclusion match (e.g. "Hande Yener - İki Deli (Official).lrc" contains "iki deli")
  const substringMatch = tracks.find((t) => {
    const normTrackTitle = normalizeSongKey(t.title);
    if (normTrackTitle.length >= 3 && normalizedLrcName.includes(normTrackTitle)) {
      return true;
    }
    if (normalizedLrcName.length >= 4 && normTrackTitle.includes(normalizedLrcName)) {
      return true;
    }
    return false;
  });

  return substringMatch || null;
}

/**
 * Scans a folder via modern Web File System Access API
 * Traverses directories, detects audio files AND lyric files (.lrc, .txt),
 * automatically matches and embeds lyrics into each respective song!
 */
export async function scanDirectoryViaApi(
  onProgress?: (foundCount: number, currentName: string) => void,
  options?: { includeSubfolders?: boolean }
): Promise<{ tracks: AudioTrack[]; matchedLyricsCount: number; folderName: string }> {
  if (!('showDirectoryPicker' in window)) {
    throw new Error('DirectoryPickerNotSupported');
  }

  const includeSubfolders = options?.includeSubfolders ?? true;
  const dirHandle = await (window as any).showDirectoryPicker({
    mode: 'read',
  });

  const audioFiles: File[] = [];
  const lyricFiles: File[] = [];

  async function traverseDir(handle: any, depth = 0) {
    for await (const entry of handle.values()) {
      if (entry.kind === 'file') {
        if (isAudioFile(entry.name)) {
          const file = await entry.getFile();
          audioFiles.push(file);
          if (onProgress) {
            onProgress(audioFiles.length, entry.name);
          }
        } else if (isLyricFile(entry.name)) {
          const file = await entry.getFile();
          lyricFiles.push(file);
        }
      } else if (entry.kind === 'directory' && includeSubfolders) {
        try {
          await traverseDir(entry, depth + 1);
        } catch (e) {
          console.warn('Could not read subfolder:', entry.name, e);
        }
      }
    }
  }

  await traverseDir(dirHandle, 0);

  // 1. Convert audio files to AudioTrack models
  const tracks: AudioTrack[] = [];
  for (const file of audioFiles) {
    const track = await createTrackFromFile(file);
    tracks.push(track);
  }

  // 2. Read lyric files and automatically embed matching lyrics into tracks
  let matchedLyricsCount = 0;
  for (const lrcFile of lyricFiles) {
    try {
      const lrcText = await lrcFile.text();
      const matchedTrack = findBestMatchingTrack(lrcFile.name, lrcText, tracks);

      if (matchedTrack) {
        matchedTrack.lyrics = lrcText;
        matchedTrack.syncedLyrics = parseLrcLyrics(lrcText);
        matchedTrack.lrcFileName = lrcFile.name;
        matchedTrack.hasSeparateLrc = true;
        matchedLyricsCount++;

        // Persist individual lyric override
        await MusicDatabase.saveTrackLyric(matchedTrack.id, lrcText, lrcFile.name);
      }
    } catch (e) {
      console.warn('Could not process lyric file:', lrcFile.name, e);
    }
  }

  // 3. Persist scanned library to phone's IndexedDB
  await MusicDatabase.saveTracks(tracks);

  return {
    tracks,
    matchedLyricsCount,
    folderName: dirHandle?.name || 'Seçili Klasör',
  };
}

/**
 * Processes a FileList from folder input or multi-file input.
 * Pairs audio files with their respective .lrc files automatically.
 */
export async function processScannedFileList(
  fileList: FileList | File[],
  onProgress?: (processedCount: number, totalCount: number, currentName: string) => void,
  options?: { includeSubfolders?: boolean }
): Promise<{ tracks: AudioTrack[]; matchedLyricsCount: number; folderName?: string }> {
  const includeSubfolders = options?.includeSubfolders ?? true;
  const rawFiles = Array.from(fileList);
  const firstRel = (rawFiles[0] as any)?.webkitRelativePath as string | undefined;
  const folderName = firstRel && firstRel.includes('/') ? firstRel.split('/')[0] : undefined;

  const allFiles = includeSubfolders
    ? rawFiles
    : rawFiles.filter((f) => {
        const rel = (f as any)?.webkitRelativePath as string | undefined;
        if (!rel) return true;
        return rel.split('/').length <= 2;
      });

  const audioFiles = allFiles.filter(
    (f) => isAudioFile(f.name) || f.type.startsWith('audio/') || f.type === 'video/mp4'
  );
  const lyricFiles = allFiles.filter((f) => isLyricFile(f.name));

  const tracks: AudioTrack[] = [];

  for (let i = 0; i < audioFiles.length; i++) {
    const file = audioFiles[i];
    if (onProgress) {
      onProgress(i + 1, audioFiles.length, file.name);
    }
    const track = await createTrackFromFile(file);
    tracks.push(track);
  }

  // Match and embed lyrics
  let matchedLyricsCount = 0;
  for (const lrcFile of lyricFiles) {
    try {
      const lrcText = await lrcFile.text();
      const matchedTrack = findBestMatchingTrack(lrcFile.name, lrcText, tracks);

      if (matchedTrack) {
        matchedTrack.lyrics = lrcText;
        matchedTrack.syncedLyrics = parseLrcLyrics(lrcText);
        matchedTrack.lrcFileName = lrcFile.name;
        matchedTrack.hasSeparateLrc = true;
        matchedLyricsCount++;

        // Persist individual lyric
        await MusicDatabase.saveTrackLyric(matchedTrack.id, lrcText, lrcFile.name);
      }
    } catch (e) {
      console.warn('LRC match error:', e);
    }
  }

  // Persist to IndexedDB
  await MusicDatabase.saveTracks(tracks);

  return { tracks, matchedLyricsCount, folderName };
}

/**
 * Dedicated matcher: Takes standalone .lrc / .txt files selected from the phone,
 * and automatically matches and embeds each file into the appropriate track in the user's existing library.
 */
export async function matchLyricFilesToLibrary(
  lyricFiles: FileList | File[],
  existingTracks: AudioTrack[]
): Promise<{
  matchedCount: number;
  updatedTracks: AudioTrack[];
  matchedDetails: Array<{ trackTitle: string; lrcFileName: string }>;
}> {
  const files = Array.from(lyricFiles).filter((f) => isLyricFile(f.name));
  const updatedTracks = [...existingTracks];
  const matchedDetails: Array<{ trackTitle: string; lrcFileName: string }> = [];

  for (const lrcFile of files) {
    try {
      const lrcText = await lrcFile.text();
      const matchedTrack = findBestMatchingTrack(lrcFile.name, lrcText, updatedTracks);

      if (matchedTrack) {
        matchedTrack.lyrics = lrcText;
        matchedTrack.syncedLyrics = parseLrcLyrics(lrcText);
        matchedTrack.lrcFileName = lrcFile.name;
        matchedTrack.hasSeparateLrc = true;

        matchedDetails.push({
          trackTitle: matchedTrack.title,
          lrcFileName: lrcFile.name,
        });

        // Persist separate lyric file for this track
        await MusicDatabase.saveTrackLyric(matchedTrack.id, lrcText, lrcFile.name);

        if (matchedTrack.sourceType !== 'demo') {
          await MusicDatabase.saveTracks([matchedTrack]);
        }
      }
    } catch (e) {
      console.warn('Error reading lyric file:', lrcFile.name, e);
    }
  }

  return {
    matchedCount: matchedDetails.length,
    updatedTracks,
    matchedDetails,
  };
}
