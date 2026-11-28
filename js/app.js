// AR viewer controller: loads the menu, shows one dish, and wires the controls.
(async function () {
  let currentDish = null; // declared first: resize events can fire before the menu has loaded
  const $ = (id) => document.getElementById(id);
  const el = {
    name: $("dish-name"), price: $("dish-price"), portion: $("dish-portion"), desc: $("dish-description"),
    badge: $("ar-mode-badge"), model: $("dish-model"), anchor: $("dish-anchor"), scene: $("ar-scene"),
    banner: $("guidance-banner"), currency: $("currency-select"), dish: $("dish-select"), rate: $("rate-note"),
    hud: $("hud-top"), bottom: $("hud-bottom"), collapse: $("btn-collapse"), cam: $("btn-camfit")
  };

  const hideBanner = () => { el.banner.style.display = "none"; };
  $("dismiss-guidance").addEventListener("click", hideBanner);
  setTimeout(hideBanner, 12000); // the tip steps aside on its own so it never blocks the camera

  // Bottom bar collapses so it never covers the dish
  el.collapse.addEventListener("click", () => {
    const c = el.bottom.classList.toggle("collapsed");
    el.collapse.textContent = c ? "▴ Show controls" : "▾ Hide controls";
    el.collapse.setAttribute("aria-expanded", String(!c));
    layout(); // the dish re-centres in the space that is now free
  });

  // Camera: "Full view" shows the whole camera picture (default); "Fill screen" crops to fill.
  function setCamera(fill) {
    document.body.classList.toggle("cam-fill", fill);
    el.cam.textContent = fill ? "Camera: Fill screen" : "Camera: Full view";
    el.cam.setAttribute("aria-pressed", String(fill));
    try { window.localStorage.setItem("armenu.camfill", fill ? "1" : "0"); } catch (e) { /* ignore */ }
  }
  el.cam.addEventListener("click", () => setCamera(!document.body.classList.contains("cam-fill")));
  let savedFill = null;
  try { savedFill = window.localStorage.getItem("armenu.camfill"); } catch (e) { /* ignore */ }
  setCamera(savedFill === null ? true : savedFill === "1"); // default: fill the screen

  // Size the viewer to the height the browser really shows (the address bar can hide or appear)
  function fitToVisibleScreen() {
    const vv = window.visualViewport;
    const h = Math.round((vv && vv.height) || window.innerHeight);
    document.documentElement.style.setProperty("--vh", h + "px");
    window.scrollTo(0, 0);
  }
  fitToVisibleScreen();
  if (window.visualViewport) window.visualViewport.addEventListener("resize", () => { fitToVisibleScreen(); layout(); });

  // Keep the top bar height in a variable and re-frame the dish when the screen changes
  function layout() {
    if (!el.hud) return;
    document.documentElement.style.setProperty("--hud-h", el.hud.offsetHeight + "px");
    if (currentDish) window.ARFallbackManager.place(el.anchor, currentDish, el.scene, el.model);
  }
  window.addEventListener("resize", () => { fitToVisibleScreen(); layout(); });
  window.addEventListener("scroll", () => window.scrollTo(0, 0));
  window.addEventListener("orientationchange", () => setTimeout(layout, 150));

  // ----- Load menu -----
  let menu;
  try {
    const res = await fetch("config/menu.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    menu = await res.json();
  } catch (err) {
    el.name.textContent = "Menu error";
    el.desc.textContent = "The menu could not load. Open this site through a web server (see README).";
    return;
  }
  window.__arMenu = { get dish() { return currentDish; } };

  // ----- Currency -----
  let storage = null;
  try { storage = window.localStorage; } catch (e) { /* blocked */ }
  const params = new URLSearchParams(window.location.search);
  const currency = window.CurrencyManager.create(menu, { storage: storage, fetch: window.fetch.bind(window) });
  Object.keys(menu.currencies).forEach((code) => {
    const o = document.createElement("option");
    o.value = code; o.textContent = code; o.title = menu.currencies[code].name;
    el.currency.appendChild(o);
  });
  currency.set(currency.resolveInitial(params.get("cur")));

  function renderPrice() {
    if (!currentDish) return;
    const shown = currency.format(currentDish.priceUsd);
    el.price.textContent = shown;
    el.currency.value = currency.current;
    el.rate.textContent = currency.current === menu.baseCurrency ? "" :
      "Converted from " + currency.format(currentDish.priceUsd, menu.baseCurrency) + " · " +
      (currency.source === "live" ? "live rate" : "indicative rate") + ", " + (currency.asOf || "") + ". Final bill may differ.";
  }
  el.currency.addEventListener("change", () => currency.set(el.currency.value));
  currency.onChange(renderPrice);
  currency.refreshLive();

  // ----- Dishes -----
  menu.dishes.forEach((d) => {
    const o = document.createElement("option");
    o.value = d.id; o.textContent = d.name;
    el.dish.appendChild(o);
  });

  // Centre each loaded model on its base. Measured in the model's own parent space, so the
  // anchor position does not shift the result (measuring in world space did, and hid the dish).
  el.model.addEventListener("model-loaded", (e) => {
    const T = window.THREE;
    const mesh = (e.detail && e.detail.model) || el.model.getObject3D("mesh");
    if (!mesh || !T || !mesh.parent) return;
    mesh.position.set(0, 0, 0);
    mesh.updateMatrixWorld(true);
    const toLocal = new T.Matrix4().copy(mesh.parent.matrixWorld).invert();
    const box = new T.Box3().setFromObject(mesh).applyMatrix4(toLocal);
    if (box.isEmpty()) return;
    const c = box.getCenter(new T.Vector3());
    mesh.position.set(-c.x, -box.min.y, -c.z);
    window.ARFallbackManager.setDishHeight(box.max.y - box.min.y);
    if (currentDish) window.ARFallbackManager.place(el.anchor, currentDish, el.scene, el.model);
  });

  function showDish(dish, updateUrl) {
    currentDish = dish;
    el.dish.value = dish.id;
    el.name.textContent = dish.name;
    el.portion.textContent = dish.portionInfo;
    el.desc.textContent = dish.description;
    renderPrice();
    window.Placeholders.clear(el.model);
    el.model.removeAttribute("gltf-model");
    el.model.setAttribute("gltf-model", dish.modelUrl);
    window.GestureControls.setBaseScale(dish.scale);
    window.ARFallbackManager.place(el.anchor, dish, el.scene, el.model);
    window.TableAR.updateButton(dish);
    if (updateUrl) {
      const u = new URL(window.location.href);
      u.searchParams.set("dish", dish.id);
      window.history.replaceState(null, "", u);
    }
  }

  // If a dish's model file is missing, show a built-in stand-in so the scene is never empty
  el.model.addEventListener("model-error", (e) => {
    const src = e.detail && e.detail.src ? String(e.detail.src) : "";
    if (!currentDish || !src.endsWith(currentDish.modelUrl)) return;
    el.model.removeAttribute("gltf-model");
    window.Placeholders.build(el.model, currentDish.placeholderShape);
    if (!el.portion.textContent.includes("Preview model")) el.portion.textContent += " · Preview model";
  });

  el.dish.addEventListener("change", () => {
    const d = menu.dishes.find((x) => x.id === el.dish.value);
    if (d) showDish(d, true);
  });

  // ----- Camera check -----
  // If the camera picture never arrives, say so and offer a way to turn it on.
  const help = $("camera-help"), helpText = $("camera-help-text");
  function cameraLive() {
    const v = document.querySelector("video");
    return !!(v && v.videoWidth > 0 && v.readyState >= 2);
  }
  async function explainCamera() {
    let state = "unknown";
    try {
      if (navigator.permissions && navigator.permissions.query) {
        state = (await navigator.permissions.query({ name: "camera" })).state;
      }
    } catch (e) { /* not supported */ }
    if (state === "denied") {
      helpText.textContent = "Camera access is blocked for this page. In Chrome, open the menu (⋮), then Settings, Site settings, Camera, and allow it for this address. Then reload.";
      $("camera-retry").textContent = "Reload page";
      $("camera-retry").onclick = () => window.location.reload();
    } else {
      helpText.textContent = "The camera is not showing yet. Tap the button, allow the camera when Chrome asks, then the page reloads.";
      $("camera-retry").textContent = "Turn on camera";
      $("camera-retry").onclick = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
          stream.getTracks().forEach((t) => t.stop()); // permission granted; release the test stream
        } catch (e) { /* denied or busy: the reload below will show the same help */ }
        window.location.reload();
      };
    }
    help.hidden = false;
  }
  setTimeout(() => { if (!cameraLive()) explainCamera(); }, 5000);
  // Hide the help as soon as the picture arrives
  const watch = setInterval(() => { if (cameraLive()) { help.hidden = true; clearInterval(watch); } }, 1000);

  // ----- Start -----
  const first = menu.dishes.find((d) => d.id === (params.get("dish") || menu.defaultDishId)) || menu.dishes[0];
  window.TableAR.init(() => currentDish);
  window.GestureControls.init(el.model, first.scale);
  let mode = { label: "Camera overlay" };
  try { mode = await window.ARFallbackManager.detectMode(); } catch (e) { /* keep default */ }
  el.badge.textContent = mode.label;
  showDish(first, false);
  layout();
  setTimeout(layout, 1200); // after the camera has started and reported its size
})();
