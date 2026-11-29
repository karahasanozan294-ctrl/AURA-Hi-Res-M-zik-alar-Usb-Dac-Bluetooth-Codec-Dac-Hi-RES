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
  shell,
} = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Readable } = require('stream');
const zlib = require('zlib');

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
  '.mp4': 'audio/mp4',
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
}

// ============================================================================
// Protocols: app:// (SPA assets) and auramedia:// (Range Audio Streaming)
// ============================================================================
function registerProtocols() {
  protocol.handle('app', async (request) => {
    try {
      const reqUrl = new URL(request.url);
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
      if (!rawPath) {
        return new Response('Missing file path', { status: 400 });
      }

      const resolved = path.resolve(rawPath);
      const ext = path.extname(resolved).toLowerCase();
      if (!AUDIO_EXTENSIONS.has(ext)) {
        return new Response('Unsupported audio extension', { status: 403 });
      }

      const stat = fs.statSync(resolved);
      if (!stat.isFile()) {
        return new Response('Not a regular file', { status: 404 });
      }

      const totalSize = stat.size;
      const mimeType = MIME_MAP[ext] || 'application/octet-stream';
      const rangeHeader = request.headers.get('range');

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
          const nodeStream = fs.createReadStream(resolved, { start, end });
          const webStream = Readable.toWeb(nodeStream);

          return new Response(webStream, {
            status: 206,
            headers: {
              'Content-Type': mimeType,
              'Content-Length': String(chunkSize),
              'Content-Range': `bytes ${start}-${end}/${totalSize}`,
              'Accept-Ranges': 'bytes',
            },
          });
        }
      }

      const nodeStream = fs.createReadStream(resolved);
      const webStream = Readable.toWeb(nodeStream);
      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(totalSize),
          'Accept-Ranges': 'bytes',
        },
      });
    } catch (err) {
      return new Response(`Media read error: ${err?.message || 'Not found'}`, { status: 404 });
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
    },
  });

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

  app.whenReady().then(() => {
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
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
