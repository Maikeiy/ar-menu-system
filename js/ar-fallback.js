// Detects the device's AR capability and adapts framing to the device's window space.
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

  function getViewportMultiplier() {
    const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 390);
    const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 780);
    const aspect = w / h;
    // Narrow/tall portrait windows (aspect < 0.75) need extra pull-back so dishes don't look zoomed in
    if (aspect < 0.6) return 1.45;
    if (aspect < 0.8) return 1.28;
    if (aspect < 1.1) return 1.12;
    return 1.0;
  }

  function applyViewportCamera(sceneEl) {
    const scene = sceneEl || document.getElementById("ar-scene");
    if (!scene || !scene.camera) return;
    const w = Math.max(1, window.innerWidth || 390);
    const h = Math.max(1, window.innerHeight || 780);
    const aspect = w / h;
    // Slightly wider vertical FOV on narrow portrait viewports so horizontal dish width fits comfortably
    const targetFov = aspect < 0.75 ? 72 : aspect < 1.1 ? 65 : 60;
    if (scene.camera.fov !== targetFov) {
      scene.camera.fov = targetFov;
    }
    scene.camera.aspect = aspect;
    scene.camera.updateProjectionMatrix();
  }

  function applyPlacement(anchorEl, dish, zoomFactor) {
    if (!anchorEl) return;
    const zf = typeof zoomFactor === "number" && zoomFactor > 0 ? zoomFactor : 1;
    const baseDistance = dish && typeof dish.fallbackDistance === "number" ? dish.fallbackDistance : 1.05;
    const viewportMult = getViewportMultiplier();
    const distance = Math.min(4.5, Math.max(0.45, baseDistance * viewportMult * zf));
    const liftY = 0.12 * Math.min(distance, 1.8);
    anchorEl.setAttribute("position", `0 ${liftY.toFixed(3)} -${distance.toFixed(3)}`);
    anchorEl.setAttribute("rotation", "35 0 0");
    applyViewportCamera(anchorEl.sceneEl);
  }

  return { detectMode, applyPlacement, applyViewportCamera, getViewportMultiplier };
})();
