// Admin QR code generator using qrcode.js
(async function () {
  const baseUrlInput = document.getElementById("base-url-input");
  const dishSelect = document.getElementById("dish-select");
  const currencySelect = document.getElementById("currency-select");
  const qrContainer = document.getElementById("qr-container");
  const qrDishLabel = document.getElementById("qr-dish-label");
  const generatedUrlBox = document.getElementById("generated-url");
  const testLink = document.getElementById("btn-test-link");

  // Default base URL: this folder + index.html
  const defaultBase = window.location.href.replace(/admin\.html.*$/, "index.html");
  const SAVED_KEY = "armenu.adminBase";
  let savedBase = null;
  try { savedBase = window.localStorage.getItem(SAVED_KEY); } catch (e) { /* storage blocked */ }
  baseUrlInput.value = savedBase || defaultBase;

  let menu = null;
  let dishes = [];

  try {
    const res = await fetch("config/menu.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    menu = await res.json();
    dishes = menu.dishes || [];

    dishes.forEach((dish) => {
      const opt = document.createElement("option");
      opt.value = dish.id;
      opt.textContent = `${dish.name} (${dish.id})`;
      dishSelect.appendChild(opt);
    });

    Object.keys(menu.currencies || {}).forEach((code) => {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = `${code} – ${menu.currencies[code].name}`;
      currencySelect.appendChild(opt);
    });
    if (menu.defaultCurrency) currencySelect.value = menu.defaultCurrency;
  } catch (err) {
    qrDishLabel.textContent = "Could not load config/menu.json. Open this page through a web server.";
    return;
  }

  function buildQR() {
    const dish = dishes.find((d) => d.id === dishSelect.value);
    if (!dish) return;

    const cleanBase = baseUrlInput.value.trim() || defaultBase;
    try { window.localStorage.setItem(SAVED_KEY, cleanBase); } catch (e) { /* ignore */ }
    if (!/^https:\/\//i.test(cleanBase) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(cleanBase)) {
      generatedUrlBox.textContent = "Warning: phone cameras only work on HTTPS pages. Host the viewer on an https:// address before printing codes.";
    } else {
      generatedUrlBox.textContent = "";
    }

    const separator = cleanBase.includes("?") ? "&" : "?";
    const cur = currencySelect.value;
    const fullUrl = `${cleanBase}${separator}dish=${encodeURIComponent(dish.id)}&cur=${encodeURIComponent(cur)}`;

    qrContainer.innerHTML = "";
    new QRCode(qrContainer, {
      text: fullUrl,
      width: 220,
      height: 220,
      colorDark: "#0f172a",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });

    qrDishLabel.textContent = `${dish.name} — ${dish.portionInfo}`;
    generatedUrlBox.textContent = (generatedUrlBox.textContent ? generatedUrlBox.textContent + "\n" : "") + fullUrl;
    testLink.href = `index.html?dish=${encodeURIComponent(dish.id)}&cur=${encodeURIComponent(cur)}`;
  }

  document.getElementById("btn-generate-qr").addEventListener("click", buildQR);
  dishSelect.addEventListener("change", buildQR);
  currencySelect.addEventListener("change", buildQR);

  document.getElementById("btn-download-qr").addEventListener("click", () => {
    const canvas = qrContainer.querySelector("canvas");
    const img = qrContainer.querySelector("img");
    const dataUrl = canvas ? canvas.toDataURL("image/png") : img ? img.src : null;
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `qr-${dishSelect.value}-${currencySelect.value}.png`;
    link.click();
  });

  if (dishes.length > 0) buildQR();
})();
