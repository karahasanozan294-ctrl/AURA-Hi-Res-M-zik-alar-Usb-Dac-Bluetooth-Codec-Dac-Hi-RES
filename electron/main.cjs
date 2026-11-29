const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  protocol,
  session,
  shell,
} = require('electron');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');

// Register permanent privileged schemes before app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
  {
    scheme: 'auramedia',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

if (process.platform === 'win32') {
  app.setAppUserModelId('app.aurasub.hiresplayer');
}

// Ensure WebAudio / HTML5 <audio>/<video> + 8K GPU hardware video decoding work smoothly on Windows
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-frame-rate-limit');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-accelerated-video-decode');
app.commandLine.appendSwitch('enable-accelerated-mjpeg-decode');
app.commandLine.appendSwitch('enable-features', 'PlatformHEVCDecoderSupport,PlatformAC3DecoderSupport,CanvasOopRasterization,D3D11VideoDecoderIgnoreWorkarounds');

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

const APP_ROOT = path.resolve(__dirname, '..');
const DIST_ROOT = path.join(APP_ROOT, 'dist');
const PUBLIC_ROOT = path.join(APP_ROOT, 'public');

const AUDIO_EXTENSIONS = new Set([
  '.flac',
  '.wav',
  '.alac',
  '.mp3',
  '.m4a',
  '.mp4',
  '.aac',
  '.ogg',
  '.oga',
  '.opus',
  '.aiff',
  '.aif',
  '.wma',
]);

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.m4v',
  '.mkv',
  '.webm',
  '.mov',
  '.avi',
  '.wmv',
  '.flv',
  '.f4v',
  '.ts',
  '.m2ts',
  '.mts',
  '.mpg',
  '.mpeg',
  '.3gp',
  '.3g2',
  '.ogv',
  '.vob',
  '.asf',
  '.divx',
  '.hevc',
  '.h265',
  '.265',
  '.av1',
  '.rmvb',
]);

const SUBTITLE_EXTENSIONS = new Set(['.srt', '.vtt', '.ass', '.ssa']);

const LYRIC_EXTENSIONS = new Set(['.lrc', '.txt']);

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.wmv': 'video/x-ms-wmv',
  '.asf': 'video/x-ms-asf',
  '.flv': 'video/x-flv',
  '.f4v': 'video/mp4',
  '.ts': 'video/mp2t',
  '.m2ts': 'video/mp2t',
  '.mts': 'video/mp2t',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
  '.3gp': 'video/3gpp',
  '.3g2': 'video/3gpp2',
  '.ogv': 'video/ogg',
  '.vob': 'video/mpeg',
  '.divx': 'video/x-msvideo',
  '.hevc': 'video/mp4',
  '.h265': 'video/mp4',
  '.265': 'video/mp4',
  '.av1': 'video/webm',
  '.rmvb': 'application/vnd.rn-realmedia-vbr',
  '.alac': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.aiff': 'audio/aiff',
  '.aif': 'audio/aiff',
  '.wma': 'audio/x-ms-wma',
};

let mainWindow = null;
let tray = null;
let lastPlaybackState = {
  title: 'AURA Hi RES Müzik Çalar',
  artist: 'Hi-Res Ses Motoru Hazır',
  audioSpec: 'WASAPI · 32-Bit Float DSP',
  isPlaying: false,
};

function getAppIconPath() {
  const candidates = [
    path.join(PUBLIC_ROOT, 'pwa-512x512.png'),
    path.join(DIST_ROOT, 'pwa-512x512.png'),
    path.join(APP_ROOT, 'build', 'icon.ico'),
    path.join(PUBLIC_ROOT, 'pwa-192x192.png'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {}
  }
  return null;
}

// ============================================================================
// Pure Node PNG Generator for Windows Taskbar Thumbnail Buttons (24x24 RGBA)
// ============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildToolbarIcon(kind) {
  const size = 24;
  const raw = Buffer.alloc(size * (1 + size * 4));

  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const idx = y * (1 + size * 4) + 1 + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    raw[y * (1 + size * 4)] = 0;
  }

  // Soft amber accent #F59E0B / crisp off-white #F2EFEB
  const fillRect = (x0, y0, w, h, r, g, b) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        setPx(x, y, r, g, b, 255);
      }
    }
  };

  if (kind === 'play') {
    for (let y = 5; y <= 18; y++) {
      const dist = Math.abs(y - 11.5);
      const width = Math.max(1, Math.round(12 - dist * 1.7));
      fillRect(7, y, width, 1, 245, 158, 11);
    }
  } else if (kind === 'pause') {
    fillRect(6, 5, 4, 14, 245, 158, 11);
    fillRect(14, 5, 4, 14, 245, 158, 11);
  } else if (kind === 'prev') {
    fillRect(5, 6, 2, 12, 242, 239, 235);
    for (let y = 6; y <= 17; y++) {
      const dist = Math.abs(y - 11.5);
      const width = Math.max(1, Math.round(9 - dist * 1.5));
      fillRect(18 - width, y, width, 1, 242, 239, 235);
    }
  } else if (kind === 'next') {
    fillRect(17, 6, 2, 12, 242, 239, 235);
    for (let y = 6; y <= 17; y++) {
      const dist = Math.abs(y - 11.5);
      const width = Math.max(1, Math.round(9 - dist * 1.5));
      fillRect(6, y, width, 1, 242, 239, 235);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  return nativeImage.createFromBuffer(png);
}

const thumbIcons = {};
function getThumbIcon(kind) {
  if (!thumbIcons[kind]) {
    thumbIcons[kind] = buildToolbarIcon(kind);
  }
  return thumbIcons[kind];
}

function sendMediaCommand(command) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('aura:media-command', { command });
}

function updateTaskbarAndTray() {
  if (tray && !tray.isDestroyed()) {
    const statusText = lastPlaybackState.isPlaying ? 'Çalıyor' : 'Duraklatıldı';
    tray.setToolTip(
      `${lastPlaybackState.title} — ${lastPlaybackState.artist} (${statusText})`
    );
    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'AURA Hi RES Penceresini Göster',
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: lastPlaybackState.isPlaying ? '⏸ Duraklat' : '▶ Oynat',
        click: () => sendMediaCommand('toggle'),
      },
      {
        label: '⏭ Sonraki Parça',
        click: () => sendMediaCommand('next'),
      },
      {
        label: '⏮ Önceki Parça',
        click: () => sendMediaCommand('prev'),
      },
      { type: 'separator' },
      {
        label: 'Çıkış',
        click: () => app.quit(),
      },
    ]);
    tray.setContextMenu(contextMenu);
  }

  if (process.platform === 'win32' && mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.setThumbarButtons([
        {
          tooltip: 'Önceki Parça',
          icon: getThumbIcon('prev'),
          click: () => sendMediaCommand('prev'),
        },
        {
          tooltip: lastPlaybackState.isPlaying ? 'Duraklat' : 'Oynat',
          icon: getThumbIcon(lastPlaybackState.isPlaying ? 'pause' : 'play'),
          click: () => sendMediaCommand('toggle'),
        },
        {
          tooltip: 'Sonraki Parça',
          icon: getThumbIcon('next'),
          click: () => sendMediaCommand('next'),
        },
      ]);
    } catch {}
  }
}

