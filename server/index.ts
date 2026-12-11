import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { initDatabase } from './database';
import { seedDatabaseIfEmpty } from './seedData';
import { masterDataRouter } from './routes/masterData';
import { productsRouter } from './routes/products';
import { ordersRouter } from './routes/orders';
import { purchasesRouter } from './routes/purchases';
import { analyticsRouter } from './routes/analytics';
import { scanRouter } from './scanRelay';
import { startScanServer } from './httpsScanServer';

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Initialize DB schema & seed default demo dataset
initDatabase();
seedDatabaseIfEmpty();

// Mount API Routers
app.use('/api', masterDataRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/purchase-orders', purchasesRouter);
app.use('/api/analytics', analyticsRouter);
// Barcode relay: the cashier subscribes over SSE, the phone POSTs here.
app.use('/api', scanRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    system: 'Nexus AI Inventory & POS Engine (100% Offline)'
  });
});

/* ------------------------------------------------------------------ *
 * Serve the production build (dist/) so the ENTIRE app runs from this
 * single process - no Vite dev server needed.  This is what makes the
 * offline presentation possible: `npm run build` once, then `npm start`
 * serves both the API and the UI from http://localhost:3001.
 *
 * Registered AFTER the API routers so /api/* never falls through to
 * index.html, and it no-ops gracefully when dist/ hasn't been built yet.
 * ------------------------------------------------------------------ */
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  // Hashed assets (js/css/woff2) are immutable - cache forever.
  app.use('/assets', express.static(DIST_DIR + '/assets', { immutable: true, maxAge: '1y' }));
  // Everything else (fonts, index.html) - short cache so updates show up.
  app.use(express.static(DIST_DIR, { maxAge: '1h', index: 'index.html' }));

  // SPA fallback: any non-API GET returns the built shell.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  console.warn('[warn] dist/ not found - run `npm run build` to serve the UI from this process.');
}

// Start the HTTPS phone-scan listener alongside the desktop app.  It shares the
// same process and DB; a failure here (port busy, no cert) must not take the
// desktop app down, which is why it is started separately from app.listen.
startScanServer().catch(err => {
  console.error('[scan] HTTPS scan server failed to start:', err?.message || err);
});

app.listen(PORT, () => {
  console.log(`Nexus AI Backend Server listening on http://localhost:${PORT}`);
  console.log(
    fs.existsSync(DIST_DIR)
      ? `Serving built UI from dist/ - open http://localhost:${PORT} (single process, offline-ready)`
      : `API only - run \`npm run dev\` for the Vite dev server`
  );
});
