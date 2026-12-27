import { AudioTrack, DjCrossfadeBars } from '../types/audio';

const BPM_CACHE_KEY = 'aurasub_bpm_cache_v1';
const memoryBpmCache = new Map<string, number>();

function loadPersistedBpmCache(): Record<string, number> {
  try {
    const raw = localStorage.getItem(BPM_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getCachedTrackBpm(trackId?: string | null): number | null {
  if (!trackId) return null;
  if (memoryBpmCache.has(trackId)) {
    return memoryBpmCache.get(trackId) ?? null;
  }
  const stored = loadPersistedBpmCache();
  const val = stored[trackId];
  if (typeof val === 'number' && Number.isFinite(val) && val >= 40 && val <= 240) {
    memoryBpmCache.set(trackId, val);
    return val;
  }
  return null;
}

export function cacheTrackBpm(trackId: string, bpm: number): void {
  if (!trackId || !Number.isFinite(bpm) || bpm < 40 || bpm > 240) return;
  const rounded = Math.round(bpm);
  memoryBpmCache.set(trackId, rounded);
  try {
    const stored = loadPersistedBpmCache();
    stored[trackId] = rounded;
    // Keep cache bounded to 400 recent tracks
    const keys = Object.keys(stored);
    if (keys.length > 400) {
      for (let i = 0; i < keys.length - 400; i++) {
        delete stored[keys[i]];
      }
    }
    localStorage.setItem(BPM_CACHE_KEY, JSON.stringify(stored));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Isolates low-frequency bass transients (20–150 Hz) from an AudioBuffer
 * via OfflineAudioContext BiquadFilterNode('lowpass') and detects tempo (BPM)
 * using onset peak intervals + autocorrelation comb scoring.
 */
export async function analyzeBpmFromAudioBuffer(buffer: AudioBuffer): Promise<number | null> {
  if (!buffer || buffer.length < 4096 || buffer.sampleRate <= 0) return null;

  const sampleRate = buffer.sampleRate;
  // Analyze an energetic middle window (up to 36s, skipping quiet intros if long enough)
  const totalSec = buffer.duration;
  const windowSec = Math.min(36, totalSec);
  const startSec = totalSec > 48 ? totalSec * 0.22 : totalSec > 16 ? totalSec * 0.1 : 0;
  const startSample = Math.max(0, Math.floor(startSec * sampleRate));
  const frameCount = Math.min(buffer.length - startSample, Math.floor(windowSec * sampleRate));

  if (frameCount < sampleRate * 2) return null;

  // Build mono mix slice
  const monoSlice = new Float32Array(frameCount);
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  for (let i = 0; i < frameCount; i++) {
    const idx = startSample + i;
    monoSlice[i] = ch1 ? 0.5 * (ch0[idx] + ch1[idx]) : ch0[idx];
  }

  // Filter bass (lowpass @ 145 Hz) using Web Audio OfflineAudioContext when supported
  let bassSamples: Float32Array;
  const targetSampleRate = Math.min(sampleRate, 22050);

  if (typeof OfflineAudioContext !== 'undefined') {
    try {
      const renderedLen = Math.max(2048, Math.floor((frameCount / sampleRate) * targetSampleRate));
      const offlineCtx = new OfflineAudioContext(1, renderedLen, targetSampleRate);
      const srcBuf = offlineCtx.createBuffer(1, frameCount, sampleRate);
      srcBuf.getChannelData(0).set(monoSlice);

      const source = offlineCtx.createBufferSource();
      source.buffer = srcBuf;

      const lowpass = offlineCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 145;
      lowpass.Q.value = 0.9;

      source.connect(lowpass);
      lowpass.connect(offlineCtx.destination);
      source.start(0);

      const filtered = await offlineCtx.startRendering();
      bassSamples = filtered.getChannelData(0);
    } catch {
      bassSamples = runSimpleBassLowpass(monoSlice, sampleRate);
    }
  } else {
    bassSamples = runSimpleBassLowpass(monoSlice, sampleRate);
  }

  const effectiveRate =
    bassSamples.length === frameCount ? sampleRate : targetSampleRate;

  return estimateBpmFromBassSignal(bassSamples, effectiveRate);
}

function runSimpleBassLowpass(samples: Float32Array, sampleRate: number): Float32Array {
  const out = new Float32Array(samples.length);
  const dt = 1 / sampleRate;
  const rc = 1 / (2 * Math.PI * 145);
  const alpha = dt / (rc + dt);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    prev = prev + alpha * (samples[i] - prev);
    out[i] = prev;
  }
  return out;
}

function estimateBpmFromBassSignal(bass: Float32Array, sampleRate: number): number | null {
  // Compute short-window RMS energy envelope at ~200 Hz frame rate
  const hop = Math.max(32, Math.floor(sampleRate / 200));
  const envRate = sampleRate / hop;
  const numFrames = Math.floor(bass.length / hop);
  if (numFrames < 80) return null;

  const env = new Float32Array(numFrames);
  let globalMean = 0;
  for (let f = 0; f < numFrames; f++) {
    let sumSq = 0;
    const base = f * hop;
    for (let k = 0; k < hop; k++) {
      const s = bass[base + k];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / hop);
    env[f] = rms;
    globalMean += rms;
  }
  globalMean /= numFrames;
  if (globalMean < 1e-5) return null;

  // Half-wave rectified onset flux (captures kick attack transients)
  const flux = new Float32Array(numFrames);
  for (let f = 1; f < numFrames; f++) {
    const diff = env[f] - env[f - 1];
    flux[f] = diff > 0 ? diff : 0;
  }

  // Subtract local moving average (adaptive threshold)
  const winHalf = Math.max(4, Math.floor(envRate * 0.25));
  const onset = new Float32Array(numFrames);
  let onsetEnergy = 0;
  for (let f = 0; f < numFrames; f++) {
    const lo = Math.max(0, f - winHalf);
    const hi = Math.min(numFrames - 1, f + winHalf);
    let localSum = 0;
    for (let j = lo; j <= hi; j++) localSum += flux[j];
    const localAvg = localSum / (hi - lo + 1);
    const val = Math.max(0, flux[f] - localAvg * 1.15);
    onset[f] = val;
    onsetEnergy += val;
  }
  if (onsetEnergy <= 1e-6) return null;

  // Evaluate candidate BPMs from 68 to 176 BPM (0.5 BPM resolution) via comb autocorrelation
  let bestBpm = 120;
  let bestScore = -1;
  const scores: Array<{ bpm: number; score: number }> = [];

  for (let bpm = 68; bpm <= 176; bpm += 0.5) {
    const periodFrames = (60 / bpm) * envRate;
    let ac = 0;
    let count = 0;

    // Correlate at 1x, 2x, 3x, 4x beat lags for rhythmic stability
    for (let mult = 1; mult <= 4; mult++) {
      const lag = Math.round(periodFrames * mult);
      if (lag >= numFrames - 4) break;
      let corr = 0;
      const weight = 1 / mult;
      for (let i = 0; i < numFrames - lag; i++) {
        corr += onset[i] * onset[i + lag];
      }
      ac += (corr / (numFrames - lag)) * weight;
      count += weight;
    }

    // Gentle perceptual tempo prior around ~118 BPM to prevent octave confusion
    const prior = Math.exp(-Math.pow((bpm - 118) / 58, 2));
    const score = count > 0 ? (ac / count) * (0.88 + 0.12 * prior) : 0;
    scores.push({ bpm, score });
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  // Octave fold check: prefer 82–158 BPM range if double/half candidate has nearly equal strength
  if (bestBpm < 80) {
    const doubleCand = scores.find((s) => Math.abs(s.bpm - bestBpm * 2) <= 1.0);
    if (doubleCand && doubleCand.score >= bestScore * 0.78) {
      bestBpm = doubleCand.bpm;
    }
  } else if (bestBpm > 160) {
    const halfCand = scores.find((s) => Math.abs(s.bpm - bestBpm / 2) <= 1.0);
    if (halfCand && halfCand.score >= bestScore * 0.82) {
      bestBpm = halfCand.bpm;
    }
  }

  const rounded = Math.round(bestBpm);
  return Math.max(60, Math.min(185, rounded));
}

/**
 * Decodes an AudioTrack into an AudioBuffer (or reuses an existing AudioBuffer)
 * and computes its BPM via low-frequency bass beat analysis.
 */
export async function detectTrackBpm(
  track: AudioTrack,
  audioContext: AudioContext | null,
  existingBuffer?: AudioBuffer | null
): Promise<number | null> {
  if (!track) return null;

  if (typeof track.bpm === 'number' && Number.isFinite(track.bpm) && track.bpm >= 40) {
    cacheTrackBpm(track.id, track.bpm);
    return Math.round(track.bpm);
  }

  const cached = getCachedTrackBpm(track.id);
  if (cached !== null) {
    return cached;
  }

  const directBuffer = existingBuffer || track.buffer;
  if (directBuffer) {
    const bpm = await analyzeBpmFromAudioBuffer(directBuffer);
    if (bpm !== null) cacheTrackBpm(track.id, bpm);
    return bpm;
  }

  // Decode file / blob URL bytes cleanly using Web Audio API
  try {
    let arrayBuf: ArrayBuffer | null = null;
    const MAX_ANALYZE_BYTES = 24 * 1024 * 1024;

    if (track.file) {
      const slice =
        track.file.size > MAX_ANALYZE_BYTES
          ? track.file.slice(0, MAX_ANALYZE_BYTES)
          : track.file;
      arrayBuf = await slice.arrayBuffer();
    } else if (
      track.objectUrl &&
      !track.objectUrl.startsWith('content://') &&
      (track.objectUrl.startsWith('blob:') ||
        track.objectUrl.startsWith('http') ||
        track.objectUrl.startsWith('/'))
    ) {
      const resp = await fetch(track.objectUrl);
      if (resp.ok) {
        const fullBuf = await resp.arrayBuffer();
        arrayBuf =
          fullBuf.byteLength > MAX_ANALYZE_BYTES
            ? fullBuf.slice(0, MAX_ANALYZE_BYTES)
            : fullBuf;
      }
    }

    if (!arrayBuf || arrayBuf.byteLength < 4096) return null;

    const decodeCtx =
      audioContext ||
      (typeof OfflineAudioContext !== 'undefined'
        ? new OfflineAudioContext(1, 2048, 44100)
        : null);
    if (!decodeCtx) return null;

    const decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
    const bpm = await analyzeBpmFromAudioBuffer(decoded);
    if (bpm !== null) {
      cacheTrackBpm(track.id, bpm);
    }
    return bpm;
  } catch {
    return null;
  }
}

/**
 * Calculates exact musical bar-aligned crossfade duration in seconds:
 * 1 Beat = 60 / BPM
 * 1 Bar (4/4) = 240 / BPM
 * Total Crossfade = Bars * (240 / BPM)
 */
export function calculateSmartDjCrossfadeSeconds(
  bpm: number | null | undefined,
  bars: DjCrossfadeBars = 4,
  trackDurationSec = 0,
  fallbackDurationSec = 3.0
): number {
  const safeBars = bars === 8 || bars === 16 ? bars : 4;
  if (!bpm || !Number.isFinite(bpm) || bpm <= 0) {
    return fallbackDurationSec;
  }

  const exactBarSec = (240 / bpm) * safeBars;
  const maxAllowed = trackDurationSec > 0 ? trackDurationSec * 0.45 : 40;
  return Math.max(1.2, Math.min(exactBarSec, maxAllowed));
}

/**
 * Computes playbackRate ratio to match the incoming track tempo to the outgoing track
 * within a ±8% pitch-safe DJ window (e.g. [0.92, 1.08]).
 */
export function computeTempoSyncRatio(
  outgoingBpm: number | null | undefined,
  incomingBpm: number | null | undefined,
  maxDeviation = 0.08
): { ratio: number; isMatched: boolean; effectiveIncomingBpm: number | null } {
  if (
    !outgoingBpm ||
    !incomingBpm ||
    !Number.isFinite(outgoingBpm) ||
    !Number.isFinite(incomingBpm) ||
    outgoingBpm <= 0 ||
    incomingBpm <= 0
  ) {
    return { ratio: 1.0, isMatched: false, effectiveIncomingBpm: null };
  }

  // Consider 1x, 2x, and 0.5x octave beat alignment
  const candidates = [incomingBpm, incomingBpm * 2, incomingBpm * 0.5];
  let bestTarget = incomingBpm;
  let bestDiff = Infinity;

  for (const cand of candidates) {
    if (cand < 45 || cand > 220) continue;
    const diff = Math.abs(outgoingBpm - cand) / cand;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestTarget = cand;
    }
  }

  const rawRatio = outgoingBpm / bestTarget;
  const minRatio = 1 - maxDeviation;
  const maxRatio = 1 + maxDeviation;
  const clampedRatio = Math.max(minRatio, Math.min(maxRatio, rawRatio));

  return {
    ratio: Number(clampedRatio.toFixed(4)),
    isMatched: Math.abs(clampedRatio - 1.0) > 0.002,
    effectiveIncomingBpm: bestTarget,
  };
}
