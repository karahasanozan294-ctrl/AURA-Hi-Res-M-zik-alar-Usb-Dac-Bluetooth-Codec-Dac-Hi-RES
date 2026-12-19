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

const resolveBaseUrl = (req: express.Request) => {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const host = req.get('x-forwarded-host') || req.get('host');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  return host
    ? `${proto}://${host}`
    : 'https://ais-pre-p2mj6ujiauv62ctqrhicfj-978613712952.europe-west2.run.app';
};

// Search Engine Discovery endpoints (placed before static middleware so APP_URL/host stays dynamic)
app.get('/robots.txt', (req, res) => {
  const baseUrl = resolveBaseUrl(req);
  res.type('text/plain; charset=utf-8').send(
    `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = resolveBaseUrl(req);
  res.type('application/xml; charset=utf-8').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url>\n    <loc>${baseUrl}/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n` +
      `  <url>\n    <loc>${baseUrl}/privacy.html</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.4</priority>\n  </url>\n` +
      `</urlset>\n`
  );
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
