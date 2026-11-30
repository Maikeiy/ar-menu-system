// "Place on table": real-size, surface-anchored AR using Google's <model-viewer> (Apache-2.0, bundled in /vendor).
// Android Chrome uses WebXR or Scene Viewer; iPhone uses Quick Look. This needs the dish's real .glb file,
// so the button is disabled for dishes that only have a built-in preview model.
// The library (about 0.9 MB) is loaded only when the customer taps the button.
window.TableAR = (function () {
  let loading = null;
  const els = {};

  function loadLibrary() {
    if (window.customElements && customElements.get("model-viewer")) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/model-viewer-umd.min.js";
      s.onload = () => resolve();
      s.onerror = () => { loading = null; reject(new Error("Could not load the AR library")); };
      document.head.appendChild(s);
    });
    return loading;
  }

  // Checks whether the GLB exists on the server (HEAD request, never throws)
  async function modelExists(url) {
    try {
      const r = await fetch(url, { method: "HEAD", cache: "no-cache" });
      if (!r.ok) return false;
      const type = (r.headers.get("content-type") || "").toLowerCase();
      return !type.includes("text/html"); // some hosts answer 200 with an HTML error page
    } catch (e) { return false; }
  }

  async function updateButton(dish) {
    els.btn.disabled = true;
    els.note.textContent = "";
    els.btn.textContent = "Place on table (AR)";
    const ok = await modelExists(dish.modelUrl);
    if (window.__arMenu && window.__arMenu.dish !== dish) return; // dish changed while checking
    els.btn.disabled = !ok;
    els.btn.dataset.ready = ok ? "yes" : "no";
    els.note.textContent = ok ? "" : "Surface placement needs this dish's 3D file. Showing a preview model for now.";
  }

  // Opens the dialog: a live 3D preview at real size on top, and a panel with the real-size note
  // and a large "Start AR" button below it. The button starts the phone's AR mode, which uses the
  // camera and finds a flat surface to place the dish on (WebXR on Android, Quick Look on iPhone).
  async function open(dish) {
    els.modal.hidden = false;
    els.stage.innerHTML = '<p class="table-hint" role="status">Loading…</p>';
    document.body.style.overflow = "hidden";
    els.close.focus();
    try {
      await loadLibrary();
    } catch (e) {
      els.stage.innerHTML = '<p class="table-hint" role="alert">The AR library could not load. Check your connection and try again.</p>';
      return;
    }
    els.title.textContent = dish.name;

    const mv = document.createElement("model-viewer");
    mv.setAttribute("src", dish.modelUrl);
    mv.setAttribute("alt", "3D model of " + dish.name);
    mv.setAttribute("ar", "");
    mv.setAttribute("ar-modes", "webxr scene-viewer quick-look");
    mv.setAttribute("ar-scale", "fixed");       // real-world size on the table
    mv.setAttribute("ar-placement", "floor");   // lands on a horizontal surface
    mv.setAttribute("camera-controls", "");
    mv.setAttribute("auto-rotate", "");
    mv.setAttribute("shadow-intensity", "1");
    mv.setAttribute("touch-action", "pan-y");

    const panel = document.createElement("div");
    panel.className = "table-panel";
    const size = document.createElement("p");
    size.className = "table-size";
    size.textContent = "Shown at real size: " + dish.portionInfo;
    const go = document.createElement("button");
    go.type = "button";
    go.className = "primary table-ar-go";
    go.textContent = "Start AR on your table";
    const note = document.createElement("p");
    note.className = "table-hint-text";
    note.setAttribute("role", "status");
    note.textContent = "Tap the button. Point your phone at the table and move it slowly until the surface is found, then tap to place the dish.";
    panel.append(size, go, note);

    els.stage.innerHTML = "";
    els.stage.append(mv, panel);

    mv.addEventListener("error", () => { note.textContent = "This 3D file could not be opened. Check the file and try again."; });
    mv.addEventListener("load", () => {
      if (!mv.canActivateAR) {
        go.disabled = true;
        note.textContent = "This phone or browser cannot start AR on a surface. You can still turn the dish with your finger above.";
      }
    });
    go.addEventListener("click", async () => {
      try {
        await mv.activateAR();
      } catch (e) {
        note.textContent = "AR could not start on this phone. Check camera permission, then try again.";
      }
    });
  }

  function close() {
    els.modal.hidden = true;
    els.stage.innerHTML = "";
    document.body.style.overflow = "";
    els.btn.focus();
  }

  function init(getDish) {
    els.btn = document.getElementById("btn-table");
    els.note = document.getElementById("table-note");
    els.modal = document.getElementById("table-modal");
    els.stage = document.getElementById("table-stage");
    els.title = document.getElementById("table-modal-title");
    els.close = document.getElementById("table-close");
    els.btn.addEventListener("click", () => { const d = getDish(); if (d) open(d); });
    els.close.addEventListener("click", close);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !els.modal.hidden) close(); });
  }

  return { init, updateButton, modelExists };
})();
