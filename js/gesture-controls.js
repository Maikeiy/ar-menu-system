// Touch drag rotation, pinch scaling, keyboard shortcuts and accessible button controls.
// init() binds listeners once; setBaseScale() is called whenever a different dish is shown.
window.GestureControls = (function () {
  const MIN_SCALE = 0.5;
  const MAX_SCALE = 2.0;
  let modelEl = null;
  let currentRotationY = 0;
  let currentScaleFactor = 1;
  let baseScale = { x: 1, y: 1, z: 1 };
  let isDragging = false;
  let previousX = 0;
  let initialPinchDistance = null;

  function parseScale(scaleStr) {
    const parts = (scaleStr || "1 1 1").trim().split(/\s+/).map(Number);
    return { x: parts[0] || 1, y: parts[1] || 1, z: parts[2] || 1 };
  }

  const clampScale = (v) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, +v.toFixed(3)));

  function updateTransform() {
    modelEl.setAttribute("rotation", `0 ${currentRotationY} 0`);
    modelEl.setAttribute(
      "scale",
      `${(baseScale.x * currentScaleFactor).toFixed(3)} ${(baseScale.y * currentScaleFactor).toFixed(3)} ${(baseScale.z * currentScaleFactor).toFixed(3)}`
    );
  }

  function rotate(deg) { currentRotationY = (currentRotationY + deg) % 360; updateTransform(); }
  function resize(delta) { currentScaleFactor = clampScale(currentScaleFactor + delta); updateTransform(); }
  function reset() { currentRotationY = 0; currentScaleFactor = 1; updateTransform(); }

  function setBaseScale(scaleStr) {
    baseScale = parseScale(scaleStr);
    reset();
  }

  const isControl = (t) => t && t.closest && t.closest("button, select, input, a");

  function init(el, defaultScaleStr) {
    modelEl = el;
    setBaseScale(defaultScaleStr);

    window.addEventListener("touchstart", (e) => {
      if (isControl(e.target)) return;
      if (e.touches.length === 1) {
        isDragging = true;
        previousX = e.touches[0].clientX;
      } else if (e.touches.length === 2) {
        isDragging = false;
        initialPinchDistance = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1 && isDragging) {
        const deltaX = e.touches[0].clientX - previousX;
        previousX = e.touches[0].clientX;
        rotate(deltaX * 0.6);
      } else if (e.touches.length === 2 && initialPinchDistance) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        currentScaleFactor = clampScale(currentScaleFactor * (dist / initialPinchDistance));
        initialPinchDistance = dist;
        updateTransform();
      }
    }, { passive: true });

    window.addEventListener("touchend", () => { isDragging = false; initialPinchDistance = null; });

    document.getElementById("btn-rotate-left").addEventListener("click", () => rotate(-25));
    document.getElementById("btn-rotate-right").addEventListener("click", () => rotate(25));
    document.getElementById("btn-scale-down").addEventListener("click", () => resize(-0.1));
    document.getElementById("btn-scale-up").addEventListener("click", () => resize(0.1));
    document.getElementById("btn-reset").addEventListener("click", reset);

    // Keyboard alternative for the drag/pinch gestures (WCAG 2.1.1)
    window.addEventListener("keydown", (e) => {
      if (isControl(e.target)) return;
      if (e.key === "ArrowLeft") rotate(-25);
      else if (e.key === "ArrowRight") rotate(25);
      else if (e.key === "+" || e.key === "=") resize(0.1);
      else if (e.key === "-") resize(-0.1);
      else if (e.key === "0") reset();
    });
  }

  return { init, setBaseScale, reset, get state() { return { rotation: currentRotationY, scale: currentScaleFactor }; } };
})();
