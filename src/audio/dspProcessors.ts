import { CrossfeedMode, UpsamplingTargetRate } from '../types/audio';

export interface CrossfeedPresetParams {
  id: CrossfeedMode;
  label: string;
  description: string;
  levelPercent: number;
  cutoffHz: number;
  delayMs: number;
  directGain: number;
  crossGain: number;
}

export const CROSSFEED_PRESETS: Record<CrossfeedMode, CrossfeedPresetParams> = {
  off: {
    id: 'off',
    label: 'Kapalı',
    description: 'Doğrudan stereo ayrımı (baypas)',
    levelPercent: 0,
    cutoffHz: 700,
    delayMs: 0.3,
    directGain: 1.0,
    crossGain: 0.0,
  },
  light: {
    id: 'light',
    label: 'Hafif',
    description: 'Doğal hafif çapraz besleme (-15 dB)',
    levelPercent: 18,
    cutoffHz: 700,
    delayMs: 0.3,
    directGain: 0.94,
    crossGain: 0.18,
  },
  bs2b: {
    id: 'bs2b',
    label: 'BS2B',
    description: 'Bauer referans binaural eğri (-9.5 dB)',
    levelPercent: 31,
    cutoffHz: 700,
    delayMs: 0.3,
    directGain: 0.89,
    crossGain: 0.31,
  },
  studio: {
    id: 'studio',
    label: 'Stüdyo Modu',
    description: 'Yakın alan referans monitör sahnesi (-7.5 dB)',
    levelPercent: 42,
    cutoffHz: 700,
    delayMs: 0.3,
    directGain: 0.85,
    crossGain: 0.42,
  },
};

export const UPSAMPLING_OPTIONS: Array<{
  value: UpsamplingTargetRate;
  label: string;
  sublabel: string;
}> = [
  { value: 'original', label: 'Orijinal', sublabel: 'Kaynak Hız' },
  { value: 88200, label: '88.2 kHz', sublabel: '2× CD' },
  { value: 96000, label: '96 kHz', sublabel: 'Hi-Res' },
  { value: 176400, label: '176.4 kHz', sublabel: '4× CD' },
  { value: 192000, label: '192 kHz', sublabel: 'Ultra' },
];

export function resolveCrossfeedParams(mode: CrossfeedMode): CrossfeedPresetParams {
  return CROSSFEED_PRESETS[mode] || CROSSFEED_PRESETS.off;
}

/**
 * 64-bit IEEE 754 Blackman-windowed Sinc interpolation kernel.
 * Returns normalized interpolated sample from a Float64Array buffer.
 */
function sinc(x: number): number {
  if (Math.abs(x) < 1e-10) return 1.0;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

export function resampleStereoSinc64(
  leftIn: Float64Array,
  rightIn: Float64Array,
  inRate: number,
  outRate: number,
  halfWidth = 8
): { left: Float64Array; right: Float64Array; sampleRate: number } {
  const inFrames = Math.min(leftIn.length, rightIn.length);
  if (inFrames <= 0 || inRate <= 0 || outRate <= 0 || inRate === outRate) {
    return { left: leftIn, right: rightIn, sampleRate: inRate };
  }

  const ratio = inRate / outRate;
  const outFrames = Math.max(1, Math.floor(inFrames / ratio));
  const leftOut = new Float64Array(outFrames);
  const rightOut = new Float64Array(outFrames);

  // Anti-aliasing cutoff normalized to input Nyquist
  const fc = ratio > 1.0 ? 0.45 / ratio : 0.45;
  const twoFc = 2.0 * fc;
  const winLen = halfWidth * 2;

  for (let i = 0; i < outFrames; i++) {
    const srcPos = i * ratio;
    const center = Math.floor(srcPos);
    const frac = srcPos - center;

    let accL = 0.0;
    let accR = 0.0;
    let weightSum = 0.0;

    for (let k = -halfWidth + 1; k <= halfWidth; k++) {
      const idx = center + k;
      if (idx < 0 || idx >= inFrames) continue;
      const dist = k - frac;
      const wIdx = (dist + halfWidth) / winLen;
      const blackman =
        0.42 - 0.5 * Math.cos(2.0 * Math.PI * wIdx) + 0.08 * Math.cos(4.0 * Math.PI * wIdx);
      const h = twoFc * sinc(twoFc * dist) * blackman;
      accL += leftIn[idx] * h;
      accR += rightIn[idx] * h;
      weightSum += h;
    }

    if (weightSum > 1e-12) {
      leftOut[i] = accL / weightSum;
      rightOut[i] = accR / weightSum;
    } else {
      const clamped = Math.max(0, Math.min(inFrames - 1, center));
      leftOut[i] = leftIn[clamped];
      rightOut[i] = rightIn[clamped];
    }
  }

  return { left: leftOut, right: rightOut, sampleRate: outRate };
}

/**
 * 64-bit TPDF (Triangular Probability Density Function) Dithering
 * with optional first-order error-feedback noise shaping.
 * Designed for clean 64-bit float -> 24-bit or 16-bit PCM quantization.
 */
export class TpdfDitherProcessor64 {
  private rngState = 0x9e3779b97f4a7c15n;
  private errL = 0.0;
  private errR = 0.0;

  private nextUniform(): number {
    // Fast xorshift64* PRNG mapped to [-0.5, 0.5]
    let x = this.rngState;
    x ^= x >> 12n;
    x ^= x << 25n;
    x ^= x >> 27n;
    this.rngState = x;
    const u = Number((x * 0x2545f4914f6cdd1dn) >> 40n) / 16777216.0;
    return u - 0.5;
  }

  public reset(): void {
    this.errL = 0.0;
    this.errR = 0.0;
  }

  public quantize(
    sample: number,
    channel: 0 | 1,
    targetBits: 16 | 24,
    enableTpdf: boolean,
    noiseShaping: boolean
  ): number {
    const scale = targetBits === 16 ? 32767.0 : 8388607.0;
    const invScale = 1.0 / scale;
    const prevErr = channel === 0 ? this.errL : this.errR;

    const shaped = noiseShaping ? sample - 0.62 * prevErr : sample;
    const dither = enableTpdf ? (this.nextUniform() + this.nextUniform()) * invScale : 0.0;
    const candidate = Math.max(-1.0, Math.min(1.0, shaped + dither));
    const q = Math.round(candidate * scale);
    const out = q * invScale;
    const err = out - shaped;

    if (channel === 0) this.errL = err;
    else this.errR = err;

    return out;
  }
}

export function applyTpdfDitherToAudioBuffer64(
  input: Float64Array,
  targetBits: 16 | 24,
  enableTpdf: boolean,
  noiseShaping: boolean,
  channel: 0 | 1 = 0
): Float32Array {
  const proc = new TpdfDitherProcessor64();
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    out[i] = proc.quantize(input[i], channel, targetBits, enableTpdf, noiseShaping);
  }
  return out;
}
