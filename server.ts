import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const distPath = path.join(__dirname, 'dist');

// Enable CORS & proper MIME types for PWA manifest / PWABuilder / TWA validation
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.path.endsWith('.webmanifest')) {
    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  } else if (req.path.endsWith('assetlinks.json')) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
  }
  next();
});

// Serve static assets from Vite build (allow .well-known dotfiles)
app.use(express.static(distPath, { dotfiles: 'allow' }));

// Privacy policy shortcut for Google Play Console
app.get('/privacy', (req, res) => {
  res.sendFile(path.join(distPath, 'privacy.html'));
});

// SPA fallback for all routes
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Production server running on http://0.0.0.0:${PORT}`);
});