// ============================================================================
// Pure Node Hi-Res Audio Header & Tag Reader (FLAC / WAV / MP3 ID3v2)
// ============================================================================
function inspectAudioHeader(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath, ext);
  const info = {
    title: base,
    artist: '',
    album: '',
    sampleRate: ext === '.flac' || ext === '.wav' || ext === '.alac' ? 96000 : 48000,
    bitsPerSample: ext === '.flac' || ext === '.wav' || ext === '.alac' ? 24 : 16,
    durationMs: 0,
  };

  // Filename heuristic ("Artist - Title")
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < base.length - 3) {
    info.artist = base.slice(0, dashIdx).trim();
    info.title = base.slice(dashIdx + 3).trim();
  }

  let fd = null;
  try {
    fd = fs.openSync(filePath, 'r');
    const stat = fs.fstatSync(fd);
    const readLen = Math.min(stat.size, 65536);
    const buf = Buffer.allocUnsafe(readLen);
    const bytesRead = fs.readSync(fd, buf, 0, readLen, 0);

    if (ext === '.flac' && bytesRead >= 42 && buf.toString('ascii', 0, 4) === 'fLaC') {
      let offset = 4;
      while (offset + 4 <= bytesRead) {
        const headerByte = buf[offset];
        const isLast = (headerByte & 0x80) !== 0;
        const blockType = headerByte & 0x7f;
        const blockLen =
          (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3];
        const blockStart = offset + 4;
        const blockEnd = Math.min(bytesRead, blockStart + blockLen);

        if (blockType === 0 && blockStart + 18 <= bytesRead) {
          // STREAMINFO
          const sr =
            (buf[blockStart + 10] << 12) |
            (buf[blockStart + 11] << 4) |
            (buf[blockStart + 12] >> 4);
          const bps =
            (((buf[blockStart + 12] & 0x01) << 4) | (buf[blockStart + 13] >> 4)) + 1;
          const totalSamplesHigh = buf[blockStart + 13] & 0x0f;
          const totalSamplesLow = buf.readUInt32BE(blockStart + 14);
          const totalSamples = totalSamplesHigh * 0x100000000 + totalSamplesLow;
          if (sr > 0) info.sampleRate = sr;
          if (bps >= 8 && bps <= 32) info.bitsPerSample = bps;
          if (sr > 0 && totalSamples > 0) {
            info.durationMs = Math.round((totalSamples / sr) * 1000);
          }
        } else if (blockType === 4 && blockStart + 8 <= blockEnd) {
          // VORBIS_COMMENT
          let p = blockStart;
          const vendorLen = buf.readUInt32LE(p);
          p += 4 + vendorLen;
          if (p + 4 <= blockEnd) {
            const count = Math.min(64, buf.readUInt32LE(p));
            p += 4;
            for (let i = 0; i < count && p + 4 <= blockEnd; i++) {
              const len = buf.readUInt32LE(p);
              p += 4;
              if (len <= 0 || p + len > blockEnd) break;
              const entry = buf.toString('utf8', p, p + len);
              p += len;
              const eq = entry.indexOf('=');
              if (eq > 0) {
                const k = entry.slice(0, eq).toUpperCase();
                const v = entry.slice(eq + 1).trim();
                if (v) {
                  if (k === 'TITLE') info.title = v;
                  else if (k === 'ARTIST' && !info.artist) info.artist = v;
                  else if (k === 'ALBUM' && !info.album) info.album = v;
                }
              }
            }
          }
        }
        if (isLast || blockLen <= 0) break;
        offset = blockStart + blockLen;
      }
    } else if (
      ext === '.wav' &&
      bytesRead >= 44 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WAVE'
    ) {
      let pos = 12;
      let byteRate = 0;
      let dataSize = 0;
      while (pos + 8 <= bytesRead) {
        const chunkId = buf.toString('ascii', pos, pos + 4);
        const chunkSize = buf.readUInt32LE(pos + 4);
        const chunkDataStart = pos + 8;
        if (chunkId === 'fmt ' && chunkDataStart + 16 <= bytesRead) {
          const sr = buf.readUInt32LE(chunkDataStart + 4);
          byteRate = buf.readUInt32LE(chunkDataStart + 8);
          const bps = buf.readUInt16LE(chunkDataStart + 14);
          if (sr > 0) info.sampleRate = sr;
          if (bps >= 8 && bps <= 64) info.bitsPerSample = bps > 32 ? 32 : bps;
        } else if (chunkId === 'data') {
          dataSize = chunkSize;
          break;
        }
        pos = chunkDataStart + chunkSize + (chunkSize % 2);
      }
      if (byteRate > 0 && dataSize > 0) {
        info.durationMs = Math.round((dataSize / byteRate) * 1000);
      }
    } else if (ext === '.mp3' && bytesRead >= 16 && buf.toString('ascii', 0, 3) === 'ID3') {
      const majorVer = buf[3];
      const tagSize =
        ((buf[6] & 0x7f) << 21) |
        ((buf[7] & 0x7f) << 14) |
        ((buf[8] & 0x7f) << 7) |
        (buf[9] & 0x7f);
      const limit = Math.min(bytesRead, 10 + tagSize);
      let pos = 10;
      if (majorVer >= 3 && majorVer <= 4) {
        while (pos + 10 <= limit) {
          const frameId = buf.toString('ascii', pos, pos + 4);
          if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
          const frameSize =
            majorVer === 4
              ? ((buf[pos + 4] & 0x7f) << 21) |
                ((buf[pos + 5] & 0x7f) << 14) |
                ((buf[pos + 6] & 0x7f) << 7) |
                (buf[pos + 7] & 0x7f)
              : buf.readUInt32BE(pos + 4);
          const dataStart = pos + 10;
          if (frameSize <= 1 || dataStart + frameSize > limit) break;
          if (frameId === 'TIT2' || frameId === 'TPE1' || frameId === 'TALB') {
            const encByte = buf[dataStart];
            const textSlice = buf.subarray(dataStart + 1, dataStart + frameSize);
            let decoded = '';
            if (encByte === 1 || encByte === 2) {
              decoded = textSlice.toString('utf16le');
            } else {
              decoded = textSlice.toString('utf8');
            }
            const clean = decoded.replace(/\0/g, '').replace(/^\uFEFF/, '').trim();
            if (clean) {
              if (frameId === 'TIT2') info.title = clean;
              else if (frameId === 'TPE1') info.artist = clean;
              else if (frameId === 'TALB') info.album = clean;
            }
          }
          pos = dataStart + frameSize;
        }
      }
    }
  } catch {
    // Keep clean filename fallback
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }

  return info;
}

function normalizeSongKey(raw) {
  return (raw || '')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scanFoldersRecursive(folderPaths, includeSubfolders = true) {
  const audio = [];
  const lyrics = [];
  const visitedDirs = new Set();
  const seenFiles = new Set();

  const walk = (dirPath, depth) => {
    if (!dirPath || depth > 14) return;
    let resolvedDir;
    try {
      resolvedDir = path.resolve(dirPath);
      if (visitedDirs.has(resolvedDir.toLowerCase())) return;
      visitedDirs.add(resolvedDir.toLowerCase());
      const st = fs.statSync(resolvedDir);
      if (!st.isDirectory()) return;
    } catch {
      return;
    }

    let entries = [];
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(resolvedDir, entry.name);
      if (entry.isDirectory()) {
        if (includeSubfolders && !entry.name.startsWith('.')) {
          walk(fullPath, depth + 1);
        }
        continue;
      }
      if (!entry.isFile()) continue;

      const dedupKey = fullPath.toLowerCase();
      if (seenFiles.has(dedupKey)) continue;
      seenFiles.add(dedupKey);

      const ext = path.extname(entry.name).toLowerCase();
      if (AUDIO_EXTENSIONS.has(ext)) {
        try {
          const st = fs.statSync(fullPath);
          const meta = inspectAudioHeader(fullPath);
          const folderName = path.basename(resolvedDir) || 'Bilgisayar';
          audio.push({
            id: `win-${Buffer.from(fullPath).toString('base64url').slice(0, 20)}`,
            title: meta.title || path.basename(entry.name, ext),
            artist: meta.artist || 'Bilinmeyen Sanatçı',
            album: meta.album || folderName,
            durationMs: meta.durationMs || 0,
            sampleRate: meta.sampleRate,
            bitsPerSample: meta.bitsPerSample,
            path: fullPath,
            mimeType: MIME_MAP[ext] || 'audio/mpeg',
            sizeBytes: st.size,
          });
        } catch {}
      } else if (LYRIC_EXTENSIONS.has(ext)) {
        try {
          const st = fs.statSync(fullPath);
          if (st.size > 0 && st.size <= 512 * 1024) {
            const text = fs.readFileSync(fullPath, 'utf8');
            lyrics.push({
              name: entry.name,
              path: fullPath,
              key: normalizeSongKey(entry.name),
              text,
            });
          }
        } catch {}
      }
    }
  };

  for (const dir of folderPaths) {
    walk(dir, 0);
  }

  return { audio, lyrics };
}

function inspectMp4VideoAudioBuf(buf) {
  const sounPattern = Buffer.from('soun');
  const stsdPattern = Buffer.from('stsd');
  const fccMap = {
    mp4a: { codec: 'AAC' },
    alac: { codec: 'ALAC', bits: '24' },
    fLaC: { codec: 'FLAC', bits: '24' },
    Opus: { codec: 'Opus', bits: '24' },
    'ac-3': { codec: 'Dolby AC-3' },
    'ec-3': { codec: 'Dolby E-AC-3' },
    mlpa: { codec: 'Dolby TrueHD', bits: '24' },
    dtsc: { codec: 'DTS', bits: '24' },
    dtsh: { codec: 'DTS-HD MA', bits: '24' },
    dtsl: { codec: 'DTS-HD MA', bits: '24' },
    twos: { codec: 'PCM' },
    sowt: { codec: 'PCM' },
    lpcm: { codec: 'PCM' },
    in24: { codec: 'PCM 24-Bit', bits: '24' },
    in32: { codec: 'PCM 32-Bit', bits: '32' },
    fl32: { codec: 'PCM 32-Bit Float', bits: '32' },
  };
  let pos = 0;
  while (pos < buf.length - 64) {
    const sounIdx = buf.indexOf(sounPattern, pos);
    if (sounIdx < 0) break;
    const stsdIdx = buf.indexOf(stsdPattern, sounIdx);
    if (stsdIdx >= 4 && stsdIdx - sounIdx < 4096 && stsdIdx + 48 <= buf.length) {
      const entryStart = stsdIdx + 12;
      const fcc = buf.toString('ascii', entryStart + 4, entryStart + 8);
      const mapped = fccMap[fcc];
      if (mapped) {
        const channels = buf.readUInt16BE(entryStart + 24);
        const sampleSize = buf.readUInt16BE(entryStart + 26);
        const srFixed = buf.readUInt32BE(entryStart + 32);
        const sampleRate = (srFixed >>> 16) || 48000;
        let bitDepth = mapped.bits || (sampleSize >= 32 ? '32' : sampleSize >= 24 ? '24' : '16');
        let bitrateKbps;
        const btrtIdx = buf.indexOf(Buffer.from('btrt'), entryStart);
        if (btrtIdx >= 0 && btrtIdx - entryStart < 512 && btrtIdx + 16 <= buf.length) {
          const avg = buf.readUInt32BE(btrtIdx + 12);
          if (avg > 8000 && avg < 100000000) bitrateKbps = Math.round(avg / 1000);
        }
        return {
          audioCodec: mapped.codec,
          audioSampleRate: sampleRate >= 8000 && sampleRate <= 768000 ? sampleRate : 48000,
          audioBitDepth: bitDepth,
          audioChannels: channels >= 1 && channels <= 16 ? channels : 2,
          audioBitrateKbps: bitrateKbps,
        };
      }
    }
    pos = sounIdx + 4;
  }
  return null;
}

