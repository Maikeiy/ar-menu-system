# AR-Powered 3D Restaurant Menu System

A web-based Augmented Reality (AR) menu. A customer scans a QR code, their phone browser opens a page, and a 3D model of the chosen dish appears over the live camera view, where it can be turned and resized. Portion size and price are shown beside it. **No app has to be installed.** Prices can be shown in US dollars, Kenyan shillings, euros, Japanese yen or Chinese yuan.

Information Systems Project (NCC Education / University of Lancashire), Autumn 2026. Author: Riungu Mwenda (student number 223310).

---

## 1. What is in this folder

| Path | What it is |
|---|---|
| `home.html` | Menu page: lists every dish with its price and a currency selector. Each dish links to the viewer. |
| `index.html` | The AR viewer: camera view, 3D dish, controls, currency selector, "Place on table (AR)" button. |
| `admin.html` | Staff page that generates a QR code (PNG) for a chosen dish and starting currency. |
| `config/menu.json` | The whole menu: dishes, prices (in USD), portion text, model paths, currencies and exchange rates. |
| `assets/models/` | The five dish 3D files (`.glb`), named after the dish ids in `menu.json`. Credits in `CREDITS.md`. |
| `js/`, `css/` | Application code and styles (plain HTML, CSS and JavaScript, no build step). |
| `vendor/` | Libraries bundled locally so the app does not depend on a CDN: A-Frame 1.3.0, AR.js 3.4.5, qrcode.js, model-viewer 3.5.0 and the AR.js camera calibration file. |
| `tests/` | `currency.test.js` (unit tests) and `e2e.py` (browser tests). |
| `tools/` | `check-models.js` (checks each model's size against its description) and `shrink-model.js` (reduces a model's file size). |
| `THIRD_PARTY.md`, `assets/models/CREDITS.md`, `MODEL_GUIDE.md` | Licences, model credits and a guide to preparing models. |

---

## 2. Minimum system requirements

**Customer phone (to use the AR viewer)**

- Android phone with **Chrome 112 or later**, a rear camera, and camera permission allowed for the site.
- An internet connection. The page, libraries and 3D files are downloaded from the web server: about 1.1 MB of code on the first visit (cached afterwards) plus 1.6 to 2.3 MB per dish model.
- iPhone and Safari: **not tested on a device**. The viewer is expected to open, but this has not been confirmed.

**Computer (to run, test or administer the system)**

- Any current desktop browser. Tested on a Windows laptop (Intel Core i7, 8th generation) with Chrome and Brave.
- **Python 3** (to start the local web server in one command), or any other static web server.
- **Node.js 18 or later** to run the unit tests (tested with Node 22). Node is also needed for the model tools.
- Optional, for the browser tests only: Python 3 with Playwright (`pip install playwright` then `playwright install chromium`).

**Important: HTTPS.** Browsers only allow camera access on a secure page. That means `https://` on a real phone, or `http://localhost` on the same computer. A plain `http://192.168.x.x` address on your home network will *not* give the phone camera access. To use the camera on a phone, host the files on an HTTPS address (see section 4).

---

## 3. Run it on your computer (about two minutes)

1. Unzip the project and open a terminal inside the folder (the one that contains `index.html`).
2. Start a local web server:

   ```
   python3 -m http.server 8000
   ```

   (On Windows, if `python3` is not found, use `python -m http.server 8000`. If you have Node and npm, `npm start` does the same thing.)
3. Open these addresses in Chrome:

   | Address | Page |
   |---|---|
   | http://localhost:8000/home.html | Menu list |
   | http://localhost:8000/index.html?dish=rocket-pizza&cur=KES | Viewer, Rocket Pizza, prices in Kenyan shillings |
   | http://localhost:8000/admin.html | QR code generator |

4. In the viewer, click **Allow** when the browser asks for the camera.

> Do not double-click `index.html` to open it as a file. The app loads `config/menu.json`, which browsers block for `file://` pages, so it must be served by a web server.

Stop the server with `Ctrl + C`.

---

## 4. Put it online (HTTPS) so a phone can use it

Any static HTTPS host works, because there is no server-side code or database. With GitHub Pages:

1. Upload the project files to a GitHub repository.
2. In the repository, go to **Settings, then Pages**, choose the branch (for example `main`) and the root folder, and save.
3. After a minute or two the site is available at `https://<username>.github.io/<repository>/` (or `https://<username>.github.io/` if the repository is named `<username>.github.io`). Open `home.html` there on the phone.

---

## 5. How to use it

**Customer**

1. Scan the QR code, or open `home.html` and tap a dish.
2. Allow the camera. The 3D dish appears over the camera view with its name, price and portion information.
3. Use the controls:

   | Control | Action |
   |---|---|
   | Drag on the dish | Turn it (horizontal) and tilt it (vertical) |
   | Pinch | Make it smaller or larger |
   | Turn / Tilt / Size buttons | The same actions without gestures |
   | Reset | Put the dish back to its starting position and size |
   | Dish picker | Switch to another dish without scanning again |
   | Currency selector | Change the price currency (the choice is remembered on the device) |
   | Camera: Full view / Fill screen | Switches between showing the whole camera picture and cropping it to fill the screen |
   | Place on table (AR) | Opens the phone's own AR mode to place the dish at real size on a surface. Needs the dish's real `.glb` file and a phone that supports it. |

   Keyboard (on a computer): arrow keys turn and tilt, `+` and `-` change size, `0` resets.

