// Landing page: lists the dishes and shares the currency choice with the viewer.
(async function () {
  const $ = (id) => document.getElementById(id);
  let menu;
  try {
    const res = await fetch("config/menu.json");
    if (!res.ok) throw new Error("HTTP " + res.status);
    menu = await res.json();
  } catch (e) {
    $("dish-grid").innerHTML = '<p class="lead">The menu could not load. Open this site through a web server (see README).</p>';
    return;
  }

  let storage = null;
  try { storage = window.localStorage; } catch (e) { /* blocked */ }
  const params = new URLSearchParams(window.location.search);
  const currency = window.CurrencyManager.create(menu, { storage: storage, fetch: window.fetch.bind(window) });
  const select = $("currency-select");
  menu.currencies && Object.keys(menu.currencies).forEach((code) => {
    const o = document.createElement("option");
    o.value = code; o.textContent = code + " · " + menu.currencies[code].name;
    select.appendChild(o);
  });
  currency.set(currency.resolveInitial(params.get("cur")));
  select.value = currency.current;

  $("restaurant-name").textContent = menu.restaurantName || "Our menu";
  document.title = (menu.restaurantName || "Menu") + " · AR menu";
  $("start-link").href = "index.html?dish=" + encodeURIComponent(menu.defaultDishId) + "&cur=" + encodeURIComponent(currency.current);

  function renderCards() {
    const grid = $("dish-grid");
    grid.innerHTML = "";
    menu.dishes.forEach((d) => {
      const a = document.createElement("a");
      a.className = "dish-card";
      a.href = "index.html?dish=" + encodeURIComponent(d.id) + "&cur=" + encodeURIComponent(currency.current);
      a.innerHTML =
        '<h2></h2><span class="portion"></span><p class="desc"></p><span class="price"></span><span class="cta">View in 3D →</span>';
      a.querySelector("h2").textContent = d.name;
      a.querySelector(".portion").textContent = d.portionInfo;
      a.querySelector(".desc").textContent = d.description;
      a.querySelector(".price").textContent = currency.format(d.priceUsd);
      grid.appendChild(a);
    });
    $("start-link").href = "index.html?dish=" + encodeURIComponent(menu.defaultDishId) + "&cur=" + encodeURIComponent(currency.current);
    const note = $("rate-note");
    note.textContent = currency.current === menu.baseCurrency ? "" :
      (currency.source === "live" ? "Live rate" : "Indicative rate") + ", " + (currency.asOf || "");
  }

  select.addEventListener("change", () => currency.set(select.value));
  currency.onChange(() => { select.value = currency.current; renderCards(); });
  renderCards();
  currency.refreshLive();
})();