function readEbmlVintNode(buf, pos, isId = false) {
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
  for (let i = 1; i < len; i++) value = value * 256 + buf[pos + i];
  return { value, len };
}

function inspectMkvVideoAudioBuf(buf) {
  const tracksIdx = buf.indexOf(Buffer.from([0x16, 0x54, 0xae, 0x6b]));
  if (tracksIdx < 0) return null;
  const sz = readEbmlVintNode(buf, tracksIdx + 4, false);
  if (!sz) return null;
  const tracksEnd = Math.min(buf.length, tracksIdx + 4 + sz.len + sz.value);
  let pos = tracksIdx + 4 + sz.len;
  while (pos < tracksEnd - 3) {
    const idInfo = readEbmlVintNode(buf, pos, true);
    if (!idInfo) break;
    const lenInfo = readEbmlVintNode(buf, pos + idInfo.len, false);
    if (!lenInfo) break;
    const bStart = pos + idInfo.len + lenInfo.len;
    const bEnd = Math.min(tracksEnd, bStart + lenInfo.value);
    if (idInfo.value === 0xae) {
      let trackType = 0;
      let codecId = '';
      let sampleRate = 0;
      let channels = 0;
      let bitDepth = 0;
      let p = bStart;
      while (p < bEnd - 2) {
        const subId = readEbmlVintNode(buf, p, true);
        if (!subId) break;
        const subLen = readEbmlVintNode(buf, p + subId.len, false);
        if (!subLen) break;
        const sbStart = p + subId.len + subLen.len;
        const sbEnd = Math.min(bEnd, sbStart + subLen.value);
        if (subId.value === 0x83 && subLen.value <= 4) {
          let v = 0;
          for (let i = 0; i < subLen.value; i++) v = v * 256 + buf[sbStart + i];
          trackType = v;
        } else if (subId.value === 0x86) {
          codecId = buf.toString('ascii', sbStart, sbEnd).replace(/\0+$/, '');
        } else if (subId.value === 0xe1) {
          let ap = sbStart;
          while (ap < sbEnd - 2) {
            const aId = readEbmlVintNode(buf, ap, true);
            if (!aId) break;
            const aLen = readEbmlVintNode(buf, ap + aId.len, false);
            if (!aLen) break;
            const abStart = ap + aId.len + aLen.len;
            const abEnd = Math.min(sbEnd, abStart + aLen.value);
            if (aId.value === 0xb5 && abEnd <= buf.length) {
              if (aLen.value === 4) sampleRate = Math.round(buf.readFloatBE(abStart));
              else if (aLen.value === 8) sampleRate = Math.round(buf.readDoubleBE(abStart));
            } else if (aId.value === 0x9f) {
              let v = 0;
              for (let i = 0; i < aLen.value && abStart + i < buf.length; i++) v = v * 256 + buf[abStart + i];
              channels = v;
            } else if (aId.value === 0x6264) {
              let v = 0;
              for (let i = 0; i < aLen.value && abStart + i < buf.length; i++) v = v * 256 + buf[abStart + i];
              bitDepth = v;
            }
            ap = abEnd;
          }
        }
        p = sbEnd;
      }
      if (trackType === 2 && codecId) {
        const up = codecId.toUpperCase();
        let codec = up.replace(/^A_/, '');
        let defBits = '16';
        if (up.startsWith('A_FLAC')) { codec = 'FLAC'; defBits = '24'; }
        else if (up.startsWith('A_OPUS')) { codec = 'Opus'; defBits = '24'; }
        else if (up.startsWith('A_AAC')) codec = 'AAC';
        else if (up.startsWith('A_EAC3')) codec = 'Dolby E-AC-3';
        else if (up.startsWith('A_AC3')) codec = 'Dolby AC-3';
        else if (up.startsWith('A_TRUEHD')) { codec = 'Dolby TrueHD'; defBits = '24'; }
        else if (up.startsWith('A_DTS/LOSSLESS') || up.includes('DTSHD')) { codec = 'DTS-HD MA'; defBits = '24'; }
        else if (up.startsWith('A_DTS')) { codec = 'DTS'; defBits = '24'; }
        else if (up.startsWith('A_PCM/FLOAT')) { codec = 'PCM Float'; defBits = '32'; }
        else if (up.startsWith('A_PCM')) codec = 'PCM';
        else if (up.startsWith('A_ALAC')) { codec = 'ALAC'; defBits = '24'; }
        else if (up.startsWith('A_VORBIS')) codec = 'Vorbis';
        else if (up.startsWith('A_MPEG/L3')) codec = 'MP3';
        return {
          audioCodec: codec,
          audioSampleRate: sampleRate >= 8000 ? sampleRate : 48000,
          audioBitDepth: bitDepth >= 32 ? '32' : bitDepth >= 24 ? '24' : bitDepth >= 16 ? '16' : defBits,
          audioChannels: channels >= 1 ? channels : 2,
        };
      }
    }
    pos = bEnd;
  }
  return null;
}

function inspectAviVideoAudioBuf(buf) {
  if (buf.length < 64 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'AVI ') {
    return null;
  }
  const audsIdx = buf.indexOf(Buffer.from('auds'), 12);
  if (audsIdx < 0 || audsIdx > 32768) return null;
  const strfIdx = buf.indexOf(Buffer.from('strf'), audsIdx);
  if (strfIdx < 0 || strfIdx - audsIdx > 512 || strfIdx + 24 > buf.length) return null;
  const fmt = strfIdx + 8;
  const tag = buf.readUInt16LE(fmt);
  const ch = buf.readUInt16LE(fmt + 2);
  const sr = buf.readUInt32LE(fmt + 4);
  const avgBytes = buf.readUInt32LE(fmt + 8);
  const bits = buf.readUInt16LE(fmt + 14);
  let codec = 'Audio';
  if (tag === 0x0001) codec = 'PCM';
  else if (tag === 0x0003) codec = 'PCM Float';
  else if (tag === 0x0055) codec = 'MP3';
  else if (tag === 0x00ff) codec = 'AAC';
  else if (tag === 0x2000) codec = 'Dolby AC-3';
  else if (tag === 0x2001) codec = 'DTS';
  return {
    audioCodec: codec,
    audioSampleRate: sr >= 8000 ? sr : 48000,
    audioBitDepth: tag === 0x0003 || bits >= 32 ? '32' : bits >= 24 ? '24' : '16',
    audioChannels: ch >= 1 ? ch : 2,
    audioBitrateKbps: avgBytes > 0 ? Math.round((avgBytes * 8) / 1000) : undefined,
  };
}

function inspectVideoAudioHeader(fullPath) {
  let fd = null;
  try {
    const st = fs.statSync(fullPath);
    if (!st.isFile() || st.size <= 64) return {};
    fd = fs.openSync(fullPath, 'r');
    const headLen = Math.min(st.size, 768 * 1024);
    const headBuf = Buffer.allocUnsafe(headLen);
    fs.readSync(fd, headBuf, 0, headLen, 0);

    const lower = fullPath.toLowerCase();
    if (lower.endsWith('.mkv') || lower.endsWith('.webm') || (headBuf[0] === 0x1a && headBuf[1] === 0x45)) {
      const mkv = inspectMkvVideoAudioBuf(headBuf);
      if (mkv) return mkv;
    }
    if (lower.endsWith('.avi') || headBuf.toString('ascii', 0, 4) === 'RIFF') {
      const avi = inspectAviVideoAudioBuf(headBuf);
      if (avi) return avi;
    }
    const mp4Head = inspectMp4VideoAudioBuf(headBuf);
    if (mp4Head) return mp4Head;

    if (st.size > headLen) {
      const tailLen = Math.min(st.size, 768 * 1024);
      const tailBuf = Buffer.allocUnsafe(tailLen);
      fs.readSync(fd, tailBuf, 0, tailLen, st.size - tailLen);
      const mp4Tail = inspectMp4VideoAudioBuf(tailBuf);
      if (mp4Tail) return mp4Tail;
    }
  } catch {} finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
  return {};
}

function buildVideoRecordFromFile(fullPath, subtitleMap) {
  const ext = path.extname(fullPath).toLowerCase();
  const base = path.basename(fullPath, ext);
  const st = fs.statSync(fullPath);
  const sub = subtitleMap ? subtitleMap.get(normalizeSongKey(base)) : null;
  const audioMeta = inspectVideoAudioHeader(fullPath);
  let width = 0;
  let height = 0;
  if (/\b8k\b|4320p/i.test(base)) {
    width = 7680;
    height = 4320;
  } else if (/\b4k\b|2160p|uhd/i.test(base)) {
    width = 3840;
    height = 2160;
  }
  return {
    id: `winvid-${Buffer.from(fullPath).toString('base64url').slice(0, 22)}`,
    title: base,
    fileName: path.basename(fullPath),
    ext,
    width,
    height,
    durationSec: 0,
    path: fullPath,
    mimeType: MIME_MAP[ext] || 'video/mp4',
    sizeBytes: st.size,
    subtitleName: sub?.name || '',
    subtitleText: sub?.text || '',
    audioCodec: audioMeta.audioCodec || '',
    audioSampleRate: audioMeta.audioSampleRate || 0,
    audioBitDepth: audioMeta.audioBitDepth || '',
    audioChannels: audioMeta.audioChannels || 0,
    audioBitrateKbps: audioMeta.audioBitrateKbps || 0,
  };
}

