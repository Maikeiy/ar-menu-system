# AR-Powered 3D Restaurant Menu System

Customers scan a QR code on a menu, and a 3D model of the dish opens in their phone browser over the camera view. They can rotate and resize it, see the portion size, and view the price in their own currency. No app install.

## Quick start (laptop)
1. Install Python 3 (or any static web server).
2. In this folder run: `python3 -m http.server 8000`
3. Open `http://localhost:8000/index.html` (customer viewer) and `http://localhost:8000/admin.html` (QR generator).

Open the pages through a server, not by double-clicking: the app loads `config/menu.json` with `fetch`.

## Using it on a phone
Phone cameras only work on **HTTPS** pages. Either:
- Upload this folder to GitHub Pages / Netlify and use the `https://` address, or
- Tunnel your local server (for example `npx localtunnel --port 8000`) and use the HTTPS link it prints.

Then open `admin.html`, paste the HTTPS viewer address into **Hosted viewer base URL**, choose a dish and a starting currency, and print or show the QR code.

## Currency
- Supported: USD, KES (Kenyan shilling), EUR, JPY (yen), CNY (yuan).
- Prices are stored once in USD (`priceUsd` in `config/menu.json`) and converted on screen.
- The customer switches currency from the selector at the top right; the choice is remembered on their phone.
- A QR code can start in a given currency (`?cur=KES`); the admin page sets this for you.
- Rates: built-in rates (Xe mid-market, 21 Oct 2026) are used offline. When online, the viewer also tries a live feed (open.er-api.com) and shows "Live rate" instead of "Indicative rate". Prices are indicative; the final bill is the restaurant's.
- To change rates or add a currency, edit the `currencies` block in `config/menu.json`. To turn the live feed off, set `"liveRates": false`.

## 3D models and surface placement
See **MODEL_GUIDE.md** for scanning dishes, exporting `.glb`, shrinking them, checking them with `node tools/check-models.js`, and uploading.
With a real `.glb`, the **Place on table (AR)** button opens real-size surface AR (Android Chrome via WebXR/Scene Viewer, iPhone via Quick Look). The in-page view stays a camera overlay.

## Folder structure
- `index.html`: customer WebAR viewer (`?dish=<id>&cur=<code>`).
- `admin.html`: QR code generator for restaurant staff.
- `config/menu.json`: dishes, prices (USD), model paths, scale, viewing distance, currencies.
- `assets/models/`: place the `.glb` dish models here (see the note in that folder).
- `css/styles.css`: mobile-first, high-contrast styles.
- `js/app.js`: loads the menu, reads URL parameters, wires currency and dish switching.
- `js/currency.js`: conversion, formatting, live-rate fallback.
- `js/ar-fallback.js`: device capability label and dish placement (iOS fixed distance).
- `js/gesture-controls.js`: drag to rotate, pinch to scale, buttons and keyboard shortcuts.
- `js/placeholders.js`: built-in preview models used when a `.glb` is missing.
- `js/qr-generator.js`: QR codes with qrcode.js.
- `vendor/`: A-Frame 1.3.0, AR.js 3.4.5, qrcode.js and the AR.js camera file, bundled so no CDN is needed.
- `js/table-ar.js`: surface placement through model-viewer (loaded only when used).
- `tools/check-models.js`: checks model files against the menu.
- `tests/`: automated tests.

## Minimum system specification
- Customer phone: iOS 16+ Safari or Android 9+ Chrome 112+, rear camera, WebGL enabled, camera permission granted.
- Network: HTTPS hosting. Models are sized for a 4G connection.
- Development machine: any OS with Python 3 (or another static server); Node 18+ only for the unit tests.

## Tests
- Unit tests (14): `node --test tests/currency.test.js`
- Browser test (about 30 checks, optional): `pip install playwright && playwright install chromium`, then `python3 tests/e2e.py`

## Known limitations
- The in-page viewer is a camera overlay and is not anchored to surfaces. Surface placement is the separate "Place on table" mode, which needs a real `.glb` and a phone with AR support, and has to be tested on the actual device.
- Real-world scale depends on each `.glb` being modelled in metres; pinch scaling is limited to 0.5x to 2x and "Reset 1:1" returns to authored size.
- No order or payment handling (out of scope).
