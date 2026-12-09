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

export async function extract24BitRgbFromImage(
  imageUrl?: string,
  fallbackHex: string = '#f59e0b'
): Promise<RgbColorInfo> {
  if (!imageUrl || typeof window === 'undefined') {
    const fallback = parseHexToRgb(fallbackHex);
    return createRgbInfo(fallback.r, fallback.g, fallback.b);
  }

  const cacheKey = `${imageUrl}|${fallbackHex}`;
  const cached = rgbExtractionCache.get(cacheKey);
  if (cached) {
    // Refresh insertion order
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
          const fallback = parseHexToRgb(fallbackHex);
          resolve(setCachedRgbInfo(cacheKey, createRgbInfo(fallback.r, fallback.g, fallback.b)));
          return;
        }

        const size = 32;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);

        const imgData = ctx.getImageData(0, 0, size, size).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        // Sample non-transparent pixels, with higher weight for saturated tones
        for (let i = 0; i < imgData.length; i += 4) {
          const a = imgData[i + 3];
          if (a > 64) {
            const r = imgData[i];
            const g = imgData[i + 1];
            const b = imgData[i + 2];
            // Weight slightly more vibrant pixels
            const maxVal = Math.max(r, g, b);
            const minVal = Math.min(r, g, b);
            const saturation = maxVal > 0 ? (maxVal - minVal) / maxVal : 0;
            const weight = 1 + saturation * 2;

            rSum += r * weight;
            gSum += g * weight;
            bSum += b * weight;
            count += weight;
          }
        }

        if (count > 0) {
          const r = Math.round(Math.min(255, Math.max(0, rSum / count)));
          const g = Math.round(Math.min(255, Math.max(0, gSum / count)));
          const b = Math.round(Math.min(255, Math.max(0, bSum / count)));
          resolve(setCachedRgbInfo(cacheKey, createRgbInfo(r, g, b)));
        } else {
          const fallback = parseHexToRgb(fallbackHex);
          resolve(setCachedRgbInfo(cacheKey, createRgbInfo(fallback.r, fallback.g, fallback.b)));
        }
      } catch {
        const fallback = parseHexToRgb(fallbackHex);
        resolve(setCachedRgbInfo(cacheKey, createRgbInfo(fallback.r, fallback.g, fallback.b)));
      }
    };

    img.onerror = () => {
      const fallback = parseHexToRgb(fallbackHex);
      resolve(setCachedRgbInfo(cacheKey, createRgbInfo(fallback.r, fallback.g, fallback.b)));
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
    ambientGlow: `0 0 45px rgba(${r}, ${g}, ${b}, 0.35), 0 0 90px rgba(${r}, ${g}, ${b}, 0.15)`,
  };
}
