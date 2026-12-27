/**
 * 24-Bit TrueColor RGB & Wide Gamut Color Extraction Engine
 * Supports 8bpc / 24bpp (16.7 Million Colors) with Display-P3 & sRGB gamut profiling
 */

export interface RgbColorInfo {
  r: number;
  g: number;
  b: number;
  hex: string;
  rgbString: string;
  bpc: number; // Bits per channel (8)
  bpp: number; // Bits per pixel (24)
  totalColors: string; // "16.7M (2^24)"
  colorGamut: string; // "Display-P3 / sRGB"
  luminance: number; // 0 to 1
  ambientGlow: string; // CSS rgba/p3 glow string
}

export function parseHexToRgb(hexStr: string): { r: number; g: number; b: number } {
  const clean = hexStr.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 245,
      g: parseInt(clean[1] + clean[1], 16) || 158,
      b: parseInt(clean[2] + clean[2], 16) || 11,
    };
  }
  if (clean.length >= 6) {
    return {
      r: parseInt(clean.substring(0, 2), 16) || 245,
      g: parseInt(clean.substring(2, 4), 16) || 158,
      b: parseInt(clean.substring(4, 6), 16) || 11,
    };
  }
  return { r: 245, g: 158, b: 11 };
}

const rgbExtractionCache = new Map<string, RgbColorInfo>();
const MAX_RGB_CACHE_ENTRIES = 120;

function setCachedRgbInfo(key: string, info: RgbColorInfo): RgbColorInfo {
  if (rgbExtractionCache.has(key)) {
    rgbExtractionCache.delete(key);
  } else if (rgbExtractionCache.size >= MAX_RGB_CACHE_ENTRIES) {
    const oldestKey = rgbExtractionCache.keys().next().value;
    if (oldestKey) rgbExtractionCache.delete(oldestKey);
  }
  rgbExtractionCache.set(key, info);
  return info;
}

const DEFAULT_AMBER_RGB = { r: 245, g: 158, b: 11 };

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0, g = 0, b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return {
    r: Math.round(Math.min(255, Math.max(0, r * 255))),
    g: Math.round(Math.min(255, Math.max(0, g * 255))),
    b: Math.round(Math.min(255, Math.max(0, b * 255))),
  };
}

function resolveVibrantFallback(fallbackHex?: string): { r: number; g: number; b: number } {
  if (!fallbackHex) return DEFAULT_AMBER_RGB;
  const parsed = parseHexToRgb(fallbackHex);
  const { s } = rgbToHsv(parsed.r, parsed.g, parsed.b);
  // If fallback itself is grayscale/near-white/near-black, stick to signature amber
  if (s < 0.16) return DEFAULT_AMBER_RGB;
  return parsed;
}

