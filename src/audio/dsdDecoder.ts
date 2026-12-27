import type { AudioTrack, DsdPlaybackMode } from '../types/audio';

export interface DsdStreamInfo {
  container: 'DSF' | 'DFF';
  dsdSampleRateHz: number;
  dsdMultiplierLabel: string; // DSD64, DSD128, DSD256, DSD512
  channels: number;
  lsbFirst: boolean;
  blockSizePerChannel: number;
  dataOffset: number;
  dataByteLength: number;
  sampleCountPerChannel: number;
  durationSec: number;
}

const GAIN_PLUS_6DB = Math.pow(10, 6 / 20); // ~1.9952623149688795

// Precomputed 256-entry lookup table for sum of 8 DSD bits (+1 for 1-bit, -1 for 0-bit)
const BIT_SUM_LUT = new Int8Array(256);
for (let i = 0; i < 256; i++) {
  let ones = 0;
  for (let b = 0; b < 8; b++) {
    if ((i & (1 << b)) !== 0) ones++;
  }
  BIT_SUM_LUT[i] = ones * 2 - 8; // Range: -8 .. +8
}

// Precomputed bit-reversal table for converting LSB-first DSF bytes to MSB-first DoP bytes
const BIT_REV_LUT = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  let r = 0;
  for (let b = 0; b < 8; b++) {
    if ((i & (1 << b)) !== 0) r |= 1 << (7 - b);
  }
  BIT_REV_LUT[i] = r;
}