function scanVideoFoldersRecursive(folderPaths, includeSubfolders = true) {
  const videoPaths = [];
  const subtitleMap = new Map();
  const visitedDirs = new Set();
  const seenFiles = new Set();

  const walk = (dirPath, depth) => {
    if (!dirPath || depth > 14) return;
    let resolvedDir;
    try {
      resolvedDir = path.resolve(dirPath);
      if (visitedDirs.has(resolvedDir.toLowerCase())) return;
      visitedDirs.add(resolvedDir.toLowerCase());
      if (!fs.statSync(resolvedDir).isDirectory()) return;
    } catch {
      return;
    }
    let entries = [];
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(resolvedDir, entry.name);
      if (entry.isDirectory()) {
        if (includeSubfolders && !entry.name.startsWith('.')) {
          walk(fullPath, depth + 1);
        }
        continue;
      }
      if (!entry.isFile()) continue;
      const dedupKey = fullPath.toLowerCase();
      if (seenFiles.has(dedupKey)) continue;
      seenFiles.add(dedupKey);
      const ext = path.extname(entry.name).toLowerCase();
      if (VIDEO_EXTENSIONS.has(ext)) {
        videoPaths.push(fullPath);
      } else if (SUBTITLE_EXTENSIONS.has(ext)) {
        try {
          const st = fs.statSync(fullPath);
          if (st.size > 0 && st.size <= 4 * 1024 * 1024) {
            const text = fs.readFileSync(fullPath, 'utf8');
            const k = normalizeSongKey(entry.name);
            if (k && text.trim()) subtitleMap.set(k, { name: entry.name, text });
          }
        } catch {}
      }
    }
  };

  for (const dir of folderPaths) {
    walk(dir, 0);
  }

  const videos = [];
  for (const vp of videoPaths) {
    try {
      videos.push(buildVideoRecordFromFile(vp, subtitleMap));
    } catch {}
  }
  return { videos };
}

function getWindowsAudioDefaultRoots() {
  const candidates = [];
  const tryAdd = (dirPath, name) => {
    try {
      if (dirPath && fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()) {
        if (!candidates.some((c) => c.path.toLowerCase() === dirPath.toLowerCase())) {
          candidates.push({ path: dirPath, name });
        }
      }
    } catch {}
  };

  try {
    tryAdd(app.getPath('music'), 'Müzik (Music)');
  } catch {}
  try {
    tryAdd(app.getPath('videos'), 'Videolar (Videos)');
  } catch {}
  try {
    tryAdd(app.getPath('downloads'), 'İndirilenler (Downloads)');
  } catch {}
  try {
    tryAdd(os.homedir(), 'Kullanıcı Klasörü');
  } catch {}

  if (process.platform === 'win32') {
    for (const letter of ['C', 'D', 'E', 'F', 'G']) {
      tryAdd(`${letter}:\\`, `${letter}:\\ Sürücüsü`);
    }
  } else {
    tryAdd('/', 'Kök Dizin');
  }
  return candidates;
}

