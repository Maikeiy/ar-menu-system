// Dish controls: drag or pinch on the dish, the on-screen buttons, and keyboard shortcuts.
// init() binds once; setBaseScale() runs whenever a different dish is shown.
window.GestureControls = (function () {
  const MIN_SIZE = 0.5, MAX_SIZE = 2.0;
  let modelEl = null;
  let turn = 0;          // degrees, left and right (spin)
  let tilt = 0;          // degrees, up and down (tip toward or away from you)
  const TILT_LIMIT = 60;
  let sizeFactor = 1;    // multiplier on the dish's authored size
  let base = { x: 1, y: 1, z: 1 };
  let dragging = false, lastX = 0, lastY = 0, pinchStart = null;

  const clampSize = (v) => Math.min(MAX_SIZE, Math.max(MIN_SIZE, +v.toFixed(3)));
  const parse = (s) => { const p = String(s || "1 1 1").trim().split(/\s+/).map(Number); return { x: p[0] || 1, y: p[1] || 1, z: p[2] || 1 }; };

  function apply() {
    if (!modelEl) return;
    modelEl.setAttribute("rotation", `${tilt} ${turn} 0`);
    modelEl.setAttribute("scale", [base.x, base.y, base.z].map((v) => (v * sizeFactor).toFixed(3)).join(" "));
  }
  function rotate(deg) { turn = (turn + deg) % 360; apply(); }
  function tiltBy(deg) { tilt = Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, tilt + deg)); apply(); }
  function resize(delta) { sizeFactor = clampSize(sizeFactor + delta); apply(); }
  function reset() { turn = 0; tilt = 0; sizeFactor = 1; apply(); }

  function setBaseScale(scaleStr) { base = parse(scaleStr); reset(); }

  const isControl = (t) => t && t.closest && t.closest("button, select, input, a, label");

  function init(el, scaleStr) {
    modelEl = el;
    setBaseScale(scaleStr);

    window.addEventListener("touchstart", (e) => {
      if (isControl(e.target)) return;
      if (e.touches.length === 1) { dragging = true; lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; }
      else if (e.touches.length === 2) {
        dragging = false;
        pinchStart = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (e.touches.length === 1 && dragging) {
        const x = e.touches[0].clientX, y = e.touches[0].clientY;
        rotate((x - lastX) * 0.6);      // sideways drag spins the dish
        tiltBy((y - lastY) * 0.4);      // up-and-down drag tilts it
        lastX = x; lastY = y;
      } else if (e.touches.length === 2 && pinchStart) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        sizeFactor = clampSize(sizeFactor * (d / pinchStart));
        pinchStart = d;
        apply();
      }
    }, { passive: true });

    window.addEventListener("touchend", () => { dragging = false; pinchStart = null; });

    const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
    on("btn-rotate-left", () => rotate(-25));
    on("btn-rotate-right", () => rotate(25));
    on("btn-tilt-up", () => tiltBy(-15));
    on("btn-tilt-down", () => tiltBy(15));
    on("btn-scale-down", () => resize(-0.1));
    on("btn-scale-up", () => resize(0.1));
    on("btn-reset", reset);

    window.addEventListener("keydown", (e) => {
      if (isControl(e.target)) return;
      if (e.key === "ArrowLeft") rotate(-25);
      else if (e.key === "ArrowRight") rotate(25);
      else if (e.key === "ArrowUp") tiltBy(-15);
      else if (e.key === "ArrowDown") tiltBy(15);
      else if (e.key === "+" || e.key === "=") resize(0.1);
      else if (e.key === "-") resize(-0.1);
      else if (e.key === "0") reset();
    });
  }

  return { init, setBaseScale, reset, tiltBy };
})();