function readFourCC(bytes: Uint8Array, offset: number): string {
  if (offset + 4 > bytes.length) return '';
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3]
  );
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readUint64LE(bytes: Uint8Array, offset: number): number {
  const low = readUint32LE(bytes, offset);
  const high = readUint32LE(bytes, offset + 4);
  return high * 4294967296 + low;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readUint64BE(bytes: Uint8Array, offset: number): number {
  const high = readUint32BE(bytes, offset);
  const low = readUint32BE(bytes, offset + 4);
  return high * 4294967296 + low;
}

export function formatDsdMultiplierLabel(dsdSampleRateHz: number): string {
  if (dsdSampleRateHz >= 22000000) return 'DSD512 (22.6 MHz)';
  if (dsdSampleRateHz >= 11000000) return 'DSD256 (11.3 MHz)';
  if (dsdSampleRateHz >= 5500000) return 'DSD128 (5.6 MHz)';
  return 'DSD64 (2.8 MHz)';
}

export function isDsdTrack(track?: Partial<AudioTrack> | null): boolean {
  if (!track) return false;
  if (track.format === 'DSF' || track.format === 'DFF') return true;
  const candidate = `${track.nativePath || ''} ${track.contentUri || ''} ${track.file?.name || ''} ${track.title || ''}`.toLowerCase();
  return /\.(dsf|dff)(\b|$|\?)/i.test(candidate);
}

export function resolveEffectiveDsdMode(
  mode: DsdPlaybackMode | undefined,
  usbDacOrBypassActive: boolean
): 'dop' | 'dsd_to_pcm' {
  if (mode === 'dop') return 'dop';
  if (mode === 'dsd_to_pcm') return 'dsd_to_pcm';
  return usbDacOrBypassActive ? 'dop' : 'dsd_to_pcm';
}

export function parseDsdHeader(bytes: Uint8Array): DsdStreamInfo | null {
  if (!bytes || bytes.length < 64) return null;

  const magic = readFourCC(bytes, 0);

  // 1. Sony DSF format
  if (magic === 'DSD ') {
    const dsdChunkSize = readUint64LE(bytes, 4);
    const fmtOffset = dsdChunkSize >= 28 && dsdChunkSize < 1024 ? dsdChunkSize : 28;
    if (fmtOffset + 52 > bytes.length || readFourCC(bytes, fmtOffset) !== 'fmt ') {
      return null;
    }

    const fmtSize = readUint64LE(bytes, fmtOffset + 4);
    const channels = Math.max(1, Math.min(2, readUint32LE(bytes, fmtOffset + 24) || 2));
    const dsdSampleRateHz = readUint32LE(bytes, fmtOffset + 28) || 2822400;
    const bitsPerSample = readUint32LE(bytes, fmtOffset + 32) || 1;
    const sampleCountPerChannel = readUint64LE(bytes, fmtOffset + 36);
    const blockSizePerChannel = readUint32LE(bytes, fmtOffset + 44) || 4096;

    const dataHeaderOffset = fmtOffset + (fmtSize >= 52 && fmtSize < 4096 ? fmtSize : 52);
    if (
      dataHeaderOffset + 12 > bytes.length ||
      readFourCC(bytes, dataHeaderOffset) !== 'data'
    ) {
      return null;
    }
    const dataChunkSize = readUint64LE(bytes, dataHeaderOffset + 4);
    const dataOffset = dataHeaderOffset + 12;
    const availBytes = Math.max(0, bytes.length - dataOffset);
    const dataByteLength =
      dataChunkSize > 12 ? Math.min(availBytes, dataChunkSize - 12) : availBytes;

    const effectiveSamples =
      sampleCountPerChannel > 0
        ? sampleCountPerChannel
        : Math.floor((dataByteLength / Math.max(1, channels)) * 8);

    return {
      container: 'DSF',
      dsdSampleRateHz,
      dsdMultiplierLabel: formatDsdMultiplierLabel(dsdSampleRateHz),
      channels,
      lsbFirst: bitsPerSample === 1,
      blockSizePerChannel,
      dataOffset,
      dataByteLength,
      sampleCountPerChannel: effectiveSamples,
      durationSec: dsdSampleRateHz > 0 ? effectiveSamples / dsdSampleRateHz : 0,
    };
  }

  // 2. Philips/Sony DSDIFF (.dff) format
  if (magic === 'FRM8' && readFourCC(bytes, 12) === 'DSD ') {
    let cursor = 16;
    let dsdSampleRateHz = 2822400;
    let channels = 2;
    let dataOffset = 0;
    let dataByteLength = 0;

    while (cursor + 12 <= bytes.length) {
      const id = readFourCC(bytes, cursor);
      const size = readUint64BE(bytes, cursor + 4);
      const payloadStart = cursor + 12;
      const payloadEnd = Math.min(bytes.length, payloadStart + size);

      if (id === 'PROP' && readFourCC(bytes, payloadStart) === 'SND ') {
        let pCursor = payloadStart + 4;
        while (pCursor + 12 <= payloadEnd) {
          const pId = readFourCC(bytes, pCursor);
          const pSize = readUint64BE(bytes, pCursor + 4);
          const pStart = pCursor + 12;
          if (pId === 'FS  ' && pStart + 4 <= payloadEnd) {
            dsdSampleRateHz = readUint32BE(bytes, pStart) || 2822400;
          } else if (pId === 'CHNL' && pStart + 2 <= payloadEnd) {
            const chCount = (bytes[pStart] << 8) | bytes[pStart + 1];
            if (chCount >= 1 && chCount <= 8) {
              channels = Math.min(2, chCount);
            }
          }
          pCursor = pStart + pSize + (pSize % 2);
        }
      } else if (id === 'DSD ') {
        dataOffset = payloadStart;
        dataByteLength = Math.max(0, payloadEnd - payloadStart);
        break;
      }

      if (size <= 0) break;
      cursor = payloadStart + size + (size % 2);
    }

    if (dataOffset > 0 && dataByteLength > 0) {
      const sampleCountPerChannel = Math.floor((dataByteLength / Math.max(1, channels)) * 8);
      return {
        container: 'DFF',
        dsdSampleRateHz,
        dsdMultiplierLabel: formatDsdMultiplierLabel(dsdSampleRateHz),
        channels,
        lsbFirst: false,
        blockSizePerChannel: 1,
        dataOffset,
        dataByteLength,
        sampleCountPerChannel,
        durationSec: dsdSampleRateHz > 0 ? sampleCountPerChannel / dsdSampleRateHz : 0,
      };
    }
  }

  return null;
}

/**
 * Decodes 1-bit DSD (.dsf / .dff) audio into stereo PCM using 64-bit IEEE 754 floating-point
 * intermediate filtering + official SACD +6 dB DSD-to-PCM gain compensation.
 */
export function decodeDsdBufferToPcm64(
  bytes: Uint8Array,
  targetSampleRate = 176400
): {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  info: DsdStreamInfo;
} | null {
  const info = parseDsdHeader(bytes);
  if (!info) return null;

  const outRate = Math.max(44100, Math.min(192000, Math.round(targetSampleRate || 176400)));
  const totalBytesPerCh = Math.floor(info.dataByteLength / Math.max(1, info.channels));
  const totalSamples = Math.max(1, Math.min(info.sampleCountPerChannel, totalBytesPerCh * 8));
  const dsdBytesPerPcmSample = Math.max(1, info.dsdSampleRateHz / (outRate * 8));
  const outFrameCount = Math.max(1, Math.floor(totalSamples / (outRate > 0 ? info.dsdSampleRateHz / outRate : 16)));

  const left64 = new Float64Array(outFrameCount);
  const right64 = new Float64Array(outFrameCount);

  // 2-pole Butterworth-style 64-bit IEEE 754 smoothing IIR coefficients (~30 kHz LPF at outRate)
  const lpCutoff = Math.min(outRate * 0.42, 32000);
  const alpha = 1 - Math.exp((-2 * Math.PI * lpCutoff) / outRate);
  let lpL1 = 0.0;
  let lpL2 = 0.0;
  let lpR1 = 0.0;
  let lpR2 = 0.0;

  if (info.container === 'DSF') {
    const blk = Math.max(1, info.blockSizePerChannel);
    const chStride = blk * info.channels;

    const readDsfByte = (chIdx: number, logicalByteIdx: number): number => {
      const blockIdx = Math.floor(logicalByteIdx / blk);
      const inBlock = logicalByteIdx - blockIdx * blk;
      const absIdx = info.dataOffset + blockIdx * chStride + chIdx * blk + inBlock;
      return absIdx < bytes.length ? bytes[absIdx] : 0x69; // 0x69 = DSD silence byte
    };

    let dsdCursor = 0.0;
    for (let f = 0; f < outFrameCount; f++) {
      const startByte = Math.floor(dsdCursor);
      const nextCursor = dsdCursor + dsdBytesPerPcmSample;
      const endByte = Math.max(startByte + 1, Math.floor(nextCursor));
      let accL = 0.0;
      let accR = 0.0;
      let count = 0;

      for (let bIdx = startByte; bIdx < endByte && bIdx < totalBytesPerCh; bIdx++) {
        const b0 = BIT_SUM_LUT[readDsfByte(0, bIdx)];
        accL += b0;
        accR += info.channels > 1 ? BIT_SUM_LUT[readDsfByte(1, bIdx)] : b0;
        count += 8;
      }

      const rawL = count > 0 ? (accL / count) * GAIN_PLUS_6DB : 0.0;
      const rawR = count > 0 ? (accR / count) * GAIN_PLUS_6DB : 0.0;

      lpL1 += alpha * (rawL - lpL1);
      lpL2 += alpha * (lpL1 - lpL2);
      lpR1 += alpha * (rawR - lpR1);
      lpR2 += alpha * (lpR1 - lpR2);

      left64[f] = Math.max(-0.999, Math.min(0.999, lpL2));
      right64[f] = Math.max(-0.999, Math.min(0.999, lpR2));
      dsdCursor = nextCursor;
    }
  } else {
    // DFF: byte-interleaved L, R, L, R...
    const ch = info.channels;
    let dsdCursor = 0.0;
    for (let f = 0; f < outFrameCount; f++) {
      const startByte = Math.floor(dsdCursor);
      const nextCursor = dsdCursor + dsdBytesPerPcmSample;
      const endByte = Math.max(startByte + 1, Math.floor(nextCursor));
      let accL = 0.0;
      let accR = 0.0;
      let count = 0;

      for (let bIdx = startByte; bIdx < endByte && bIdx < totalBytesPerCh; bIdx++) {
        const off = info.dataOffset + bIdx * ch;
        if (off >= bytes.length) break;
        const bL = bytes[off];
        const bR = ch > 1 && off + 1 < bytes.length ? bytes[off + 1] : bL;
        accL += BIT_SUM_LUT[bL];
        accR += BIT_SUM_LUT[bR];
        count += 8;
      }

      const rawL = count > 0 ? (accL / count) * GAIN_PLUS_6DB : 0.0;
      const rawR = count > 0 ? (accR / count) * GAIN_PLUS_6DB : 0.0;

      lpL1 += alpha * (rawL - lpL1);
      lpL2 += alpha * (lpL1 - lpL2);
      lpR1 += alpha * (rawR - lpR1);
      lpR2 += alpha * (lpR1 - lpR2);

      left64[f] = Math.max(-0.999, Math.min(0.999, lpL2));
      right64[f] = Math.max(-0.999, Math.min(0.999, lpR2));
      dsdCursor = nextCursor;
    }
  }

  const left = new Float32Array(outFrameCount);
  const right = new Float32Array(outFrameCount);
  for (let i = 0; i < outFrameCount; i++) {
    left[i] = left64[i];
    right[i] = right64[i];
  }

  return {
    left,
    right,
    sampleRate: outRate,
    info,
  };
}

/**
 * Packs 1-bit DSD stream into DoP v1.1 (DSD over PCM) 24-bit little-endian frames
 * using alternating 0x05 / 0xFA marker bytes in the most significant 8 bits
 * (designed for 176.4 kHz / 24-bit AudioTrack bit-perfect transport on DSD64).
 */
export function packDsdStreamToDoP24(
  bytes: Uint8Array,
  info: DsdStreamInfo,
  maxFrames = 176400
): Uint8Array {
  const bytesPerChannel = Math.floor(info.dataByteLength / Math.max(1, info.channels));
  const totalDopFrames = Math.min(maxFrames, Math.floor(bytesPerChannel / 2));
  const out = new Uint8Array(totalDopFrames * 2 * 3); // stereo * 24-bit (3 bytes/sample)

  const blk = Math.max(1, info.blockSizePerChannel);
  const chStride = blk * info.channels;

  const readByte = (chIdx: number, logicalIdx: number): number => {
    let raw = 0x69;
    if (info.container === 'DSF') {
      const blockIdx = Math.floor(logicalIdx / blk);
      const inBlock = logicalIdx - blockIdx * blk;
      const absIdx = info.dataOffset + blockIdx * chStride + chIdx * blk + inBlock;
      if (absIdx < bytes.length) raw = bytes[absIdx];
    } else {
      const absIdx = info.dataOffset + logicalIdx * info.channels + chIdx;
      if (absIdx < bytes.length) raw = bytes[absIdx];
    }
    return info.lsbFirst ? BIT_REV_LUT[raw] : raw;
  };

  for (let f = 0; f < totalDopFrames; f++) {
    const marker = (f & 1) === 0 ? 0x05 : 0xfa;
    const b0Idx = f * 2;
    const b1Idx = f * 2 + 1;

    const lMsb = readByte(0, b0Idx);
    const lLsb = readByte(0, b1Idx);
    const rMsb = info.channels > 1 ? readByte(1, b0Idx) : lMsb;
    const rLsb = info.channels > 1 ? readByte(1, b1Idx) : lLsb;

    const off = f * 6;
    // Little-endian 24-bit word: [LSB_DSD, MSB_DSD, DoP_Marker (0x05/0xFA)]
    out[off] = lLsb;
    out[off + 1] = lMsb;
    out[off + 2] = marker;

    out[off + 3] = rLsb;
    out[off + 4] = rMsb;
    out[off + 5] = marker;
  }

  return out;
}