// ============================================================================
// IPC Handlers for Windows Renderer
// ============================================================================
function registerIpcHandlers() {
  ipcMain.handle('aura:pick-music-folder', async (_event, opts = {}) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Müzik Klasörünü Seçin — AURA Hi RES Müzik Çalar',
      buttonLabel: 'Klasörü Tara',
      defaultPath: (() => {
        try {
          return app.getPath('music');
        } catch {
          return os.homedir();
        }
      })(),
      properties: ['openDirectory', 'multiSelections'],
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
      return { canceled: true, folderPaths: [], audio: [], lyrics: [] };
    }
    const scanned = scanFoldersRecursive(res.filePaths, opts.includeSubfolders !== false);
    return {
      canceled: false,
      folderPaths: res.filePaths,
      ...scanned,
    };
  });

  ipcMain.handle('aura:scan-default-music', async (_event, opts = {}) => {
    const targets = [];
    try {
      const musicDir = app.getPath('music');
      if (musicDir && fs.existsSync(musicDir)) targets.push(musicDir);
    } catch {}
    try {
      const dlDir = app.getPath('downloads');
      if (dlDir && fs.existsSync(dlDir)) targets.push(dlDir);
    } catch {}
    const scanned = scanFoldersRecursive(targets, opts.includeSubfolders !== false);
    return {
      canceled: false,
      folderPaths: targets,
      ...scanned,
    };
  });

  ipcMain.handle('aura:scan-specific-folders', async (_event, opts = {}) => {
    const folderPaths = Array.isArray(opts.folderPaths) ? opts.folderPaths : [];
    const scanned = scanFoldersRecursive(folderPaths, opts.includeSubfolders !== false);
    return {
      canceled: false,
      folderPaths,
      ...scanned,
    };
  });

  ipcMain.handle('aura:list-directory-children', async (_event, dirPath = '') => {
    const roots = getWindowsAudioDefaultRoots();
    const target = dirPath || (roots[0]?.path || os.homedir());
    try {
      const resolved = path.resolve(target);
      const entries = fs.readdirSync(resolved, { withFileTypes: true });
      const directories = [];
      let currentAudioCount = 0;

      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.name.startsWith('$')) continue;
        const full = path.join(resolved, entry.name);
        if (entry.isFile()) {
          if (AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
            currentAudioCount++;
          }
        } else if (entry.isDirectory()) {
          let directAudioCount = 0;
          let hasSubdirs = false;
          try {
            const subEntries = fs.readdirSync(full, { withFileTypes: true });
            for (const sub of subEntries) {
              if (sub.isDirectory()) hasSubdirs = true;
              else if (sub.isFile() && AUDIO_EXTENSIONS.has(path.extname(sub.name).toLowerCase())) {
                directAudioCount++;
              }
            }
          } catch {}
          directories.push({
            path: full,
            name: entry.name,
            hasSubdirs,
            directAudioCount,
          });
        }
      }

      directories.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      const parentPath = path.dirname(resolved);
      return {
        permissionDenied: false,
        path: resolved,
        parentPath: parentPath && parentPath !== resolved ? parentPath : '',
        currentAudioCount,
        directories,
        roots,
      };
    } catch {
      return {
        permissionDenied: false,
        path: target,
        parentPath: '',
        currentAudioCount: 0,
        directories: [],
        roots,
      };
    }
  });

  ipcMain.handle('aura:read-lyric', async (_event, filePath) => {
    try {
      if (!filePath || typeof filePath !== 'string') return '';
      const resolved = path.resolve(filePath);
      const ext = path.extname(resolved).toLowerCase();
      if (!LYRIC_EXTENSIONS.has(ext)) return '';
      const st = fs.statSync(resolved);
      if (!st.isFile() || st.size > 512 * 1024) return '';
      return fs.readFileSync(resolved, 'utf8');
    } catch {
      return '';
    }
  });

  ipcMain.handle('aura:save-library', async (_event, jsonStr) => {
    try {
      const targetFile = path.join(app.getPath('userData'), 'aurasub_library.json');
      fs.writeFileSync(targetFile, typeof jsonStr === 'string' ? jsonStr : '[]', 'utf8');
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('aura:load-library', async () => {
    try {
      const targetFile = path.join(app.getPath('userData'), 'aurasub_library.json');
      if (!fs.existsSync(targetFile)) return null;
      return fs.readFileSync(targetFile, 'utf8');
    } catch {
      return null;
    }
  });

  ipcMain.handle('aura:get-system-info', async () => {
    return {
      isWindowsExe: true,
      platform: process.platform,
      arch: os.arch(),
      osRelease: os.release(),
      hostname: os.hostname(),
      appVersion: app.getVersion(),
      electronVersion: process.versions.electron,
      musicDir: (() => {
        try {
          return app.getPath('music');
        } catch {
          return os.homedir();
        }
      })(),
    };
  });

  ipcMain.on('aura:update-playback', (_event, state) => {
    if (!state || typeof state !== 'object') return;
    lastPlaybackState = {
      title: String(state.title || 'AURA Hi RES Müzik Çalar'),
      artist: String(state.artist || 'Hi-Res Audio'),
      audioSpec: String(state.audioSpec || 'WASAPI · 32-Bit Float'),
      isPlaying: !!state.isPlaying,
    };
    updateTaskbarAndTray();
  });

  ipcMain.handle('aura:toggle-fullscreen', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });

  ipcMain.handle('aura:pick-video-files', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Video Dosyalarını Seçin (8K / 4K / Tüm Biçimler) — AURA',
      buttonLabel: 'Videoları Ekle',
      defaultPath: (() => {
        try {
          return app.getPath('videos');
        } catch {
          return os.homedir();
        }
      })(),
      filters: [
        {
          name: 'Tüm Video & Altyazı Dosyaları',
          extensions: [
            'mp4', 'm4v', 'mkv', 'webm', 'mov', 'avi', 'wmv', 'flv', 'f4v',
            'ts', 'm2ts', 'mts', 'mpg', 'mpeg', '3gp', '3g2', 'ogv', 'vob',
            'asf', 'divx', 'hevc', 'h265', 'av1', 'rmvb', 'srt', 'vtt', 'ass',
          ],
        },
        { name: 'Tüm Dosyalar', extensions: ['*'] },
      ],
      properties: ['openFile', 'multiSelections'],
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
      return { canceled: true, videos: [] };
    }
    const subtitleMap = new Map();
    const videoPaths = [];
    for (const fp of res.filePaths) {
      const ext = path.extname(fp).toLowerCase();
      if (SUBTITLE_EXTENSIONS.has(ext)) {
        try {
          const text = fs.readFileSync(fp, 'utf8');
          const key = normalizeSongKey(path.basename(fp));
          if (key && text.trim()) subtitleMap.set(key, { name: path.basename(fp), text });
        } catch {}
      } else if (VIDEO_EXTENSIONS.has(ext)) {
        videoPaths.push(fp);
      }
    }
    const videos = [];
    for (const vp of videoPaths) {
      try {
        // Also inspect sibling subtitles in the same folder
        const dir = path.dirname(vp);
        const baseKey = normalizeSongKey(path.basename(vp));
        for (const subExt of SUBTITLE_EXTENSIONS) {
          const cand = path.join(dir, `${path.basename(vp, path.extname(vp))}${subExt}`);
          if (fs.existsSync(cand) && !subtitleMap.has(baseKey)) {
            try {
              const text = fs.readFileSync(cand, 'utf8');
              if (text.trim()) subtitleMap.set(baseKey, { name: path.basename(cand), text });
            } catch {}
          }
        }
        videos.push(buildVideoRecordFromFile(vp, subtitleMap));
      } catch {}
    }
    return { canceled: false, videos };
  });

  ipcMain.handle('aura:pick-video-folder', async (_event, opts = {}) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Video Klasörünü Seçin — AURA 8K Video Oynatıcı',
      buttonLabel: 'Klasörü Tara',
      defaultPath: (() => {
        try {
          return app.getPath('videos');
        } catch {
          return os.homedir();
        }
      })(),
      properties: ['openDirectory', 'multiSelections'],
    });
    if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
      return { canceled: true, folderPaths: [], videos: [] };
    }
    const scanned = scanVideoFoldersRecursive(res.filePaths, opts.includeSubfolders !== false);
    return {
      canceled: false,
      folderPaths: res.filePaths,
      ...scanned,
    };
  });

  ipcMain.handle('aura:scan-default-videos', async (_event, opts = {}) => {
    const targets = [];
    for (const key of ['videos', 'downloads']) {
      try {
        const dir = app.getPath(key);
        if (dir && fs.existsSync(dir)) targets.push(dir);
      } catch {}
    }
    const scanned = scanVideoFoldersRecursive(targets, opts.includeSubfolders !== false);
    return {
      canceled: false,
      folderPaths: targets,
      ...scanned,
    };
  });

  ipcMain.handle('aura:save-video-library', async (_event, jsonStr) => {
    try {
      const targetFile = path.join(app.getPath('userData'), 'aurasub_videos.json');
      fs.writeFileSync(targetFile, typeof jsonStr === 'string' ? jsonStr : '[]', 'utf8');
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('aura:load-video-library', async () => {
    try {
      const targetFile = path.join(app.getPath('userData'), 'aurasub_videos.json');
      if (!fs.existsSync(targetFile)) return null;
      return fs.readFileSync(targetFile, 'utf8');
    } catch {
      return null;
    }
  });

  ipcMain.handle('aura:open-external-media', async (_event, filePath) => {
    try {
      if (!filePath || typeof filePath !== 'string') return false;
      const resolved = path.resolve(filePath);
      if (!fs.existsSync(resolved)) return false;
      const err = await shell.openPath(resolved);
      return !err;
    } catch {
      return false;
    }
  });

  ipcMain.handle('aura:inspect-video-audio', async (_event, filePath) => {
    if (!filePath || typeof filePath !== 'string') return {};
    return inspectVideoAudioHeader(path.resolve(filePath));
  });

  ipcMain.on('aura:get-media-base-url', (event) => {
    event.returnValue = localMediaServerOrigin
      ? `${localMediaServerOrigin}/media?t=${LOCAL_MEDIA_TOKEN}`
      : '';
  });

  ipcMain.handle('aura:win-audio-hardware', async (_event, forceRefresh = false) => {
    return await queryWindowsAudioHardware(!!forceRefresh);
  });

  ipcMain.handle('aura:win-audio-play', async (_event, payload = {}) => {
    if (process.platform !== 'win32' || !payload?.filePath) {
      return { ok: false, error: 'Unsupported platform or file path' };
    }
    const resolved = path.resolve(String(payload.filePath));
    if (!fs.existsSync(resolved)) {
      return { ok: false, error: 'File not found' };
    }
    const vol = typeof payload.volume === 'number' ? Math.max(0, Math.min(1, payload.volume)) : 0.85;
    sendWinAudioDaemonCommand(`LOAD|${vol.toFixed(3)}|${resolved}`);
    return { ok: true };
  });

  ipcMain.handle('aura:win-audio-pause', async () => {
    sendWinAudioDaemonCommand('PAUSE');
    return true;
  });

  ipcMain.handle('aura:win-audio-resume', async () => {
    sendWinAudioDaemonCommand('PLAY');
    return true;
  });

  ipcMain.handle('aura:win-audio-seek', async (_event, sec) => {
    const val = Number(sec);
    if (Number.isFinite(val) && val >= 0) {
      sendWinAudioDaemonCommand(`SEEK|${val.toFixed(3)}`);
    }
    return true;
  });

  ipcMain.handle('aura:win-audio-volume', async (_event, vol) => {
    const val = Number(vol);
    if (Number.isFinite(val)) {
      sendWinAudioDaemonCommand(`VOL|${Math.max(0, Math.min(1, val)).toFixed(3)}`);
    }
    return true;
  });

  ipcMain.handle('aura:win-audio-stop', async () => {
    sendWinAudioDaemonCommand('STOP');
    winAudioState.active = false;
    winAudioState.playing = false;
    winAudioState.paused = false;
    winAudioState.ended = false;
    winAudioState.pos = 0;
    return true;
  });

  ipcMain.handle('aura:win-audio-state', async () => {
    if (winAudioDaemon && winAudioState.active) {
      sendWinAudioDaemonCommand('STATUS');
    }
    return { ...winAudioState };
  });
}

// ============================================================================
// Windows WASAPI / MMDevice / Bluetooth Codec Auto-Detector (Zero Native Addons)
// ============================================================================
let winAudioHwCache = null;
let winAudioHwCacheTime = 0;
let winAudioHwInflight = null;

const WIN_AUDIO_HW_PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$code = @"
using System;
using System.Runtime.InteropServices;

public class AuraCoreAudio {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
  public class MMDeviceEnumerator {}

  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDeviceEnumerator {
    int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IMMDeviceCollection ppDevices);
    int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
  }

  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDeviceCollection {
    int GetCount(out int pcDevices);
    int Item(int nDevice, out IMMDevice ppDevice);
  }

  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IMMDevice {
    int Activate([MarshalAs(UnmanagedType.LPStruct)] Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    int OpenPropertyStore(int stgmAccess, out IntPtr ppProperties);
    int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
    int GetState(out int pdwState);
  }

  [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IAudioClient {
    int Initialize(int ShareMode, int StreamFlags, long hnsBufferDuration, long hnsPeriodicity, IntPtr pFormat, IntPtr AudioSessionGuid);
    int GetBufferSize(out uint pNumBufferFrames);
    int GetStreamLatency(out long phnsLatency);
    int GetCurrentPadding(out uint pNumPaddingFrames);
    int IsFormatSupported(int ShareMode, IntPtr pFormat, out IntPtr ppClosestMatch);
    int GetMixFormat(out IntPtr ppDeviceFormat);
  }

  public static void GetMixFormatInfo(IMMDevice dev, out int sampleRate, out int bits, out int channels, out bool isFloat) {
    sampleRate = 48000;
    bits = 32;
    channels = 2;
    isFloat = true;
    object obj = null;
    try {
      Guid iid = new Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2");
      int hr = dev.Activate(iid, 23, IntPtr.Zero, out obj);
      if (hr != 0 || obj == null) return;
      IAudioClient client = (IAudioClient)obj;
      IntPtr ptr = IntPtr.Zero;
      hr = client.GetMixFormat(out ptr);
      if (hr == 0 && ptr != IntPtr.Zero) {
        try {
          ushort tag = (ushort)Marshal.ReadInt16(ptr, 0);
          ushort ch = (ushort)Marshal.ReadInt16(ptr, 2);
          uint sr = (uint)Marshal.ReadInt32(ptr, 4);
          ushort wBits = (ushort)Marshal.ReadInt16(ptr, 14);
          if (ch > 0) channels = ch;
          if (sr >= 8000 && sr <= 768000) sampleRate = (int)sr;
          if (tag == 3) {
            isFloat = true;
            bits = wBits > 0 ? wBits : 32;
          } else if (tag == 1) {
            isFloat = false;
            bits = wBits > 0 ? wBits : 16;
          } else if (tag == 0xFFFE) {
            ushort validBits = (ushort)Marshal.ReadInt16(ptr, 18);
            bits = validBits > 0 ? validBits : (wBits > 0 ? wBits : 24);
            byte[] gBytes = new byte[16];
            Marshal.Copy(IntPtr.Add(ptr, 24), gBytes, 0, 16);
            Guid sub = new Guid(gBytes);
            Guid ieee = new Guid("00000003-0000-0010-8000-00AA00389B71");
            isFloat = (sub == ieee);
          }
        } finally {
          Marshal.FreeCoTaskMem(ptr);
        }
      }
    } catch {} finally {
      if (obj != null) try { Marshal.ReleaseComObject(obj); } catch {}
    }
  }
}
"@

Add-Type -TypeDefinition $code -Language CSharp

function Get-EndpointProps([string]$devId) {
  $guidMatch = [regex]::Match($devId, '\\.([^\\.]+)$')
  $leaf = if ($guidMatch.Success) { $guidMatch.Groups[1].Value } else { '' }
  $friendly = ''
  $adapter = ''
  $enumerator = ''
  if ($leaf) {
    $regPath = "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\MMDevices\\Audio\\Render\\$leaf\\Properties"
    if (Test-Path $regPath) {
      $p = Get-ItemProperty $regPath
      $desc = $p.'{a45c254e-df1c-4efd-8020-67d146a850e0},2'
      $iface = $p.'{b3f8fa53-0004-438e-9003-51a46e139bfc},6'
      $full = $p.'{a45c254e-df1c-4efd-8020-67d146a850e0},14'
      $enumProp = $p.'{b3f8fa53-0004-438e-9003-51a46e139bfc},2'
      if ($full) { $friendly = [string]$full }
      elseif ($desc -and $iface) { $friendly = "$desc ($iface)" }
      elseif ($desc) { $friendly = [string]$desc }
      if ($iface) { $adapter = [string]$iface }
      if ($enumProp) { $enumerator = [string]$enumProp }
    }
  }
  return @{ friendly = $friendly; adapter = $adapter; enumerator = $enumerator }
}

$enumerator = (New-Object AuraCoreAudio+MMDeviceEnumerator) -as [AuraCoreAudio+IMMDeviceEnumerator]
$defDev = $null
$defId = ''
if ($enumerator.GetDefaultAudioEndpoint(0, 0, [ref]$defDev) -eq 0 -and $defDev -ne $null) {
  $tmpId = ''
  [void]$defDev.GetId([ref]$tmpId)
  $defId = $tmpId
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($defDev) | Out-Null
}

$col = $null
[void]$enumerator.EnumAudioEndpoints(0, 1, [ref]$col)
$count = 0
if ($col -ne $null) { [void]$col.GetCount([ref]$count) }

$endpoints = @()
for ($i = 0; $i -lt $count; $i++) {
  $dev = $null
  [void]$col.Item($i, [ref]$dev)
  if ($dev -eq $null) { continue }
  $id = ''
  [void]$dev.GetId([ref]$id)
  $sr = 48000; $bits = 32; $ch = 2; $flt = $true
  [AuraCoreAudio]::GetMixFormatInfo($dev, [ref]$sr, [ref]$bits, [ref]$ch, [ref]$flt)
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($dev) | Out-Null

  $meta = Get-EndpointProps $id
  $name = $meta.friendly
  if (-not $name) { $name = "Windows Ses Çıkışı #$($i + 1)" }
  $combined = ("$name $($meta.adapter) $($meta.enumerator)").ToLowerInvariant()

  $isHandsFree = $combined.Contains('bthhfenum') -or $combined.Contains('hands-free') -or $combined.Contains('ag audio')
  $isBt = $combined.Contains('bthenum') -or $combined.Contains('btha2dp') -or $combined.Contains('bluetooth') -or $combined.Contains('a2dp') -or $combined.Contains('stereo') -or $isHandsFree -or $combined.Contains('buds') -or $combined.Contains('airpods')
  $isUsb = $combined.Contains('usbaudio') -or $combined.Contains('usb audio') -or $combined.Contains('dac') -or $combined.Contains('xmos') -or $combined.Contains('amanero') -or $combined.Contains('fiio') -or $combined.Contains('ifi')
  $isHdmi = $combined.Contains('hdmi') -or $combined.Contains('displayport') -or $combined.Contains('nvidia') -or $combined.Contains('amd high definition')
  $isHeadphones = (-not $isBt) -and ($combined.Contains('headphone') -or $combined.Contains('kulakl'))

  $bus = 'speaker'
  if ($isUsb) { $bus = 'usbdac' }
  elseif ($isBt) { $bus = 'bluetooth' }
  elseif ($isHeadphones) { $bus = 'headphones' }
  elseif ($isHdmi) { $bus = 'hdmi' }

  $endpoints += [PSCustomObject]@{
    id = $id
    name = $name
    busType = $bus
    sampleRate = $sr
    bitsPerSample = $bits
    isFloat = $flt
    channels = $ch
    isDefault = ($id -eq $defId)
    isHandsFree = $isHandsFree
  }
}

if ($col -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($col) | Out-Null }
[System.Runtime.InteropServices.Marshal]::ReleaseComObject($enumerator) | Out-Null

$defEp = $endpoints | Where-Object { $_.isDefault } | Select-Object -First 1
if (-not $defEp) { $defEp = $endpoints | Select-Object -First 1 }

$btCodec = ''
$btVerified = $false
$btBitrate = ''
$btTarget = $endpoints | Where-Object { $_.busType -eq 'bluetooth' -and -not $_.isHandsFree -and $_.isDefault } | Select-Object -First 1
if (-not $btTarget) {
  $btTarget = $endpoints | Where-Object { $_.busType -eq 'bluetooth' -and -not $_.isHandsFree } | Select-Object -First 1
}

if ($btTarget) {
  $altDriver = Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\BthA2dpLdac\\Parameters' 2>$null
  $bthA2dp = Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\BthA2dp\\Parameters' 2>$null
  $altApp = Get-ItemProperty 'HKCU:\\Software\\AlternativeA2DP' 2>$null
  $aptxSvc = Get-Service -Name '*aptx*','*BthA2dpLdac*' 2>$null | Where-Object { $_.Status -eq 'Running' }
  $devUpper = $btTarget.name.ToUpperInvariant()

  if ($altDriver -or ($aptxSvc | Where-Object { $_.Name -match 'Ldac' })) {
    $btCodec = 'LDAC'
    $btVerified = $true
    $btBitrate = if ($btTarget.sampleRate -ge 96000) { '990 kbps · 96 kHz' } else { '660/990 kbps' }
  } elseif ($bthA2dp -and ($bthA2dp.AptxHdEnable -eq 1 -or $bthA2dp.AptXHDEnabled -eq 1)) {
    $btCodec = 'aptX HD'
    $btVerified = $true
    $btBitrate = '576 kbps'
  } elseif (($bthA2dp -and ($bthA2dp.AptxEnable -eq 1 -or $bthA2dp.AptXEnabled -eq 1)) -or ($aptxSvc | Where-Object { $_.Name -match 'aptx' })) {
    $btCodec = 'aptX'
    $btVerified = $true
    $btBitrate = '352 kbps'
  } else {
    $aacPref = if ($bthA2dp -and $null -ne $bthA2dp.BluetoothAacEnable) { [int]$bthA2dp.BluetoothAacEnable } else { 1 }
    if ($devUpper.Contains('LDAC') -and $btTarget.sampleRate -ge 88200) {
      $btCodec = 'LDAC'
      $btVerified = $true
      $btBitrate = '990 kbps'
    } elseif ($aacPref -ne 0) {
      $btCodec = 'AAC'
      $btVerified = $true
      $btBitrate = '256–320 kbps · Windows BthA2dp'
    } else {
      $btCodec = 'SBC'
      $btVerified = $true
      $btBitrate = '328 kbps · Windows BthA2dp'
    }
  }
} elseif ($defEp -and $defEp.isHandsFree) {
  $btCodec = 'HFP Hands-Free (Mono)'
  $btVerified = $true
  $btBitrate = 'Ses kalitesi için Stereo A2DP çıkışını seçin'
}

$outObj = [PSCustomObject]@{
  defaultDeviceId = if ($defEp) { $defEp.id } else { '' }
  defaultDeviceName = if ($defEp) { $defEp.name } else { 'Windows WASAPI Varsayılan' }
  defaultSampleRate = if ($defEp) { $defEp.sampleRate } else { 48000 }
  defaultBitsPerSample = if ($defEp) { $defEp.bitsPerSample } else { 32 }
  defaultIsFloat = if ($defEp) { $defEp.isFloat } else { $true }
  defaultChannels = if ($defEp) { $defEp.channels } else { 2 }
  defaultBusType = if ($defEp) { $defEp.busType } else { 'speaker' }
  isHandsFree = if ($defEp) { $defEp.isHandsFree } else { $false }
  btDeviceName = if ($btTarget) { $btTarget.name } else { '' }
  btSampleRate = if ($btTarget) { $btTarget.sampleRate } else { 0 }
  btBitsPerSample = if ($btTarget) { $btTarget.bitsPerSample } else { 0 }
  btCodecName = $btCodec
  btCodecVerified = $btVerified
  btBitrateLabel = $btBitrate
  endpoints = $endpoints
}
$outObj | ConvertTo-Json -Depth 4 -Compress
`;

function queryWindowsAudioHardware(forceRefresh = false) {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  const now = Date.now();
  if (!forceRefresh && winAudioHwCache && now - winAudioHwCacheTime < 2200) {
    return Promise.resolve(winAudioHwCache);
  }
  if (winAudioHwInflight) {
    return winAudioHwInflight;
  }

  const encoded = Buffer.from(WIN_AUDIO_HW_PS_SCRIPT, 'utf16le').toString('base64');
  winAudioHwInflight = new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { timeout: 6500, windowsHide: true, maxBuffer: 1024 * 1024 },
      (err, stdout) => {
        winAudioHwInflight = null;
        if (!err && stdout) {
          try {
            const trimmed = stdout.trim();
            const jsonStart = trimmed.indexOf('{');
            if (jsonStart >= 0) {
              const parsed = JSON.parse(trimmed.slice(jsonStart));
              winAudioHwCache = parsed;
              winAudioHwCacheTime = Date.now();
              resolve(parsed);
              return;
            }
          } catch {}
        }
        resolve(winAudioHwCache);
      }
    );
  });
  return winAudioHwInflight;
}

// ============================================================================
// Persistent Windows Native Media Foundation Audio Daemon (WinRT MediaPlayer Fallback)
// ============================================================================
let winAudioDaemon = null;
const winAudioState = {
  active: false,
  playing: false,
  paused: false,
  pos: 0,
  dur: 0,
  ended: false,
  error: '',
};

const WIN_AUDIO_DAEMON_PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$useWinRt = $false
$player = $null
try {
  [Windows.Media.Playback.MediaPlayer, Windows.Media, ContentType = WindowsRuntime] | Out-Null
  [Windows.Media.Core.MediaSource, Windows.Media, ContentType = WindowsRuntime] | Out-Null
  $player = New-Object Windows.Media.Playback.MediaPlayer
  $player.AutoPlay = $false
  $useWinRt = $true
} catch {
  try {
    Add-Type -AssemblyName PresentationCore
    $player = New-Object System.Windows.Media.MediaPlayer
    $useWinRt = $false
  } catch {
    $player = $null
  }
}

$active = $false
$endedFlag = $false
$lastError = ''

if ($useWinRt -and $player -ne $null) {
  Register-ObjectEvent -InputObject $player -EventName MediaEnded -Action { $script:endedFlag = $true } | Out-Null
  Register-ObjectEvent -InputObject $player -EventName MediaFailed -Action { $script:lastError = 'MediaFailed' } | Out-Null
}

function Emit-State {
  $playing = $false
  $paused = $false
  $pos = 0.0
  $dur = 0.0
  if ($player -ne $null -and $script:active) {
    if ($useWinRt) {
      $sess = $player.PlaybackSession
      if ($sess -ne $null) {
        $st = [string]$sess.PlaybackState
        $playing = ($st -eq 'Playing' -or $st -eq 'Buffering' -or $st -eq 'Opening')
        $paused = ($st -eq 'Paused')
        $pos = [Math]::Max(0, $sess.Position.TotalSeconds)
        $dur = [Math]::Max(0, $sess.NaturalDuration.TotalSeconds)
      }
    } else {
      $pos = [Math]::Max(0, $player.Position.TotalSeconds)
      if ($player.NaturalDuration.HasTimeSpan) {
        $dur = [Math]::Max(0, $player.NaturalDuration.TimeSpan.TotalSeconds)
      }
      $playing = $script:wpfPlaying -and (-not $script:endedFlag)
      $paused = -not $playing
      if ($dur -gt 0.5 -and $pos -ge ($dur - 0.25) -and $playing) {
        $script:endedFlag = $true
        $playing = $false
      }
    }
  }
  $obj = [PSCustomObject]@{
    active = $script:active
    playing = $playing
    paused = $paused
    pos = [Math]::Round($pos, 3)
    dur = [Math]::Round($dur, 3)
    ended = $script:endedFlag
    error = $script:lastError
  }
  [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
}

$script:wpfPlaying = $false
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $parts = $line.Split('|', 3)
  $cmd = $parts[0]
  if ($cmd -eq 'QUIT') {
    if ($player -ne $null) {
      try { if ($useWinRt) { $player.Pause(); $player.Dispose() } else { $player.Stop(); $player.Close() } } catch {}
    }
    break
  } elseif ($cmd -eq 'LOAD' -and $parts.Length -ge 3) {
    $vol = 0.85
    [void][double]::TryParse($parts[1], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$vol)
    $pathStr = $parts[2]
    $script:endedFlag = $false
    $script:lastError = ''
    try {
      $uri = New-Object System.Uri($pathStr)
      if ($useWinRt) {
        $player.Volume = [Math]::Max(0.0, [Math]::Min(1.0, $vol))
        $src = [Windows.Media.Core.MediaSource]::CreateFromUri($uri)
        $player.Source = $src
        $player.Play()
      } else {
        $player.Volume = [Math]::Max(0.0, [Math]::Min(1.0, $vol))
        $player.Open($uri)
        $player.Play()
        $script:wpfPlaying = $true
      }
      $script:active = $true
    } catch {
      $script:lastError = $_.Exception.Message
      $script:active = $false
    }
    Emit-State
  } elseif ($cmd -eq 'PLAY') {
    if ($player -ne $null -and $script:active) {
      $script:endedFlag = $false
      $player.Play()
      $script:wpfPlaying = $true
    }
    Emit-State
  } elseif ($cmd -eq 'PAUSE') {
    if ($player -ne $null) {
      $player.Pause()
      $script:wpfPlaying = $false
    }
    Emit-State
  } elseif ($cmd -eq 'STOP') {
    if ($player -ne $null) {
      try {
        if ($useWinRt) { $player.Pause(); $player.Source = $null } else { $player.Stop() }
      } catch {}
    }
    $script:wpfPlaying = $false
    $script:active = $false
    $script:endedFlag = $false
    Emit-State
  } elseif ($cmd -eq 'SEEK' -and $parts.Length -ge 2) {
    $sec = 0.0
    [void][double]::TryParse($parts[1], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$sec)
    if ($player -ne $null -and $script:active) {
      $ts = [TimeSpan]::FromSeconds([Math]::Max(0.0, $sec))
      if ($useWinRt) { $player.PlaybackSession.Position = $ts } else { $player.Position = $ts }
      $script:endedFlag = $false
    }
    Emit-State
  } elseif ($cmd -eq 'VOL' -and $parts.Length -ge 2) {
    $vol = 0.85
    [void][double]::TryParse($parts[1], [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$vol)
    if ($player -ne $null) {
      $player.Volume = [Math]::Max(0.0, [Math]::Min(1.0, $vol))
    }
  } elseif ($cmd -eq 'STATUS') {
    Emit-State
  }
}
`;

function ensureWinAudioDaemon() {
  if (process.platform !== 'win32') return null;
  if (winAudioDaemon && !winAudioDaemon.killed) return winAudioDaemon;
  const encoded = Buffer.from(WIN_AUDIO_DAEMON_PS_SCRIPT, 'utf16le').toString('base64');
  const child = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-STA', '-EncodedCommand', encoded],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }
  );
  let buf = '';
  child.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl = buf.indexOf('\n');
    while (nl >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line.startsWith('{')) {
        try {
          const st = JSON.parse(line);
          winAudioState.active = !!st.active;
          winAudioState.playing = !!st.playing;
          winAudioState.paused = !!st.paused;
          winAudioState.pos = Number(st.pos) || 0;
          winAudioState.dur = Number(st.dur) || 0;
          winAudioState.ended = !!st.ended;
          winAudioState.error = typeof st.error === 'string' ? st.error : '';
        } catch {}
      }
      nl = buf.indexOf('\n');
    }
  });
  child.on('exit', () => {
    if (winAudioDaemon === child) winAudioDaemon = null;
  });
  winAudioDaemon = child;
  return child;
}

