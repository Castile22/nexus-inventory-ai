import { Router, Request, Response } from 'express';
import { db } from './database';

/**
 * Scan relay.
 *
 * The phone cannot talk to the desktop directly, so this module is the wire:
 *
 *   phone  --POST /api/scan-->  server  --SSE /api/scan/stream-->  cashier
 *
 * Everything is in-memory and local.  No cloud, no websocket library, no
 * polling - a barcode is resolved against SQLite and pushed to every open
 * cashier tab in the same tick.
 */

type Role = 'cashier' | 'phone' | 'unknown';

interface Client {
  res: Response;
  role: Role;
  since: number;
}

const clients = new Set<Client>();
let heartbeat: ReturnType<typeof setInterval> | null = null;

/**
 * A phone camera sees the same barcode in 10+ frames per second while the
 * label is in view.  Fifteen hundred milliseconds is long enough to collapse
 * that burst and short enough that a deliberate re-scan of a second unit still
 * registers.
 */
const DEBOUNCE_MS = 1500;
const lastByCode = new Map<string, number>();

export interface ScanPayload {
  id: string;
  code: string;
  found: boolean;
  productId: string | null;
  productName: string | null;
  sku: string | null;
  variantId: string | null;
  variantName: string | null;
  price: number | null;
  stock: number | null;
  at: string;
  source: string;
}

export interface ResolvedScan {
  product: any | null;
  variant: any | null;
}

/** Resolve a barcode (or SKU) to a product, falling back to a variant barcode. */
export function resolveBarcode(rawCode: string): ResolvedScan {
  const code = String(rawCode || '').trim();
  if (!code) return { product: null, variant: null };

  const product = db
    .prepare(
      `SELECT * FROM products
        WHERE is_active = 1
          AND (barcode = ? OR sku COLLATE NOCASE = ?)
        LIMIT 1`
    )
    .get(code, code) as any;

  if (product) return { product, variant: null };

  const variant = db
    .prepare('SELECT * FROM product_variants WHERE barcode = ? LIMIT 1')
    .get(code) as any;

  if (variant) {
    const parent = db.prepare('SELECT * FROM products WHERE id = ?').get(variant.product_id) as any;
    if (parent) return { product: parent, variant };
  }

  return { product: null, variant: null };
}

function countRoles() {
  let phones = 0;
  let cashiers = 0;
  clients.forEach(c => {
    if (c.role === 'phone') phones++;
    else if (c.role === 'cashier') cashiers++;
  });
  return { phones, cashiers, total: clients.size };
}

function broadcast(event: string, data: unknown) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(c => {
    try {
      c.res.write(frame);
    } catch {
      clients.delete(c);
    }
  });
}

function broadcastStatus() {
  broadcast('status', { ...countRoles(), at: new Date().toISOString() });
}

function ensureHeartbeat() {
  if (heartbeat) return;
  // Comment frames keep proxies and phone radio state from dropping idle
  // connections without firing a scan event.
  heartbeat = setInterval(() => {
    clients.forEach(c => {
      try {
        c.res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clients.delete(c);
      }
    });
    if (clients.size === 0 && heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
  }, 20000);
  // Never keep the process alive just for the heartbeat.
  if (typeof heartbeat.unref === 'function') heartbeat.unref();
}

export function buildScanPayload(code: string, source: string): ScanPayload {
  const { product, variant } = resolveBarcode(code);
  return {
    id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    code,
    found: !!product,
    productId: product?.id ?? null,
    productName: product?.name ?? null,
    sku: product?.sku ?? null,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    price:
      variant?.selling_price !== undefined
        ? Number(variant.selling_price)
        : product
          ? Number(product.selling_price)
          : null,
    stock:
      variant?.stock_quantity !== undefined
        ? Number(variant.stock_quantity)
        : product
          ? Number(product.stock_quantity)
          : null,
    at: new Date().toISOString(),
    source
  };
}

export const scanRouter = Router();

/* ------------------------------ SSE stream ------------------------------ */
scanRouter.get('/scan/stream', (req: Request, res: Response) => {
  const roleParam = String(req.query.role || 'unknown');
  const role: Role = roleParam === 'phone' || roleParam === 'cashier' ? roleParam : 'unknown';

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write('retry: 3000\n\n');
  res.write(`event: hello\ndata: ${JSON.stringify({ role, ...countRoles() })}\n\n`);

  const client: Client = { res, role, since: Date.now() };
  clients.add(client);
  ensureHeartbeat();
  broadcastStatus();

  req.on('close', () => {
    clients.delete(client);
    broadcastStatus();
  });
});

/* --------------------------- Incoming scan ------------------------------- */
scanRouter.post('/scan', (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code ?? '').trim();
    if (!code) {
      res.status(400).json({ success: false, error: 'Missing barcode value.' });
      return;
    }

    const source = String(req.body?.source || 'http');

    // Only the phone needs debouncing: a camera reports the same symbol many
    // times per second.  A keyboard wedge fires once per press.
    if (source === 'phone') {
      const now = Date.now();
      const last = lastByCode.get(code) || 0;
      if (now - last < DEBOUNCE_MS) {
        res.json({
          success: true,
          data: {
            ignored: true,
            duplicate: true,
            code,
            message: 'Duplicate scan ignored.'
          }
        });
        return;
      }
      lastByCode.set(code, now);
      // Keep the map from growing without bound over a long demo.
      if (lastByCode.size > 200) {
        const cutoff = now - 60_000;
        lastByCode.forEach((ts, key) => {
          if (ts < cutoff) lastByCode.delete(key);
        });
      }
    }

    const payload = buildScanPayload(code, source);
    broadcast('scan', payload);

    res.json({ success: true, data: payload });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------ Lookup ---------------------------------- */
scanRouter.get('/scan/resolve', (req: Request, res: Response) => {
  try {
    const code = String(req.query.code || '').trim();
    if (!code) {
      res.status(400).json({ success: false, error: 'Missing ?code=' });
      return;
    }
    res.json({ success: true, data: buildScanPayload(code, 'lookup') });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ------------------------------ Status ---------------------------------- */
scanRouter.get('/scan/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      ...countRoles(),
      debounceMs: DEBOUNCE_MS,
      at: new Date().toISOString()
    }
  });
});
