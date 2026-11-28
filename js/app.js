// Main customer AR viewer controller
(async function () {
  const $ = (id) => document.getElementById(id);
  const nameEl = $("dish-name");
  const priceEl = $("dish-price");
  const portionEl = $("dish-portion");
  const descEl = $("dish-description");
  const badgeEl = $("ar-mode-badge");
  const modelEl = $("dish-model");
  const anchorEl = $("dish-anchor");
  const guidanceBanner = $("guidance-banner");
  const guidanceText = $("guidance-text");
  const currencySelect = $("currency-select");
  const dishSelect = $("dish-select");
  const rateNote = $("rate-note");
  const hud = $("hud-top");

  $("dismiss-guidance").addEventListener("click", () => { guidanceBanner.style.display = "none"; });

  // Camera view: default to Fit so the whole camera frame is shown without portrait crop/zoom
  const camBtn = $("btn-camfit");
  function setCamFit(fit) {
    document.body.classList.toggle("cam-fit", fit);
    camBtn.textContent = fit ? "Camera: Fit" : "Camera: Fill";
    camBtn.setAttribute("aria-pressed", String(fit));
    try { window.localStorage.setItem("armenu.camfit", fit ? "1" : "0"); } catch (e) { /* ignore */ }
  }
  camBtn.addEventListener("click", () => setCamFit(!document.body.classList.contains("cam-fit")));
  try {
    const savedFit = window.localStorage.getItem("armenu.camfit");
    setCamFit(savedFit === null ? true : savedFit === "1");
  } catch (e) {
    setCamFit(true);
  }

  // Collapse the bottom bar so it never covers the dish
  const bottomBar = $("hud-bottom");
  const collapseBtn = $("btn-collapse");
  collapseBtn.addEventListener("click", () => {
    const collapsed = bottomBar.classList.toggle("collapsed");
    collapseBtn.textContent = collapsed ? "▴ Show controls" : "▾ Hide controls";
    collapseBtn.setAttribute("aria-expanded", String(!collapsed));
  });

  // Keep the guidance banner just below the top HUD, whatever its height
  function syncHudHeight() { document.documentElement.style.setProperty("--hud-h", hud.offsetHeight + "px"); }
  syncHudHeight();
  function handleViewportChange() {
    syncHudHeight();
    if (window.ARFallbackManager) {
      window.ARFallbackManager.applyViewportCamera($("ar-scene"));
      if (currentDish && anchorEl && modeInfo) {
        const z = (window.GestureControls && window.GestureControls.state && window.GestureControls.state.zoom) || 1;
        window.ARFallbackManager.applyPlacement(anchorEl, currentDish, z);
      }
    }
  }
  window.addEventListener("resize", handleViewportChange);
  window.addEventListener("orientationchange", () => setTimeout(handleViewportChange, 150));

  let menuData, currency, currentDish, modeInfo;
  let gesturesReady = false;

  try {
    const response = await fetch("config/menu.json");
    if (!response.ok) throw new Error("Could not load config/menu.json");
    menuData = await response.json();
  } catch (err) {
    console.error(err);
    nameEl.textContent = "Menu error";
    descEl.textContent = "Unable to load dish data. Open this project through a web server (see README), not by double-clicking the file.";
    return;
  }

  const params = new URLSearchParams(window.location.search);

  // ---------- Currency ----------
  let storage = null;
  try { storage = window.localStorage; } catch (e) { /* storage blocked */ }
  currency = window.CurrencyManager.create(menuData, { storage: storage, fetch: window.fetch.bind(window) });

  currency.codes.forEach((code) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = code;
    opt.title = menuData.currencies[code].name;
    currencySelect.appendChild(opt);
  });
  currency.set(currency.resolveInitial(params.get("cur")));
  currencySelect.value = currency.current;

  function formatAsOf(iso) {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00Z");
    return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }

  function renderPrice() {
    if (!currentDish) return;
    priceEl.textContent = currency.format(currentDish.priceUsd);
    priceEl.setAttribute("aria-label", "Price " + currency.format(currentDish.priceUsd) + " " + currency.current);
    currencySelect.value = currency.current;
    if (currency.current === menuData.baseCurrency) {
      rateNote.textContent = "";
    } else {
      const kind = currency.source === "live" ? "Live rate" : "Indicative rate";
      rateNote.textContent = "Converted from " + currency.format(currentDish.priceUsd, menuData.baseCurrency) +
        " · " + kind + ", " + formatAsOf(currency.asOf) + ". Final bill may differ.";
    }
  }

  currencySelect.addEventListener("change", () => currency.set(currencySelect.value));
  currency.onChange(renderPrice);
  currency.refreshLive(); // non-blocking; keeps the built-in rates if offline

  // ---------- Dish ----------
  menuData.dishes.forEach((d) => {
    const opt = document.createElement("option");
    opt.value = d.id;
    opt.textContent = d.name;
    dishSelect.appendChild(opt);
  });

  // Normalize loaded GLB pivot so models with negative Y bounds or off-center pivots sit centered in view
  modelEl.addEventListener("model-loaded", (e) => {
    const mesh = (e.detail && e.detail.model) || modelEl.getObject3D("mesh");
    if (!mesh || !window.THREE) return;
    mesh.position.set(0, 0, 0);
    mesh.updateMatrixWorld(true);
    const box = new window.THREE.Box3().setFromObject(mesh);
    if (!box.isEmpty()) {
      const center = box.getCenter(new window.THREE.Vector3());
      mesh.position.set(-center.x, -box.min.y, -center.z);
    }
  });

  function showDish(dish, updateUrl) {
    currentDish = dish;
    dishSelect.value = dish.id;
    nameEl.textContent = dish.name;
    portionEl.textContent = dish.portionInfo;
    descEl.textContent = dish.description;
    renderPrice();
    syncHudHeight();

    window.Placeholders.clear(modelEl);
    modelEl.removeAttribute("gltf-model");
    if (modeInfo) window.ARFallbackManager.applyPlacement(anchorEl, dish, 1);
    modelEl.setAttribute("gltf-model", dish.modelUrl);

    if (gesturesReady) window.GestureControls.setBaseScale(dish.scale);
    if (window.TableAR) window.TableAR.updateButton(dish);
    if (updateUrl) {
      const u = new URL(window.location.href);
      u.searchParams.set("dish", dish.id);
      window.history.replaceState(null, "", u);
    }
  }

  // Fallback preview if the .glb is missing, so the scene is never empty
  modelEl.addEventListener("model-error", (e) => {
    const src = e.detail && e.detail.src ? String(e.detail.src) : "";
    if (!currentDish || !src.endsWith(currentDish.modelUrl)) return; // stale event from a previous dish
    console.warn("GLB model not found at:", currentDish.modelUrl, "- using preview model");
    modelEl.removeAttribute("gltf-model");
    window.Placeholders.build(modelEl, currentDish.placeholderShape);
    if (!portionEl.textContent.includes("Preview model")) portionEl.textContent += " • Preview model";
  });

  dishSelect.addEventListener("change", () => {
    const d = menuData.dishes.find((x) => x.id === dishSelect.value);
    if (d) showDish(d, true);
  });

  // ---------- AR mode ----------
  const requestedId = params.get("dish") || menuData.defaultDishId;
  const firstDish = menuData.dishes.find((d) => d.id === requestedId) || menuData.dishes[0];
  currentDish = firstDish;
  renderPrice();
  nameEl.textContent = firstDish.name;
  portionEl.textContent = firstDish.portionInfo;
  descEl.textContent = firstDish.description;
  syncHudHeight();

  try {
    modeInfo = await window.ARFallbackManager.detectMode();
  } catch (e) {
    modeInfo = { mode: "camera-overlay", label: "Camera overlay" };
  }
  badgeEl.textContent = modeInfo.label;
  if (modeInfo.mode === "ios-fixed-distance") {
    guidanceText.textContent = "iOS mode: the dish is placed at a true-to-scale viewing distance. Drag to rotate or use the buttons below.";
  }

  window.TableAR.init(() => currentDish);
  showDish(firstDish, false);
  window.GestureControls.init(modelEl, firstDish.scale, {
    anchorEl: anchorEl,
    getDish: () => currentDish
  });
  gesturesReady = true;

  // Expose a tiny hook so automated tests can read state
  window.__arMenu = { get dish() { return currentDish; }, currency: currency };
})();
