# Cashier Mode — Demo Guide

Dedicated touch-friendly till at **`/cashier`**, with Android phone barcode
scanning. Everything runs offline; no internet is used at any point.

---

## 1. Start

Double-click **`START-OFFLINE.bat`**.

The console prints three addresses:

| Device | Address |
|---|---|
| Laptop / admin | `http://localhost:3001` |
| Tablet / touchscreen (HTTPS, camera works) | `https://<LAN-IP>:3443/cashier` |
| Android phone scanner (HTTPS) | `https://<LAN-IP>:3443` |

If no LAN IP is printed, connect the laptop to Wi-Fi or start a phone hotspot.

---

## 2. Add your products (one time)

1. Open `http://localhost:3001` → **Inventory & Catalog**.
2. **Add Product** for each of your 5 items.
3. Fill in **Barcode** — press **Generate** to create a valid EAN-13, or type the
   barcode printed on the actual product.
4. Set **Initial Stock** (must be greater than 0, or the till refuses to sell it).
5. Save. The cashier grid refreshes by itself within ~5 seconds.

> To restore the original 16-product demo dataset:
> `Settings → switch preset`, or `POST /api/profile/preset`.

---

## 3. Enter cashier mode

- From the admin sidebar: **Open Cashier**, or
- Directly: `http://localhost:3001/cashier`.

The cashier has **no admin navigation**. The only way out is the PIN gate.

| PIN | `1234` |
|---|---|
| Exit | header → **Exit** |

---

## 4. Touch / tablet layout

| Width | Layout |
|---|---|
| ≥ 1024px (landscape tablet, laptop) | Catalogue + docked order panel |
| < 1024px (portrait tablet, phone) | Full-width catalogue + bottom **order bar** that opens a sheet |

Touch behaviour:

- The barcode field does **not** autofocus, so the on-screen keyboard does not
  cover the catalogue. Tap the field only if you need to type a code.
- Product cards, quantity steppers and CHECKOUT are sized for fingers (44–64px).
- Hover effects are decoration only; every action also works on tap.
- **Fullscreen** button in the header turns the tablet into a kiosk.

---

## 5. Scan

### A. Phone (HTTPS)

1. Phone and laptop on the **same Wi-Fi / hotspot**.
2. Open `https://<LAN-IP>:3443` on the phone.
3. Certificate warning appears once: **Advanced → Proceed**.
4. Allow camera.
5. Scan a label → the item appears in the cashier cart on the laptop.
   The header badge changes to **Phone connected**.

If the school Wi-Fi isolates clients (AP isolation), use the **phone hotspot**
and connect the laptop to it.

### B. Laptop / tablet camera

Cashier → **Camera** → allow camera. Works on `localhost` or HTTPS only.

### C. Manual

Type the barcode/SKU in the scan field and press **Enter**. This path always
works, even with no camera and no phone.

---

## 6. Barcode labels (no printer)

1. Cashier → **Labels**.
2. Every product with a barcode renders as a **white card with black bars** —
   a dark label cannot be decoded by a camera.
3. Point the phone at the laptop screen to scan it.
4. Use **Verify** to prove a rendered code resolves to the right product.
5. Adjust copies per item on the left; toggle large/small labels.

---

## 7. Cross-sell

The strip under the catalogue uses the same market-basket association rules as
the AI Analytics Hub — no separate model, no network.

- Rules need **at least 3 completed orders** before they appear. With a fresh
  5-product catalogue, the strip first shows honest **"Related item"**
  (same-category) suggestions, clearly not labelled as AI.
- After a few demo sales, rules such as *"Madalas sabay bilhin"* with lift and
  confidence appear, and tapping one adds it to the order.
- Suggestions never auto-add; the cashier decides.

---

## 8. Checkout

1. **CHECKOUT** → choose cash/card/transfer, optional customer and notes.
2. Complete → on-screen receipt (no Print button in cashier mode).
3. Stock is deducted immediately; go back to Inventory to show the new quantity.

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| Phone shows "site can't provide a secure connection" | Use `https://` and the LAN IP, not `http://` |
| Cert warning loops | Tap **Advanced → Proceed**; avoid private/incognito mode |
| Camera does not open | The page must be HTTPS (or `localhost`), and camera permission allowed |
| Phone scans but cashier does nothing | Both must be served by the same running process; check the "Phone connected" badge |
| No LAN IP printed | Laptop is offline from Wi-Fi; use a phone hotspot |
| Firewall prompt / phone cannot connect | Allow Node.js on **Private** networks, or run `START-OFFLINE.bat` as Administrator so the `:3443` rule is added |
| Same item added twice | The relay ignores duplicate phone scans within 1.5 s, and the phone pauses after each successful read |
| Product shows "Out" | Set **Initial Stock** above 0 in the product form |

---

## 10. Offline guarantees

- `dist/` contains **zero external URLs** (only license comments/SVG namespaces).
- Fonts, icons, barcodes, camera decoding and the AI routines are all bundled.
- The only network traffic is between your own devices on the LAN.
- Android camera access is why HTTPS exists; the self-signed certificate is
  generated locally in `certs/` and never leaves the machine.
