import selfsigned from 'selfsigned';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Self-signed certificate for the phone scan page.
 *
 * Android only treats a page as a "secure context" (and therefore only then
 * allows getUserMedia) when it is served over HTTPS.  Plain http://<LAN-IP>
 * silently blocks the camera, which is the single most common reason a phone
 * scanner "doesn't work".
 *
 * The cert is generated once and cached in certs/, but regenerated whenever the
 * laptop's LAN IP changes - a cert whose SAN list does not contain the address
 * in the URL still throws a warning the phone may refuse to bypass.
 */

const CERT_DIR = path.resolve(__dirname, '..', 'certs');
const KEY_PATH = path.join(CERT_DIR, 'scan-server.key');
const CERT_PATH = path.join(CERT_DIR, 'scan-server.crt');
const META_PATH = path.join(CERT_DIR, 'scan-server.json');

export interface CertificateBundle {
  key: string;
  cert: string;
  ips: string[];
}

/** Every non-internal IPv4 address, so hotspot and Wi-Fi both work. */
export function getLanIPv4(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  Object.values(nets).forEach(entries => {
    (entries || []).forEach(entry => {
      if (!entry) return;
      const family = String(entry.family);
      if ((family === 'IPv4' || family === '4') && !entry.internal) ips.push(entry.address);
    });
  });
  return Array.from(new Set(ips));
}

export async function ensureCertificate(): Promise<CertificateBundle> {
  const ips = getLanIPv4();

  try {
    if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH) && fs.existsSync(META_PATH)) {
      const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf8')) as { ips?: string[] };
      const cached = meta.ips || [];
      const covers = ips.every(ip => cached.includes(ip));
      if (covers) {
        return {
          key: fs.readFileSync(KEY_PATH, 'utf8'),
          cert: fs.readFileSync(CERT_PATH, 'utf8'),
          ips
        };
      }
    }
  } catch {
    // Corrupt cache - fall through and mint a fresh cert.
  }

  const altNames: { type: 1 | 2 | 6 | 7; value?: string; ip?: string }[] = [
    { type: 2, value: 'localhost' },
    { type: 7, ip: '127.0.0.1' },
    ...ips.map(ip => ({ type: 7 as const, ip }))
  ];

  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: 'nexus-inventory-local' }],
    {
      // 10 years - the cert must outlive several school demos.
      notAfterDate: new Date(Date.now() + 3650 * 24 * 60 * 60 * 1000),
      keySize: 2048,
      algorithm: 'sha256',
      extensions: [
        { name: 'basicConstraints', cA: true },
        { name: 'subjectAltName', altNames }
      ]
    }
  );

  fs.mkdirSync(CERT_DIR, { recursive: true });
  fs.writeFileSync(KEY_PATH, pems.private, 'utf8');
  fs.writeFileSync(CERT_PATH, pems.cert, 'utf8');
  fs.writeFileSync(META_PATH, JSON.stringify({ ips, createdAt: new Date().toISOString() }, null, 2), 'utf8');

  console.log(`[scan] Generated self-signed certificate for: localhost, ${ips.join(', ') || '(no LAN IP)'}`);

  return { key: pems.private, cert: pems.cert, ips };
}
