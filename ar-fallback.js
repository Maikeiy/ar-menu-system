// Device detection and one framing rule for the dish.
// The dish is placed so it keeps the same share of the screen on any phone, tablet or laptop.
// Distance adapts to the screen shape; the height adapts to the space left between the bars.
window.ARFallbackManager = (function () {
  const REF_ASPECT = 0.5; // width / height of the phone the per-dish distances were tuned on

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  async function detectMode() {
    if (isIOS()) return { mode: "ios", label: "iPhone · Camera overlay" };
    if (navigator.xr && navigator.xr.isSessionSupported) {
      try {
        if (await navigator.xr.isSessionSupported("immersive-ar")) {
          return { mode: "webxr", label: "Camera overlay · WebXR ready" };
        }
      } catch (err) { /* fall through */ }
    }
    return { mode: "camera", label: "Camera overlay" };
  }

  function aspect() {
    return Math.max(0.2, window.innerWidth / Math.max(1, window.innerHeight));
  }

  // Distance grows on narrow screens and shrinks on wide ones, within safe limits.
  function distanceFor(dish) {
    const base = dish && typeof dish.fallbackDistance === "number" ? dish.fallbackDistance : 1.0;
    const adapt = Math.min(1.4, Math.max(0.7, REF_ASPECT / aspect()));
    return Math.min(4, Math.max(0.4, base * adapt));
  }

  // Puts the dish in the middle of the clear band between the top and bottom bars.
  // Uses the camera's real projection (set by AR.js), so it stays centred on any screen size.
  let dishHeight = 0.15; // metres; updated from the loaded model
  function setDishHeight(h) { if (typeof h === "number" && h > 0) dishHeight = h; }

  function place(anchorEl, dish, sceneEl, modelEl) {
    if (!anchorEl) return;
    const d = distanceFor(dish);
    const cam = sceneEl && sceneEl.camera;
    const f = cam && cam.projectionMatrix ? cam.projectionMatrix.elements[5] : 1.73; // 1/tan(fov/2)
    const h = Math.max(1, window.innerHeight);
    const top = barHeight("hud-top");
    const bottom = barHeight("hud-bottom");
    const centre = top + (h - top - bottom) / 2;      // pixels from the top of the screen
    const ndc = 1 - (2 * centre) / h;                  // -1 (bottom) .. 1 (top)
    // The anchor is the dish's base, so lift it by half the dish's height to centre the dish itself
    const lift = Math.max(-1.5, Math.min(1.5, (ndc * d) / f - dishHeight / 2));
    anchorEl.setAttribute("rotation", "35 0 0");
    let y = lift;
    anchorEl.setAttribute("position", `0 ${y.toFixed(3)} -${d.toFixed(3)}`);

    // Measure where the dish's centre really lands (the 35° tilt changes it) and correct, a few times
    const T = window.THREE;
    if (cam && modelEl && modelEl.object3D && T) {
      for (let i = 0; i < 12; i++) {
        const got = centreNdcY(modelEl.object3D, cam, T);
        if (got === null) break;
        const err = ndc - got;
        if (Math.abs(err) < 0.005) break;
        y = Math.max(-1.5, Math.min(1.5, y + (err * d) / f));
        anchorEl.setAttribute("position", `0 ${y.toFixed(3)} -${d.toFixed(3)}`);
      }
    }
  }

  // Vertical screen position (-1 bottom .. 1 top) of an object's bounding-box centre
  function centreNdcY(obj, cam, T) {
    let root = obj;
    while (root.parent) root = root.parent;   // refresh from the top so the new anchor position is used
    root.updateMatrixWorld(true);
    cam.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(obj);
    if (box.isEmpty()) return null;
    const c = box.getCenter(new T.Vector3()).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
    return c.y;
  }

  function barHeight(id) {
    const e = document.getElementById(id);
    return e ? e.getBoundingClientRect().height : 0;
  }

  return { detectMode, place, distanceFor, setDishHeight };
})();
