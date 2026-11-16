import { LyricLine } from '../types/audio';

/**
 * Parses standard .lrc lyrics format:
 * [mm:ss.xx] Lyric line text
 * [00:12.50] Hello world
 */
export function parseLrcLyrics(lrcText: string): LyricLine[] {
  if (!lrcText || typeof lrcText !== 'string') return [];

  const lines = lrcText.split(/\r?\n/);
  const result: LyricLine[] = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Skip metadata tags like [ti:Title], [ar:Artist], [al:Album]
    if (/^\[(ti|ar|al|by|offset|length|re|ve):/i.test(trimmed)) {
      continue;
    }

    const matches = Array.from(trimmed.matchAll(timeRegex));
    if (matches.length > 0) {
      // The text is whatever is after the last timestamp
      const text = trimmed.replace(timeRegex, '').trim();

      for (const match of matches) {
        const minutes = parseInt(match[1], 10);
        const seconds = parseInt(match[2], 10);
        let millis = 0;
        if (match[3]) {
          const mStr = match[3];
          millis = parseInt(mStr.padEnd(3, '0').slice(0, 3), 10);
        }
        const timeInSeconds = minutes * 60 + seconds + millis / 1000;
        result.push({ time: timeInSeconds, text });
      }
    } else {
      // Line without time tag: treat as unsynced line if no timestamps found yet
      if (trimmed.length > 0 && !trimmed.startsWith('[')) {
        result.push({ time: -1, text: trimmed });
      }
    }
  }

  // Sort timestamps in ascending order
  return result.sort((a, b) => a.time - b.time);
}

/**
 * Converts an embedded cover image Blob to a compact JPEG data URL (max 512x512)
 * so album art survives restarts without dead blob: URLs or memory spikes.
 */
async function blobToPersistentCoverDataUrl(blob: Blob): Promise<string> {
  if (typeof window === 'undefined') return '';
  try {
    if (typeof createImageBitmap === 'function' && typeof document !== 'undefined') {
      const bitmap = await createImageBitmap(blob);
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(1, bitmap.width), maxDim / Math.max(1, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', 0.84);
        }
      } finally {
        bitmap.close();
      }
    }
  } catch {
    // Fallback to FileReader below
  }

  if (blob.size <= 350 * 1024) {
    return await new Promise<string>((resolve) => {
      try {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      } catch {
        resolve('');
      }
    });
  }

  return '';
}

/**
 * Simple client-side ID3v2 APIC (Attached Picture) and USLT/SYLT (Lyrics) reader
 * Extracts album art image and embedded lyrics directly from audio file ArrayBuffer.
 */
