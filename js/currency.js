// Currency conversion + formatting for the AR menu.
// Prices are stored once in the base currency (USD) in config/menu.json and
// converted at display time. Static rates ship with the app so it works offline;
// when liveRates is true the app also tries a live rate feed and falls back silently.
(function (root) {
  const LIVE_URL = "https://open.er-api.com/v6/latest/USD";
  const CACHE_KEY = "armenu.rates.v1";
  const PREF_KEY = "armenu.currency";
  const CACHE_MS = 12 * 60 * 60 * 1000;

  function createCurrencyManager(config, env) {
    env = env || {};
    const storage = env.storage || null;
    const fetchFn = env.fetch || null;
    const now = env.now || (() => Date.now());
    const codes = Object.keys(config.currencies);
    const base = config.baseCurrency || "USD";
    const rates = {};
    codes.forEach((c) => { rates[c] = config.currencies[c].rate; });
    let current = codes.includes(config.defaultCurrency) ? config.defaultCurrency : base;
    let source = "static";
    let asOf = config.ratesAsOf || "";
    const listeners = [];

    function safeGet(key) {
      try { return storage ? storage.getItem(key) : null; } catch (e) { return null; }
    }
    function safeSet(key, val) {
      try { if (storage) storage.setItem(key, val); } catch (e) { /* private mode */ }
    }

    function isValid(code) { return typeof code === "string" && codes.includes(code.toUpperCase()); }

    // Priority: ?cur= in the QR link, then the customer's last choice, then the menu default.
    function resolveInitial(urlCode) {
      if (isValid(urlCode)) return urlCode.toUpperCase();
      const saved = safeGet(PREF_KEY);
      if (isValid(saved)) return saved.toUpperCase();
      return current;
    }

    function set(code) {
      if (!isValid(code)) return false;
      current = code.toUpperCase();
      safeSet(PREF_KEY, current);
      listeners.forEach((fn) => fn(current));
      return true;
    }

    function convert(baseAmount, code) {
      const c = (code || current).toUpperCase();
      return baseAmount * rates[c];
    }

    function format(baseAmount, code) {
      const c = (code || current).toUpperCase();
      const meta = config.currencies[c];
      const value = convert(baseAmount, c);
      try {
        return new Intl.NumberFormat(meta.locale, {
          style: "currency",
          currency: c,
          minimumFractionDigits: meta.decimals,
          maximumFractionDigits: meta.decimals
        }).format(value);
      } catch (e) {
        return c + " " + value.toFixed(meta.decimals);
      }
    }

    function applyRates(obj, stamp) {
      let ok = false;
      codes.forEach((c) => {
        const r = obj[c];
        if (typeof r === "number" && r > 0 && isFinite(r)) { rates[c] = r; ok = true; }
      });
      if (ok) {
        rates[base] = 1;
        source = "live";
        asOf = stamp;
        listeners.forEach((fn) => fn(current));
      }
      return ok;
    }

    // Try cache first, then network (3 s timeout). Never throws.
    async function refreshLive() {
      if (!config.liveRates) return false;
      const cached = safeGet(CACHE_KEY);
      if (cached) {
        try {
          const c = JSON.parse(cached);
          if (now() - c.t < CACHE_MS && applyRates(c.rates, c.stamp)) return true;
        } catch (e) { /* ignore bad cache */ }
      }
      if (!fetchFn) return false;
      try {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
        const res = await fetchFn(LIVE_URL, ctrl ? { signal: ctrl.signal } : undefined);
        if (timer) clearTimeout(timer);
        if (!res.ok) return false;
        const data = await res.json();
        if (data.result !== "success" || !data.rates) return false;
        const stamp = new Date(now()).toISOString().slice(0, 10);
        if (applyRates(data.rates, stamp)) {
          safeSet(CACHE_KEY, JSON.stringify({ t: now(), stamp: stamp, rates: data.rates }));
          return true;
        }
      } catch (e) { /* offline or blocked: keep static rates */ }
      return false;
    }

    return {
      codes: codes,
      isValid: isValid,
      resolveInitial: resolveInitial,
      get current() { return current; },
      get source() { return source; },
      get asOf() { return asOf; },
      get ratesSource() { return config.ratesSource || ""; },
      set: set,
      convert: convert,
      format: format,
      refreshLive: refreshLive,
      onChange: (fn) => listeners.push(fn),
      label: (c) => c + " – " + config.currencies[c].name
    };
  }

  const api = { create: createCurrencyManager };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CurrencyManager = api;
})(typeof window !== "undefined" ? window : globalThis);
