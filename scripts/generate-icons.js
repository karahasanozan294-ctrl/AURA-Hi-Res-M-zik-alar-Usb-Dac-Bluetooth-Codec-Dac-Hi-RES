import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const publicDir = path.resolve('public');
const sourceArt = path.resolve('src/assets/images/aura_melody_icon_1796455036163.jpg');

if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

if (!fs.existsSync(sourceArt)) {
  console.error('Source melody artwork missing at:', sourceArt);
  process.exit(1);
}

try {
  execFileSync('convert', ['-version'], { stdio: 'ignore' });
  const tmpSoft = path.join(publicDir, '.tmp_aura_center_soft.png');

  execFileSync('convert', [
    sourceArt,
    '-crop', '620x620+202+202', '+repage',
    '-resize', '420x420',
    '(', '-size', '420x420', 'xc:black', '-fill', 'white', '-draw', 'circle 210,210 210,12', '-blur', '0x16', ')',
    '-alpha', 'off', '-compose', 'CopyOpacity', '-composite',
    tmpSoft,
  ]);

  execFileSync('convert', [
    '-size', '512x512', 'xc:#111113',
    tmpSoft, '-gravity', 'center', '-compose', 'Over', '-composite',
    '-strip', path.join(publicDir, 'pwa-maskable-512x512.png'),
  ]);

  execFileSync('convert', [
    sourceArt,
    '-crop', '676x676+174+174', '+repage',
    '-resize', '512x512',
    '(', '-size', '512x512', 'xc:none', '-fill', 'white', '-draw', 'roundrectangle 0,0 511,511 108,108', ')',
    '-alpha', 'off', '-compose', 'CopyOpacity', '-composite',
    '-strip', path.join(publicDir, 'pwa-512x512.png'),
  ]);

  execFileSync('convert', [
    path.join(publicDir, 'pwa-512x512.png'),
    '-filter', 'Lanczos', '-resize', '192x192',
    '-strip', path.join(publicDir, 'pwa-192x192.png'),
  ]);

  execFileSync('convert', [
    sourceArt,
    '-crop', '660x660+182+182', '+repage',
    '-resize', '180x180',
    '-background', '#111113', '-alpha', 'remove', '-alpha', 'off',
    '-strip', path.join(publicDir, 'apple-touch-icon.png'),
  ]);

  if (fs.existsSync(tmpSoft)) fs.unlinkSync(tmpSoft);
  console.log('Melody app icons generated successfully in /public');
} catch {
  const required = ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png'];
  const allExist = required.every((f) => fs.existsSync(path.join(publicDir, f)));
  if (allExist) {
    console.log('Pre-rendered melody icons already present in /public.');
  } else {
    console.error('ImageMagick (convert) not available and melody icons missing.');
    process.exit(1);
  }
}