export async function extractMetadataFromFile(file: File): Promise<{
  coverUrl?: string;
  lyrics?: string;
}> {
  try {
    // Read first 512KB where ID3 header and APIC/USLT usually reside
    const slice = file.slice(0, Math.min(file.size, 512 * 1024));
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let coverUrl: string | undefined;
    let lyrics: string | undefined;

    // Check ID3v2 signature ('ID3')
    if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const version = bytes[3];
      let offset = 10;
      const tagSize =
        ((bytes[6] & 0x7f) << 21) |
        ((bytes[7] & 0x7f) << 14) |
        ((bytes[8] & 0x7f) << 7) |
        (bytes[9] & 0x7f);

      const maxOffset = Math.min(bytes.length, 10 + tagSize);

      while (offset < maxOffset - 10) {
        // Frame ID (4 chars in ID3v2.3/v2.4 or 3 chars in ID3v2.2)
        const frameId = String.fromCharCode(
          bytes[offset],
          bytes[offset + 1],
          bytes[offset + 2],
          bytes[offset + 3]
        );

        if (!frameId.match(/^[A-Z0-9]{4}$/)) {
          break;
        }

        // Frame size
        let frameSize = 0;
        if (version === 4) {
          // synchsafe integer in ID3v2.4
          frameSize =
            ((bytes[offset + 4] & 0x7f) << 21) |
            ((bytes[offset + 5] & 0x7f) << 14) |
            ((bytes[offset + 6] & 0x7f) << 7) |
            (bytes[offset + 7] & 0x7f);
        } else {
          // standard 32-bit uint in ID3v2.3
          frameSize =
            (bytes[offset + 4] << 24) |
            (bytes[offset + 5] << 16) |
            (bytes[offset + 6] << 8) |
            bytes[offset + 7];
        }

        if (frameSize <= 0 || offset + 10 + frameSize > bytes.length) {
          break;
        }

        const frameData = bytes.subarray(offset + 10, offset + 10 + frameSize);

        // APIC = Attached picture (Album cover art)
        if (frameId === 'APIC' && !coverUrl) {
          try {
            // Find image format (e.g. image/jpeg or image/png)
            // encoding byte (1 byte) + MIME string (null terminated) + picture type (1 byte) + description (null terminated) + image binary
            let mimeEnd = 1;
            while (mimeEnd < frameData.length && frameData[mimeEnd] !== 0) {
              mimeEnd++;
            }
            const mimeType = String.fromCharCode(...frameData.subarray(1, mimeEnd)) || 'image/jpeg';
            
            // Skip picture type and description
            let imgStart = mimeEnd + 2;
            while (imgStart < frameData.length && frameData[imgStart] !== 0) {
              imgStart++;
            }
            imgStart++; // Move past null terminator

            if (imgStart < frameData.length) {
              const imgBytes = frameData.subarray(imgStart);
              const blob = new Blob([imgBytes], { type: mimeType });
              const dataUrl = await blobToPersistentCoverDataUrl(blob);
              if (dataUrl) {
                coverUrl = dataUrl;
              }
            }
          } catch (e) {
            console.warn('APIC parse warning:', e);
          }
        }

        // USLT = Unsychronized lyric/text transcription
        if (frameId === 'USLT' && !lyrics) {
          try {
            // encoding (1 byte) + language (3 bytes) + content descriptor (null terminated) + lyrics string
            const encoding = frameData[0];
            let textStart = 4;
            while (textStart < frameData.length && frameData[textStart] !== 0) {
              textStart++;
            }
            textStart++;

            if (textStart < frameData.length) {
              const lyricBytes = frameData.subarray(textStart);
              const decoder = new TextDecoder(encoding === 1 ? 'utf-16' : 'utf-8');
              lyrics = decoder.decode(lyricBytes).trim();
            }
          } catch (e) {
            console.warn('USLT parse warning:', e);
          }
        }

        // SYLT = Synchronized lyrics
        if (frameId === 'SYLT' && !lyrics) {
          try {
            const decoder = new TextDecoder('utf-8');
            lyrics = decoder.decode(frameData.subarray(6)).trim();
          } catch (e) {
            // Ignored
          }
        }

        offset += 10 + frameSize;
      }
    }

    return { coverUrl, lyrics };
  } catch (err) {
    console.warn('extractMetadataFromFile error:', err);
    return {};
  }
}

/**
 * Procedural aesthetic SVG Album Art generator
 * Creates rich modern geometric/acoustic audiophile artwork for songs without embedded cover image.
 */
export function generateProceduralCoverArt(title: string, artist: string, color: string): string {
  const safeColor = color || '#f59e0b';
  const initial = (title[0] || 'A').toUpperCase();
  const subInitial = (artist[0] || 'S').toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
    <defs>
      <radialGradient id="bg" cx="50%" cy="50%" r="75%">
        <stop offset="0%" stop-color="${safeColor}" stop-opacity="0.35"/>
        <stop offset="60%" stop-color="#141414" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#0a0a0a"/>
      </radialGradient>
      <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${safeColor}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.2"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg)"/>
    <!-- Vinyl Grooves -->
    <circle cx="200" cy="200" r="170" fill="none" stroke="#262626" stroke-width="1"/>
    <circle cx="200" cy="200" r="145" fill="none" stroke="#1f1f1f" stroke-width="1.5"/>
    <circle cx="200" cy="200" r="120" fill="none" stroke="#262626" stroke-width="1"/>
    <circle cx="200" cy="200" r="95" fill="none" stroke="#1f1f1f" stroke-width="1.5"/>
    <circle cx="200" cy="200" r="70" fill="none" stroke="${safeColor}" stroke-width="2" stroke-opacity="0.6"/>
    <!-- Center Label -->
    <circle cx="200" cy="200" r="50" fill="#171717" stroke="url(#ringGrad)" stroke-width="2.5"/>
    <circle cx="200" cy="200" r="10" fill="#0a0a0a"/>
    <!-- Text Elements -->
    <text x="200" y="195" font-family="system-ui, -apple-system, sans-serif" font-weight="900" font-size="28" fill="${safeColor}" text-anchor="middle">${initial}${subInitial}</text>
    <text x="200" y="215" font-family="system-ui, -apple-system, sans-serif" font-weight="600" font-size="8" fill="#a3a3a3" text-anchor="middle" letter-spacing="2">AURA HI RES</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