function sendWinAudioDaemonCommand(cmd) {
  const proc = ensureWinAudioDaemon();
  if (!proc || !proc.stdin || proc.stdin.destroyed) return;
  try {
    proc.stdin.write(`${cmd}\n`, 'utf8');
  } catch {}
}

function stopWinAudioDaemon() {
  if (!winAudioDaemon) return;
  try {
    winAudioDaemon.stdin.write('QUIT\n', 'utf8');
  } catch {}
  try {
    winAudioDaemon.kill();
  } catch {}
  winAudioDaemon = null;
}

// ============================================================================
// Ephemeral Loopback HTTP Server (Rock-solid Range Streaming for Audio & Video)
// ============================================================================
const LOCAL_MEDIA_TOKEN = crypto.randomBytes(16).toString('hex');
let localMediaHttpServer = null;
let localMediaServerOrigin = '';

function startLocalMediaHttpServer() {
  if (localMediaHttpServer) return Promise.resolve(localMediaServerOrigin);
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const writeCors = () => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
        res.setHeader(
          'Access-Control-Expose-Headers',
          'Content-Length, Content-Range, Accept-Ranges, Content-Type'
        );
      };
      writeCors();
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }
      try {
        const parsed = new URL(req.url || '/', 'http://127.0.0.1');
        if (parsed.pathname !== '/media' || parsed.searchParams.get('t') !== LOCAL_MEDIA_TOKEN) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const rawPath = parsed.searchParams.get('p') || '';
        const resolved = path.resolve(rawPath);
        const ext = path.extname(resolved).toLowerCase();
        if (!AUDIO_EXTENSIONS.has(ext) && !VIDEO_EXTENSIONS.has(ext)) {
          res.writeHead(403);
          res.end('Unsupported extension');
          return;
        }
        const stat = await fs.promises.stat(resolved);
        if (!stat.isFile()) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const totalSize = stat.size;
        const mimeType = MIME_MAP[ext] || 'application/octet-stream';
        const isHead = req.method === 'HEAD';
        const rangeHeader = req.headers.range;

        if (totalSize === 0) {
          res.writeHead(200, {
            'Content-Type': mimeType,
            'Content-Length': '0',
            'Accept-Ranges': 'bytes',
          });
          res.end();
          return;
        }

        if (rangeHeader) {
          const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
          if (match) {
            let start = match[1] ? parseInt(match[1], 10) : 0;
            let end = match[2] ? parseInt(match[2], 10) : totalSize - 1;
            if (!match[1] && match[2]) {
              const suffixLen = parseInt(match[2], 10);
              start = Math.max(0, totalSize - suffixLen);
              end = totalSize - 1;
            }
            start = Math.max(0, Math.min(start, totalSize - 1));
            end = Math.max(start, Math.min(end, totalSize - 1));
            const chunkSize = end - start + 1;
            res.writeHead(206, {
              'Content-Type': mimeType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
            });
            if (isHead) {
              res.end();
              return;
            }
            const stream = fs.createReadStream(resolved, {
              start,
              end,
              highWaterMark: VIDEO_EXTENSIONS.has(ext) ? 512 * 1024 : 128 * 1024,
            });
            req.on('close', () => stream.destroy());
            stream.on('error', () => {
              if (!res.headersSent) res.writeHead(500);
              res.end();
            });
            stream.pipe(res);
            return;
          }
        }

        res.writeHead(200, {
          'Content-Type': mimeType,
          'Content-Length': String(totalSize),
          'Accept-Ranges': 'bytes',
        });
        if (isHead) {
          res.end();
          return;
        }
        const fullStream = fs.createReadStream(resolved, {
          highWaterMark: VIDEO_EXTENSIONS.has(ext) ? 512 * 1024 : 128 * 1024,
        });
        req.on('close', () => fullStream.destroy());
        fullStream.on('error', () => {
          if (!res.headersSent) res.writeHead(500);
          res.end();
        });
        fullStream.pipe(res);
      } catch {
        if (!res.headersSent) res.writeHead(404);
        res.end();
      }
    });

    server.on('error', () => {
      resolve('');
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        localMediaHttpServer = server;
        localMediaServerOrigin = `http://127.0.0.1:${addr.port}`;
      }
      resolve(localMediaServerOrigin);
    });
  });
}