export async function extract24BitRgbFromImage(
  imageUrl?: string,
  fallbackHex: string = '#f59e0b'
): Promise<RgbColorInfo> {
  if (!imageUrl || typeof window === 'undefined') {
    const fb = resolveVibrantFallback(fallbackHex);
    return createRgbInfo(fb.r, fb.g, fb.b);
  }

  const cacheKey = `v2|${imageUrl}|${fallbackHex}`;
  const cached = rgbExtractionCache.get(cacheKey);
  if (cached) {
    rgbExtractionCache.delete(cacheKey);
    rgbExtractionCache.set(cacheKey, cached);
    return cached;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          const fb = resolveVibrantFallback(fallbackHex);
          resolve(setCachedRgbInfo(cacheKey, createRgbInfo(fb.r, fb.g, fb.b)));
          return;
        }

        const size = 28;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);

        const imgData = ctx.getImageData(0, 0, size, size).data;
        const buckets = new Map<number, { count: number; r: number; g: number; b: number; satSum: number; valSum: number }>();
        let validPixels = 0;
        let vibrantPixels = 0;
        const step = 24;

        for (let i = 0; i < imgData.length; i += 4) {
          if (imgData[i + 3] < 128) continue;
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          validPixels++;

          const { s, v } = rgbToHsv(r, g, b);
          if (s >= 0.16 && v >= 0.12 && v <= 0.96) {
            vibrantPixels++;
          }
          // Skip extreme crushed blacks and pure whites from dominating the halo
          if (v < 0.08 || (v > 0.96 && s < 0.1)) continue;

          const rq = Math.floor(r / step);
          const gq = Math.floor(g / step);
          const bq = Math.floor(b / step);
          const key = (rq << 10) | (gq << 5) | bq;
          const existing = buckets.get(key);
          if (existing) {
            existing.count++;
            existing.r += r;
            existing.g += g;
            existing.b += b;
            existing.satSum += s;
            existing.valSum += v;
          } else {
            buckets.set(key, { count: 1, r, g, b, satSum: s, valSum: v });
          }
        }

        // Grayscale / black-and-white album cover detection -> fallback to signature amber
        if (validPixels === 0 || buckets.size === 0 || vibrantPixels / validPixels < 0.03) {
          resolve(
            setCachedRgbInfo(
              cacheKey,
              createRgbInfo(DEFAULT_AMBER_RGB.r, DEFAULT_AMBER_RGB.g, DEFAULT_AMBER_RGB.b)
            )
          );
          return;
        }

        let bestScore = -1;
        let bestRgb = DEFAULT_AMBER_RGB;

        for (const bucket of buckets.values()) {
          const avgR = bucket.r / bucket.count;
          const avgG = bucket.g / bucket.count;
          const avgB = bucket.b / bucket.count;
          const avgSat = bucket.satSum / bucket.count;
          const avgVal = bucket.valSum / bucket.count;

          // Favor saturated yet well-represented colors with comfortable brightness
          const valueWeight = 1 - Math.abs(avgVal - 0.62) * 0.85;
          const satWeight = 0.15 + Math.pow(avgSat, 1.65) * 4.2;
          const score = bucket.count * satWeight * Math.max(0.25, valueWeight);

          if (score > bestScore && avgSat >= 0.14) {
            bestScore = score;
            const hsv = rgbToHsv(avgR, avgG, avgB);
            // Gently lift very dark or slightly muted dominant colors so the halo glows cleanly
            const boostedSat = Math.min(0.95, Math.max(0.55, hsv.s * 1.12));
            const boostedVal = Math.min(0.92, Math.max(0.62, hsv.v * 1.08));
            bestRgb = hsvToRgb(hsv.h, boostedSat, boostedVal);
          }
        }

        resolve(setCachedRgbInfo(cacheKey, createRgbInfo(bestRgb.r, bestRgb.g, bestRgb.b)));
      } catch {
        resolve(
          setCachedRgbInfo(
            cacheKey,
            createRgbInfo(DEFAULT_AMBER_RGB.r, DEFAULT_AMBER_RGB.g, DEFAULT_AMBER_RGB.b)
          )
        );
      }
    };

    img.onerror = () => {
      resolve(
        setCachedRgbInfo(
          cacheKey,
          createRgbInfo(DEFAULT_AMBER_RGB.r, DEFAULT_AMBER_RGB.g, DEFAULT_AMBER_RGB.b)
        )
      );
    };

    img.src = imageUrl;
  });
}

function createRgbInfo(r: number, g: number, b: number): RgbColorInfo {
  const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const isWideGamut = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(color-gamut: p3)').matches;

  return {
    r,
    g,
    b,
    hex,
    rgbString: `rgb(${r}, ${g}, ${b})`,
    bpc: 8,
    bpp: 24,
    totalColors: '16.777.216 (24-Bit)',
    colorGamut: isWideGamut ? 'Display-P3 Wide Gamut' : 'sRGB TrueColor (24-Bit)',
    luminance: Number(luminance.toFixed(3)),
    ambientGlow: `0 0 48px rgba(${r}, ${g}, ${b}, 0.36), 0 0 96px rgba(${r}, ${g}, ${b}, 0.18)`,
  };
}
