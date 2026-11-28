# Getting real food into the project (scan → export → upload → check)

Five files are needed in `assets/models/`, named after the dish ids in `config/menu.json`:
`grilled-skewers.glb`, `roast-chicken-plate.glb`, `rocket-pizza.glb`, `classic-burger.glb`, `whole-roast-chicken.glb`.
If you add or rename a dish, change its `id`, `name`, `priceUsd`, `portionInfo` and `modelUrl` in `menu.json` so the name always matches what the model shows.
Until a file exists, that dish shows a built-in preview model and the "Place on table" button stays disabled.

## 1. Pick what to scan
Scanning works on matte, solid, still things. Good: pizza, cake slice, burger, bread, seared steak, pastries.
Hard: soup, sauces and glazes (shiny), leafy salad, drinks, steam, anything that moves. For a dish that scans badly,
scan a cooled, drained version or a realistic plastic model and say so in the report (honesty about the model).

## 2. Apps (check the free plan on the day, plans change)
- **KIRI Engine** (Android and iPhone): best first choice on Android. Photo scan, exports GLB. Reports disagree on free
  export limits (older sources say 3 per week, 2025–2026 sources say unlimited), so check in the app before relying on it.
- **Scaniverse** (Android and iPhone, free): quick scans, exports GLB.
- **RealityScan** (Epic, Android and iPhone, free): good quality but files are large; plan to shrink them.
- **Polycam**: free plan limits export to glTF only. Usable, but KIRI or Scaniverse are simpler.

## 3. Capture (the part that decides quality)
1. Put the dish on a plate on a **textured, matte surface** (a patterned cloth or newspaper). Plain shiny tables fail.
2. Light it with **soft daylight from a window**. No flash, no direct sun, no shadows moving across it.
3. Place a **ruler or a 10 cm object** next to the plate for one test photo, so you can check the size later.
4. Walk slowly around it in three rings (low, middle, high) plus a few from above. About 60–70 photos, each overlapping the last.
5. Keep 30–50 cm away and keep the whole plate in frame. Finish in under 10 minutes before the food changes.

## 4. Export and move the file to your laptop
In the app, crop away the table, then export **GLB**. Share it to Google Drive, WhatsApp (to yourself) or email,
then download it on the laptop. Rename it to the exact file name above.

## 5. Make it small and the right size (important)
The project budget is **2.7 MB per model** and the dish should be its real size (an 18 cm bowl = 0.18 units wide, in metres).
- Easiest: open the file in **Blender** (free): import, set dimensions to the real size, apply scale (Ctrl+A),
  put the base on the floor, add a **Decimate** modifier (ratio about 0.1–0.3) until it is under about 50,000 triangles,
  and export glTF Binary (.glb) with JPEG textures at quality 80.
- Alternative: use the free online tool **gltf.report** to shrink textures and simplify the mesh.

## 5b. Shrinking without Blender
With Node installed: `cd tools`, `npm install`, then
`node shrink-model.js input.glb ../assets/models/rocket-pizza.glb 2 2048 34`
(target 2 MB, textures up to 2048 px, real width 34 cm). It also fixes old material formats that show up white, and puts the base on the floor.

## 6. Check it before you upload
With Node installed, from the project folder run: `node tools/check-models.js`
It tells you for each dish: found or missing, file size against budget, real size in cm against the portion text,
and the `scale` to use if they differ.

## 7. Upload to GitHub
Open your repository, go to `assets/models`, choose **Add file → Upload files**, drop the five `.glb` files, and **Commit**.
Wait 1–2 minutes, then reload the phone page with a hard refresh. The dish now shows your scan, and "Place on table (AR)" turns on.

## 8. Test surface placement on the phone
Android: needs Chrome and "Google Play Services for AR" (installed on most phones). Tap **Place on table (AR)**, then
**View on your table**, point at a flat surface and move slowly. iPhone: it opens Quick Look. Write the result in Table 7.
