# Bistro AR · AR 3D restaurant menu

Customers open the menu on their phone, see each dish in 3D over the camera, turn and resize it, see the price in their currency, and optionally place it at real size on their table.

## Pages
- `home.html`: landing page. Lists all dishes and prices, with a currency choice. Each card opens the viewer for that dish.
- `index.html`: the AR viewer. QR codes point here with `?dish=<id>&cur=<code>`.
- `admin.html`: makes QR codes for staff, one dish and starting currency at a time.

## Run it
1. From this folder run `python3 -m http.server 8000`
2. Open `http://localhost:8000/home.html`
3. Phones need **HTTPS** for the camera. Host the folder on GitHub Pages (see MODEL_GUIDE.md and the earlier hosting steps).

## How the camera fits any screen
- The camera is not given a fixed size. The browser picks its own camera resolution.
- The camera picture is shown in one of two modes, set by one CSS rule (`body.cam-fill video` in `css/styles.css`):
  - **Full view** (default): the whole camera picture is visible. Black bars fill any spare space.
  - **Fill screen**: the picture fills the screen and crops the edges. Choose this with the **Camera** button.
- The dish's distance adapts to the screen shape (`js/ar-fallback.js`, `distanceFor`). Narrow phones pull back and wide laptops come closer.
- The dish's height is placed in the middle of the clear space between the top and bottom bars. The code measures where the dish lands on screen and corrects it, so it stays centred on any screen.

## Controls
- Drag or pinch on the dish, or use **Turn**, **Size** and **Reset**.
- Keyboard: arrow keys turn, `+` and `-` change size, `0` resets.
- **Hide controls** collapses the bottom bar so the dish is fully visible.
- The bottom bar shows its own controls only when needed. The guidance tip hides itself after 12 seconds.

## Theme
Warm charcoal and amber, with a serif for names and prices and a system sans for everything else. All colours and fonts are variables at the top of `css/styles.css`. Change `--accent` to restyle the whole site.

## Files
- `config/menu.json`: restaurant name, dishes, prices (USD), model paths, sizes, currencies and rates.
- `css/styles.css`: one stylesheet for all three pages.
- `js/app.js`: viewer controller.
- `js/landing.js`: landing page.
- `js/ar-fallback.js`: device detection and the framing rule.
- `js/gesture-controls.js`: turn, size and reset controls.
- `js/table-ar.js`: Place on table (real-size AR via model-viewer).
- `js/currency.js`: currency conversion and formatting.
- `js/placeholders.js`: built-in stand-in shapes when a dish's 3D file is missing.
- `js/qr-generator.js`: admin QR codes.
- `assets/models/`: the five dish models. `CREDITS.md` lists their creators and licences (CC BY 4.0).
- `tools/`: `shrink-model.js` makes models smaller, `check-models.js` checks them. See `MODEL_GUIDE.md`.
- `tests/`: `currency.test.js` (14 unit tests) and `e2e.py` (32 browser checks).
- `vendor/`: A-Frame, AR.js, model-viewer and QR code libraries, bundled so no CDN is needed.

## Tests
- Unit: `node --test tests/currency.test.js` (14 passing)
- Browser: `pip install playwright && playwright install chromium`, then `python3 tests/e2e.py` (32 passing)
- Both use a simulated camera. They do not replace testing on a real phone.

## Known limits (to test on your phone)
- The in-page viewer is a camera overlay. It is not anchored to the table. **Place on table (AR)** is the anchored mode, and it needs a phone with AR support (Chrome with Google Play Services for AR on Android, Quick Look on iPhone).
- Real-world scale depends on each model being built at its real size. The shrink tool sets it from the widths in `menu.json` (estimates from photos, not measured).
- The fallback placement uses the camera calibration that AR.js provides. The on-screen size is not a physical measurement.
- The restaurant name is a placeholder (`Bistro AR Demo`). Change `restaurantName` in `config/menu.json`.
