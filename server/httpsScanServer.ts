import express from 'express';
import cors from 'cors';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { ensureCertificate, getLanIPv4 } from './generateCert';
import { scanRouter } from './scanRelay';

/**
 * HTTPS sidecar for the phone scanner.
 *
 * The main app stays on :3001 (plain HTTP, localhost only) so nothing about the
 * desktop experience changes.  This server exists for one reason: mobile
 * browsers only grant camera access on a secure context, and on a LAN the only
 * secure context you can create offline is HTTPS with a self-signed cert.
 *
 * It serves the SAME built `dist/` and the SAME `/api/scan*` routes, so the
 * phone posts a barcode to this port and the desktop receives it over SSE on
 * :3001.  One process, two listeners.
 */

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const SCAN_PORT = Number(process.env.SCAN_PORT || 3443);

export async function startScanServer() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // Scan API (resolve + SSE + status) is shared with the desktop router.
  app.use('/api', scanRouter);
  app.get('/api/health', (req, res) => {
    res.json({ status: 'online', mode: 'phone-scan-https', port: SCAN_PORT });
  });

  const scanHtml = path.join(DIST_DIR, 'scan.html');
  if (!fs.existsSync(scanHtml)) {
    console.warn('[scan] dist/scan.html not found - run `npm run build` before the demo.');
  }

  // Hashed assets are shared with the desktop build.
  app.use('/assets', express.static(path.join(DIST_DIR, 'assets'), { immutable: true, maxAge: '1y' }));
  // index:false is load-bearing: without it express.static serves
  // dist/index.html at "/" before the scan-page route ever runs, and the phone
  // would load the admin app.
  app.use(express.static(DIST_DIR, { maxAge: '1h', index: false }));

  // Root of this port is ALWAYS the phone scanner, never the admin app.
  app.get(['/', '/scan', '/scan.html'], (req, res) => {
    if (fs.existsSync(scanHtml)) res.sendFile(scanHtml);
    else res.status(503).send('Scan page not built yet. Run: npm run build');
  });

  // A tablet can run the full cashier UI from this HTTPS origin and use its
  // OWN camera.  Only /cashier is exposed here - the admin app stays on :3001.
  app.get(['/cashier', '/cashier/'], (req, res) => {
    const indexHtml = path.join(DIST_DIR, 'index.html');
    if (fs.existsSync(indexHtml)) res.sendFile(indexHtml);
    else res.status(503).send('UI not built yet. Run: npm run build');
  });

  // SPA fallback for this origin only.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    if (fs.existsSync(scanHtml)) res.sendFile(scanHtml);
    else next();
  });

  let bundle;
  try {
    bundle = await ensureCertificate();
  } catch (err: any) {
    console.error('[scan] Could not create the self-signed certificate:', err.message);
    return null;
  }

  const server = https.createServer({ key: bundle.key, cert: bundle.cert }, app);

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[scan] Port ${SCAN_PORT} is already in use - phone scanning may already be running.`);
    } else {
      console.error('[scan] HTTPS server error:', err.message);
    }
  });

  server.listen(SCAN_PORT, '0.0.0.0', () => {
    const ips = getLanIPv4();
    console.log('');
    console.log('  📱 PHONE SCANNER (open this on the Android device)');
    console.log(`     https://localhost:${SCAN_PORT}/`);
    ips.forEach(ip => console.log(`     https://${ip}:${SCAN_PORT}/   <-- use this on the phone`));
    console.log('     Self-signed cert: tap Advanced -> Proceed once.');
    if (ips.length === 0) {
      console.log('     ⚠ No LAN IPv4 detected. Connect to Wi-Fi or start a phone hotspot.');
    }
    console.log('');
  });

  return server;
}
