export interface DetectedVideoAudioInfo {
  audioCodec?: string;
  audioSampleRate?: number;
  audioBitDepth?: string;
  audioChannels?: number;
  audioBitrateKbps?: number;
}

function readU16BE(buf: Uint8Array, off: number): number {
  return (buf[off] << 8) | buf[off + 1];
}

function readU32BE(buf: Uint8Array, off: number): number {
  return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
}

function readU16LE(buf: Uint8Array, off: number): number {
  return buf[off] | (buf[off + 1] << 8);
}

function readU32LE(buf: Uint8Array, off: number): number {
  return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
}

function asciiStr(buf: Uint8Array, off: number, len: number): string {
  let out = '';
  const end = Math.min(buf.length, off + len);
  for (let i = off; i < end; i++) {
    out += String.fromCharCode(buf[i]);
  }
  return out;
}

function findBytes(haystack: Uint8Array, needle: number[], start = 0, end = haystack.length): number {
  const limit = Math.min(end, haystack.length) - needle.length;
  for (let i = Math.max(0, start); i <= limit; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

function mapMp4AudioFourCC(fcc: string): { codec: string; defaultBits?: string } | null {
  switch (fcc) {
    case 'mp4a':
      return { codec: 'AAC' };
    case 'alac':
      return { codec: 'ALAC', defaultBits: '24' };
    case 'fLaC':
      return { codec: 'FLAC', defaultBits: '24' };
    case 'Opus':
      return { codec: 'Opus', defaultBits: '24' };
    case 'ac-3':
      return { codec: 'Dolby AC-3' };
    case 'ec-3':
      return { codec: 'Dolby E-AC-3' };
    case 'mlpa':
      return { codec: 'Dolby TrueHD', defaultBits: '24' };
    case 'dtsc':
      return { codec: 'DTS', defaultBits: '24' };
    case 'dtsh':
    case 'dtsl':
      return { codec: 'DTS-HD MA', defaultBits: '24' };
    case 'dtse':
      return { codec: 'DTS Express' };
    case 'twos':
    case 'sowt':
    case 'lpcm':
    case 'raw ':
      return { codec: 'PCM' };
    case 'in24':
      return { codec: 'PCM 24-Bit', defaultBits: '24' };
    case 'in32':
      return { codec: 'PCM 32-Bit', defaultBits: '32' };
    case 'fl32':
      return { codec: 'PCM 32-Bit Float', defaultBits: '32' };
    case 'fl64':
      return { codec: 'PCM 64-Bit Float', defaultBits: '32' };
    case '.mp3':
      return { codec: 'MP3' };
    default:
      return null;
  }
}

export function parseMp4AudioFromBuffer(buf: Uint8Array): DetectedVideoAudioInfo | null {
  const sounPattern = [0x73, 0x6f, 0x75, 0x6e]; // 'soun'
  const stsdPattern = [0x73, 0x74, 0x73, 0x64]; // 'stsd'
  let searchPos = 0;

  while (searchPos < buf.length - 64) {
    const sounIdx = findBytes(buf, sounPattern, searchPos);
    if (sounIdx < 0) break;

    const stsdIdx = findBytes(buf, stsdPattern, sounIdx, Math.min(buf.length, sounIdx + 4096));
    if (stsdIdx >= 4 && stsdIdx + 48 < buf.length) {
      // stsd box: [size(4)] 'stsd'(4) version+flags(4) entryCount(4) entrySize(4) formatFourCC(4) ...
      const entryStart = stsdIdx + 12;
      if (entryStart + 36 <= buf.length) {
        const fcc = asciiStr(buf, entryStart + 4, 4);
        const mapped = mapMp4AudioFourCC(fcc);
        if (mapped) {
          // AudioSampleEntry layout from entryStart:
          // +0: size(4), +4: type(4), +8: reserved(6), +14: dataRefIdx(2)
          // +16: version(2), +18: revision(2), +20: vendor(4)
          // +24: channelCount(2), +26: sampleSize(2), +28: compressionId(2), +30: packetSize(2)
          // +32: sampleRate 16.16 fixed point (4)
          const channels = readU16BE(buf, entryStart + 24);
          const sampleSize = readU16BE(buf, entryStart + 26);
          const srFixed = readU32BE(buf, entryStart + 32);
          const sampleRate = (srFixed >>> 16) || 48000;

          let codec = mapped.codec;
          let bitDepth = mapped.defaultBits || (sampleSize >= 32 ? '32' : sampleSize >= 24 ? '24' : '16');
          let bitrateKbps: number | undefined;

          // Check btrt sub-box nearby for exact avgBitrate
          const btrtIdx = findBytes(buf, [0x62, 0x74, 0x72, 0x74], entryStart, Math.min(buf.length, entryStart + 512));
          if (btrtIdx >= 4 && btrtIdx + 16 <= buf.length) {
            const avgBitrate = readU32BE(buf, btrtIdx + 12);
            if (avgBitrate > 8000 && avgBitrate < 100_000_000) {
              bitrateKbps = Math.round(avgBitrate / 1000);
            }
          }

          // Check ALAC magic cookie for exact bit depth
          if (fcc === 'alac') {
            const alacCookie = findBytes(buf, [0x61, 0x6c, 0x61, 0x63], entryStart + 36, Math.min(buf.length, entryStart + 120));
            if (alacCookie >= 0 && alacCookie + 17 < buf.length) {
              const bd = buf[alacCookie + 13];
              if (bd === 16 || bd === 24 || bd === 32) {
                bitDepth = String(bd);
              }
            }
          }

          // FLAC StreamInfo inside dfLa sub-box (bytes: sampleRate(20b), channels-1(3b), bps-1(5b))
          if (fcc === 'fLaC') {
            codec = 'FLAC';
            const dfla = findBytes(buf, [0x64, 0x66, 0x4c, 0x61], entryStart + 36, Math.min(buf.length, entryStart + 180));
            if (dfla >= 0 && dfla + 26 < buf.length) {
              // dfLa header (8 bytes) + metadata block header (4 bytes) + StreamInfo starts at dfla+12
              const si = dfla + 12;
              const byte12 = buf[si + 12];
              const bpsMinus1 = ((byte12 & 0x01) << 4) | ((buf[si + 13] & 0xf0) >> 4);
              const bps = bpsMinus1 + 1;
              if (bps >= 16 && bps <= 32) bitDepth = bps >= 32 ? '32' : bps >= 24 ? '24' : '16';
            }
          }

          return {
            audioCodec: codec,
            audioSampleRate: sampleRate >= 8000 && sampleRate <= 768000 ? sampleRate : 48000,
            audioBitDepth: bitDepth,
            audioChannels: channels >= 1 && channels <= 16 ? channels : 2,
            audioBitrateKbps: bitrateKbps,
          };
        }
      }
    }
    searchPos = sounIdx + 4;
  }

  return null;
}

function readEbmlVint(buf: Uint8Array, pos: number, isId = false): { value: number; len: number } | null {
  if (pos >= buf.length) return null;
  const first = buf[pos];
  if (first === 0) return null;
  let mask = 0x80;
  let len = 1;
  while (len <= 8 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  if (len > 8 || pos + len > buf.length) return null;
  let value = isId ? first : first & ~mask;
  for (let i = 1; i < len; i++) {
    value = value * 256 + buf[pos + i];
  }
  return { value, len };
}

function readEbmlUint(buf: Uint8Array, pos: number, size: number): number {
  let v = 0;
  for (let i = 0; i < size && pos + i < buf.length; i++) {
    v = v * 256 + buf[pos + i];
  }
  return v;
}

function readEbmlFloat(buf: Uint8Array, pos: number, size: number): number {
  const view = new DataView(buf.buffer, buf.byteOffset + pos, size);
  if (size === 4) return view.getFloat32(0, false);
  if (size === 8) return view.getFloat64(0, false);
  return 0;
}

function mapMkvCodecId(codecId: string): { codec: string; defaultBits?: string } {
  const id = codecId.toUpperCase();
  if (id.startsWith('A_FLAC')) return { codec: 'FLAC', defaultBits: '24' };
  if (id.startsWith('A_OPUS')) return { codec: 'Opus', defaultBits: '24' };
  if (id.startsWith('A_VORBIS')) return { codec: 'Vorbis' };
  if (id.startsWith('A_AAC')) return { codec: 'AAC' };
  if (id.startsWith('A_ALAC')) return { codec: 'ALAC', defaultBits: '24' };
  if (id.startsWith('A_EAC3')) return { codec: 'Dolby E-AC-3' };
  if (id.startsWith('A_AC3')) return { codec: 'Dolby AC-3' };
  if (id.startsWith('A_TRUEHD')) return { codec: 'Dolby TrueHD', defaultBits: '24' };
  if (id.startsWith('A_DTS/LOSSLESS') || id.includes('DTSHD')) return { codec: 'DTS-HD MA', defaultBits: '24' };
  if (id.startsWith('A_DTS')) return { codec: 'DTS', defaultBits: '24' };
  if (id.startsWith('A_PCM/FLOAT')) return { codec: 'PCM Float', defaultBits: '32' };
  if (id.startsWith('A_PCM')) return { codec: 'PCM' };
  if (id.startsWith('A_MPEG/L3')) return { codec: 'MP3' };
  return { codec: codecId.replace(/^A_/, '') || 'Audio' };
}

export function parseMkvAudioFromBuffer(buf: Uint8Array): DetectedVideoAudioInfo | null {
  // Find Matroska Tracks element ID: 0x16 0x54 0xAE 0x6B
  const tracksIdx = findBytes(buf, [0x16, 0x54, 0xae, 0x6b]);
  if (tracksIdx < 0) return null;

  const sizeInfo = readEbmlVint(buf, tracksIdx + 4, false);
  if (!sizeInfo) return null;
  const tracksEnd = Math.min(buf.length, tracksIdx + 4 + sizeInfo.len + sizeInfo.value);

  let pos = tracksIdx + 4 + sizeInfo.len;
  while (pos < tracksEnd - 3) {
    const idInfo = readEbmlVint(buf, pos, true);
    if (!idInfo) break;
    const lenInfo = readEbmlVint(buf, pos + idInfo.len, false);
    if (!lenInfo) break;
    const bodyStart = pos + idInfo.len + lenInfo.len;
    const bodyEnd = Math.min(tracksEnd, bodyStart + lenInfo.value);

    // TrackEntry = 0xAE
    if (idInfo.value === 0xae) {
      let trackType = 0;
      let codecId = '';
      let sampleRate = 0;
      let channels = 0;
      let bitDepth = 0;

      let p = bodyStart;
      while (p < bodyEnd - 2) {
        const subId = readEbmlVint(buf, p, true);
        if (!subId) break;
        const subLen = readEbmlVint(buf, p + subId.len, false);
        if (!subLen) break;
        const sbStart = p + subId.len + subLen.len;
        const sbEnd = Math.min(bodyEnd, sbStart + subLen.value);

        if (subId.value === 0x83) {
          // TrackType: 1=video, 2=audio
          trackType = readEbmlUint(buf, sbStart, subLen.value);
        } else if (subId.value === 0x86) {
          // CodecID ASCII
          codecId = asciiStr(buf, sbStart, subLen.value).replace(/\0+$/, '');
        } else if (subId.value === 0xe1) {
          // Audio sub-elements
          let ap = sbStart;
          while (ap < sbEnd - 2) {
            const aId = readEbmlVint(buf, ap, true);
            if (!aId) break;
            const aLen = readEbmlVint(buf, ap + aId.len, false);
            if (!aLen) break;
            const abStart = ap + aId.len + aLen.len;
            const abEnd = Math.min(sbEnd, abStart + aLen.value);
            if (aId.value === 0xb5 && (aLen.value === 4 || aLen.value === 8)) {
              sampleRate = Math.round(readEbmlFloat(buf, abStart, aLen.value));
            } else if (aId.value === 0x9f) {
              channels = readEbmlUint(buf, abStart, aLen.value);
            } else if (aId.value === 0x6264) {
              bitDepth = readEbmlUint(buf, abStart, aLen.value);
            }
            ap = abEnd;
          }
        }
        p = sbEnd;
      }

      if (trackType === 2 && codecId) {
        const mapped = mapMkvCodecId(codecId);
        const bitsStr =
          bitDepth >= 32
            ? '32'
            : bitDepth >= 24
            ? '24'
            : bitDepth >= 16
            ? '16'
            : mapped.defaultBits || '16';
        return {
          audioCodec: mapped.codec,
          audioSampleRate: sampleRate >= 8000 ? sampleRate : 48000,
          audioBitDepth: bitsStr,
          audioChannels: channels >= 1 ? channels : 2,
        };
      }
    }
    pos = bodyEnd;
  }
  return null;
}

export function parseAviAudioFromBuffer(buf: Uint8Array): DetectedVideoAudioInfo | null {
  if (buf.length < 64 || asciiStr(buf, 0, 4) !== 'RIFF' || asciiStr(buf, 8, 4) !== 'AVI ') {
    return null;
  }
  const audsPattern = [0x61, 0x75, 0x64, 0x73]; // 'auds'
  const strfPattern = [0x73, 0x74, 0x72, 0x66]; // 'strf'
  const audsIdx = findBytes(buf, audsPattern, 12, Math.min(buf.length, 32768));
  if (audsIdx < 0) return null;

  const strfIdx = findBytes(buf, strfPattern, audsIdx, Math.min(buf.length, audsIdx + 512));
  if (strfIdx < 0 || strfIdx + 24 > buf.length) return null;

  const fmtStart = strfIdx + 8;
  const wFormatTag = readU16LE(buf, fmtStart);
  const nChannels = readU16LE(buf, fmtStart + 2);
  const nSamplesPerSec = readU32LE(buf, fmtStart + 4);
  const nAvgBytesPerSec = readU32LE(buf, fmtStart + 8);
  const wBitsPerSample = readU16LE(buf, fmtStart + 14);

  let codec = 'Audio';
  if (wFormatTag === 0x0001) codec = 'PCM';
  else if (wFormatTag === 0x0003) codec = 'PCM Float';
  else if (wFormatTag === 0x0055) codec = 'MP3';
  else if (wFormatTag === 0x00ff) codec = 'AAC';
  else if (wFormatTag === 0x2000) codec = 'Dolby AC-3';
  else if (wFormatTag === 0x2001) codec = 'DTS';

  const bitDepth =
    wFormatTag === 0x0003 || wBitsPerSample >= 32
      ? '32'
      : wBitsPerSample >= 24
      ? '24'
      : '16';

  return {
    audioCodec: codec,
    audioSampleRate: nSamplesPerSec >= 8000 ? nSamplesPerSec : 48000,
    audioBitDepth: bitDepth,
    audioChannels: nChannels >= 1 ? nChannels : 2,
    audioBitrateKbps: nAvgBytesPerSec > 0 ? Math.round((nAvgBytesPerSec * 8) / 1000) : undefined,
  };
}

export async function inspectVideoAudioFromFile(file: File): Promise<DetectedVideoAudioInfo> {
  try {
    const headLen = Math.min(file.size, 1024 * 1024);
    const headBuf = new Uint8Array(await file.slice(0, headLen).arrayBuffer());
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.mkv') || lower.endsWith('.webm') || (headBuf[0] === 0x1a && headBuf[1] === 0x45)) {
      const mkv = parseMkvAudioFromBuffer(headBuf);
      if (mkv) return mkv;
    }

    if (lower.endsWith('.avi') || asciiStr(headBuf, 0, 4) === 'RIFF') {
      const avi = parseAviAudioFromBuffer(headBuf);
      if (avi) return avi;
    }

    const mp4Head = parseMp4AudioFromBuffer(headBuf);
    if (mp4Head) return mp4Head;

    // Many 4K/8K MP4/MOV files put 'moov' atom at the end of the file
    if (file.size > headLen) {
      const tailStart = Math.max(0, file.size - 1024 * 1024);
      const tailBuf = new Uint8Array(await file.slice(tailStart, file.size).arrayBuffer());
      const mp4Tail = parseMp4AudioFromBuffer(tailBuf);
      if (mp4Tail) return mp4Tail;
    }
  } catch {}

  return {};
}
