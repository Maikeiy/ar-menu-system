// Detects the device's AR capability and positions the dish at a calibrated viewing distance.
// Note: the viewer renders in camera-overlay mode on every device. The mode label reports what
// the device could support, while surface (hit-test) placement opens via "Place on table (AR)".
window.ARFallbackManager = (function () {
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  async function detectMode() {
    if (isIOS()) {
      return { mode: "ios-fixed-distance", label: "iOS · fixed distance" };
    }

    if (navigator.xr && navigator.xr.isSessionSupported) {
      try {
        const supported = await navigator.xr.isSessionSupported("immersive-ar");
        if (supported) {
          return { mode: "webxr-capable", label: "Camera overlay · WebXR ready" };
        }
      } catch (err) {
        console.warn("WebXR check failed, using camera overlay fallback:", err);
      }
    }

    return { mode: "camera-overlay", label: "Camera overlay" };
  }

  function applyPlacement(anchorEl, dish, zoomFactor) {
    const zf = typeof zoomFactor === "number" && zoomFactor > 0 ? zoomFactor : 1;
    const baseDistance = dish && typeof dish.fallbackDistance === "number" ? dish.fallbackDistance : 1.0;
    const distance = Math.min(4.0, Math.max(0.45, baseDistance * zf));
    // Sit in the clear band between the top and bottom HUDs, tilted toward the viewer
    // so plates and pizzas are seen from above rather than edge-on.
    const liftY = 0.12 * Math.min(distance, 1.8);
    anchorEl.setAttribute("position", `0 ${liftY.toFixed(3)} -${distance.toFixed(3)}`);
    anchorEl.setAttribute("rotation", "35 0 0");
  }

  return { detectMode, applyPlacement };
})();