// ============================================================================
// Protocols: app:// (SPA + same-origin media) and auramedia:// (Range Audio Streaming)
// ============================================================================
const MEDIA_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
};

function createFileRangeWebStream(filePath, start, end, signal, isVideo = false) {
  const CHUNK_SIZE = isVideo ? 2 * 1024 * 1024 : 256 * 1024;
  let fileHandle = null;
  let position = start;
  let closed = false;

  const closeHandle = async () => {
    if (closed) return;
    closed = true;
    if (fileHandle) {
      const h = fileHandle;
      fileHandle = null;
      try {
        await h.close();
      } catch {}
    }
  };

  if (signal) {
    if (signal.aborted) {
      return new ReadableStream({
        start(controller) {
          controller.close();
        },
      });
    }
    signal.addEventListener('abort', () => {
      closeHandle();
    }, { once: true });
  }

  return new ReadableStream({
    async start() {
      fileHandle = await fs.promises.open(filePath, 'r');
    },
    async pull(controller) {
      if (closed || !fileHandle || signal?.aborted) {
        await closeHandle();
        try {
          controller.close();
        } catch {}
        return;
      }
      const remaining = end - position + 1;
      if (remaining <= 0) {
        await closeHandle();
        try {
          controller.close();
        } catch {}
        return;
      }
      const toRead = Math.min(CHUNK_SIZE, remaining);
      const buffer = Buffer.allocUnsafe(toRead);
      try {
        const res = await fileHandle.read(buffer, 0, toRead, position);
        if (!res || res.bytesRead <= 0) {
          await closeHandle();
          try {
            controller.close();
          } catch {}
          return;
        }
        position += res.bytesRead;
        const slice =
          res.bytesRead === toRead
            ? buffer
            : buffer.subarray(0, res.bytesRead);
        controller.enqueue(new Uint8Array(slice));
        if (position > end) {
          await closeHandle();
          try {
            controller.close();
          } catch {}
        }
      } catch (err) {
        await closeHandle();
        try {
          controller.error(err);
        } catch {}
      }
    },
    async cancel() {
      await closeHandle();
    },
  });
}