**Restaurant staff: making QR codes**

1. Open `admin.html` on the hosted site (not on `localhost` if the codes are for phones).
2. Check that **Hosted viewer address** shows the `https://` address of your `index.html`. It is filled in automatically from the page (or with the last address you used), but check it is the address your phone opens.
3. Choose a dish and a starting currency, then click **Generate QR code**.
4. Click **Download PNG** and print the code on the menu or table.

A QR code simply contains `index.html?dish=<dish id>&cur=<currency code>`, for example `index.html?dish=rocket-pizza&cur=EUR`.

---

## 6. Changing the menu

Everything is in `config/menu.json`. Open it in a text editor, save it, and refresh the page. No other change is needed.

**Change a price or description:** edit `priceUsd` (always in US dollars; other currencies are calculated from it), `portionInfo` or `description` for the dish.

**Add a dish:**

1. Put the dish's 3D file in `assets/models/`, for example `assets/models/my-dish.glb`.
2. Add an entry to the `dishes` list in `menu.json`:

   ```json
   {
     "id": "my-dish",
     "name": "My Dish",
     "priceUsd": 10,
     "portionInfo": "24cm plate",
     "description": "A short description.",
     "modelUrl": "assets/models/my-dish.glb",
     "placeholderShape": "bowl",
     "scale": "1 1 1",
     "fallbackDistance": 0.9
   }
   ```

   `placeholderShape` is the built-in preview shown if the 3D file is missing or cannot load. Available shapes: `bowl`, `bowl-salmon`, `steak`, `cake`, `pizza`. `fallbackDistance` is the viewing distance in metres.
3. Check the file: `node tools/check-models.js` reports, for every dish, whether the file exists, its size against the budget (2.7 MB by default), its real-world size in centimetres compared with `portionInfo`, and a suggested `scale` if they differ.
4. If a model is too large, shrink it (needs Node):

   ```
   cd tools
   npm install
   node shrink-model.js input.glb output.glb 2 2048 30
   ```

   The numbers are the target size in MB, the texture size, and the real width of the dish in centimetres.

**Change exchange rates:** edit the `rate` of each currency (units per 1 US dollar) and `ratesAsOf` (the date). By default the app also tries a free live-rate service and falls back silently to the stored rates if the service is unavailable. Set `"liveRates": false` in `menu.json` to turn the live feed off completely. Prices on screen are labelled indicative.

---

## 7. Running the tests

**Unit tests** (14 tests, no extra install, needs Node 18+):

```
node --test tests/currency.test.js
```

or `npm test`. All 14 should pass.

**Browser tests** (optional): need Python 3 and Playwright.

```
pip install playwright
playwright install chromium
python3 tests/e2e.py
```

The script starts its own local server on port 8765 and runs the site in a headless Chromium browser with a simulated camera. Each line prints `PASS` or `FAIL`.

---

## 8. Troubleshooting

| Problem | What to do |
|---|---|
| "Could not load config/menu.json", or a blank page | You opened the file directly. Start a web server (section 3) or use the hosted address. |
| No camera picture | Tap **Turn on camera** in the banner, check the browser's site permission for the camera, and close other apps or tabs that are using the camera. Reload the page. |
| Phone asks for camera permission on every visit | Some phones and browsers do this. Allow it each time, or set the site's camera permission to Allow in the browser settings. |
| A plain shape and short description appears instead of the dish | The 3D file could not be downloaded, usually because mobile data or Wi-Fi is off or very slow. Switch the connection on and reload. |
| Dish takes a long time to appear | Lower-end phones load the 3D files slowly. Wait, or use smaller model files (section 6). |
| "Place on table (AR)" is greyed out | The dish has no real `.glb` file (only a preview shape), or the file name in `menu.json` does not match the file in `assets/models/`. |
| "Place on table (AR)" does not work on a phone | It depends on the phone's own AR support (WebXR or Scene Viewer on Android). Not every phone supports it. The ordinary viewer still works. |
| Camera does not work on a phone when testing at home | The address is `http://` on the local network. Use an `https://` address. |

---

## 9. Known limitations

- The main viewer shows the dish as an overlay on the camera picture at a calibrated distance. Real surface placement is available only through the **Place on table (AR)** button, on phones that support it.
- Model sizes in `portionInfo` and the real-world widths used to scale models are estimates from photographs, not measurements.
- iOS (iPhone and Safari) has not been tested on a device.
- Menu changes are made by editing `config/menu.json`. There is no administration screen or database.
- Exchange rates are indicative. Stored rates are from Xe, 21 October 2026.

---

## 10. Credits and licences

- The five 3D dish models are third-party works licensed under Creative Commons Attribution 4.0. Creators, sources and the changes made are listed in `assets/models/CREDITS.md`.
- Bundled libraries (A-Frame, AR.js, qrcode.js, model-viewer) and their licences are listed in `THIRD_PARTY.md`.