async function serveLocalAudioFile(rawPath, request) {
  try {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: MEDIA_CORS_HEADERS });
    }
    if (!rawPath) {
      return new Response('Missing file path', { status: 400, headers: MEDIA_CORS_HEADERS });
    }

    const resolved = path.resolve(rawPath);
    const ext = path.extname(resolved).toLowerCase();
    const isAudio = AUDIO_EXTENSIONS.has(ext);
    const isVideo = VIDEO_EXTENSIONS.has(ext);
    if (!isAudio && !isVideo) {
      return new Response('Unsupported media extension', { status: 403, headers: MEDIA_CORS_HEADERS });
    }

    const stat = await fs.promises.stat(resolved);
    if (!stat.isFile()) {
      return new Response('Not a regular file', { status: 404, headers: MEDIA_CORS_HEADERS });
    }

    const totalSize = stat.size;
    const mimeType = MIME_MAP[ext] || 'application/octet-stream';
    const rangeHeader = request.headers.get('range');
    const isHead = request.method === 'HEAD';

    if (totalSize === 0) {
      return new Response(isHead ? null : new Uint8Array(0), {
        status: 200,
        headers: {
          ...MEDIA_CORS_HEADERS,
          'Content-Type': mimeType,
          'Content-Length': '0',
          'Accept-Ranges': 'bytes',
        },
      });
    }

    if (rangeHeader) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      if (match) {
        let start = match[1] ? parseInt(match[1], 10) : 0;
        let end = match[2] ? parseInt(match[2], 10) : totalSize - 1;
        if (!match[1] && match[2]) {
          const suffixLen = parseInt(match[2], 10);
          start = Math.max(0, totalSize - suffixLen);
          end = totalSize - 1;
        }
        start = Math.max(0, Math.min(start, totalSize - 1));
        end = Math.max(start, Math.min(end, totalSize - 1));
        const chunkSize = end - start + 1;

        const body = isHead
          ? null
          : createFileRangeWebStream(resolved, start, end, request.signal, isVideo);

        return new Response(body, {
          status: 206,
          headers: {
            ...MEDIA_CORS_HEADERS,
            'Content-Type': mimeType,
            'Content-Length': String(chunkSize),
            'Content-Range': `bytes ${start}-${end}/${totalSize}`,
            'Accept-Ranges': 'bytes',
          },
        });
      }
    }

    const body = isHead
      ? null
      : createFileRangeWebStream(resolved, 0, totalSize - 1, request.signal, isVideo);

    return new Response(body, {
      status: 200,
      headers: {
        ...MEDIA_CORS_HEADERS,
        'Content-Type': mimeType,
        'Content-Length': String(totalSize),
        'Accept-Ranges': 'bytes',
      },
    });
  } catch (err) {
    return new Response(`Media read error: ${err?.message || 'Not found'}`, {
      status: 404,
      headers: MEDIA_CORS_HEADERS,
    });
  }
}

function registerProtocols() {
  protocol.handle('app', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      if (reqUrl.pathname === '/__local_media__') {
        const rawParam = reqUrl.searchParams.get('p');
        return await serveLocalAudioFile(rawParam, request);
      }

      let relPath = decodeURIComponent(reqUrl.pathname || '/');
      if (relPath === '/' || relPath === '') relPath = '/index.html';

      let resolved = path.resolve(DIST_ROOT, '.' + relPath);
      if (!resolved.startsWith(DIST_ROOT)) {
        return new Response('Forbidden', { status: 403 });
      }
      if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
        resolved = path.join(DIST_ROOT, 'index.html');
      }

      const ext = path.extname(resolved).toLowerCase();
      const data = fs.readFileSync(resolved);
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': MIME_MAP[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        },
      });
    } catch (err) {
      return new Response(`Asset read error: ${err?.message || 'Unknown'}`, { status: 500 });
    }
  });

  protocol.handle('auramedia', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      const rawParam = reqUrl.searchParams.get('p');
      const rawPath = rawParam || decodeURIComponent(reqUrl.pathname || '').replace(/^\/+/, '');
      return await serveLocalAudioFile(rawPath, request);
    } catch (err) {
      return new Response(`Media read error: ${err?.message || 'Not found'}`, {
        status: 404,
        headers: MEDIA_CORS_HEADERS,
      });
    }
  });
}

function createWindow() {
  const iconPath = getAppIconPath();
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 920,
    minHeight: 640,
    backgroundColor: '#111113',
    title: 'AURA Hi RES Müzik Çalar',
    autoHideMenuBar: true,
    icon: iconPath || undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.webContents.setAudioMuted(false);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  if (process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadURL('app://aura-player/index.html');
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.webContents?.setAudioMuted(false);
    updateTaskbarAndTray();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const iconPath = getAppIconPath();
  if (!iconPath) return;
  try {
    const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    });
    updateTaskbarAndTray();
  } catch {}
}

function registerGlobalMediaKeys() {
  const keys = [
    ['MediaPlayPause', 'toggle'],
    ['MediaNextTrack', 'next'],
    ['MediaPreviousTrack', 'prev'],
    ['MediaStop', 'pause'],
  ];
  for (const [accel, cmd] of keys) {
    try {
      globalShortcut.register(accel, () => sendMediaCommand(cmd));
    } catch {}
  }
}

if (gotSingleInstanceLock) {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const ses = session.defaultSession;
      if (ses) {
        const allowedPerms = new Set([
          'media',
          'audioCapture',
          'speaker-selection',
          'notifications',
        ]);
        ses.setPermissionCheckHandler((_wc, permission) => allowedPerms.has(permission));
        ses.setPermissionRequestHandler((_wc, permission, callback) => {
          callback(allowedPerms.has(permission));
        });
      }
    } catch {}

    await startLocalMediaHttpServer();
    registerProtocols();
    registerIpcHandlers();
    createWindow();
    createTray();
    registerGlobalMediaKeys();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    stopWinAudioDaemon();
    if (localMediaHttpServer) {
      try {
        localMediaHttpServer.close();
      } catch {}
      localMediaHttpServer = null;
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
