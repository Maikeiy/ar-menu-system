// Unit tests for js/currency.js. Run with:  node --test tests/
const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const CM = require(path.join("..", "js", "currency.js"));
const menu = require(path.join("..", "config", "menu.json"));

const memStore = () => {
  const m = {};
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; }, _m: m };
};
const mk = (over, env) => CM.create(Object.assign({}, menu, over || {}), env || { storage: memStore() });

test("supports exactly the five required currencies", () => {
  assert.deepStrictEqual(mk().codes.sort(), ["CNY", "EUR", "JPY", "KES", "USD"]);
});

test("USD base price formats unchanged", () => {
  assert.strictEqual(mk().format(14.5, "USD"), "$14.50");
});

test("KES conversion uses whole shillings", () => {
  const out = mk().format(14.5, "KES");
  assert.match(out, /^Ksh\s1,871$/);     // 14.5 * 129 = 1870.5, rounded to whole shillings
});

test("JPY has no decimals", () => {
  const out = mk().format(14.5, "JPY");
  assert.match(out, /^¥2,293$/);        // 14.5 * 158.14 = 2292.03
});

test("EUR and CNY keep two decimals", () => {
  assert.match(mk().format(14.5, "EUR"), /€12\.92/);   // 12.9195
  assert.match(mk().format(14.5, "CNY"), /CN¥96\.82/);  // 96.8165
});

test("JPY and CNY symbols are distinguishable", () => {
  const c = mk();
  assert.ok(c.format(10, "JPY").startsWith("¥"));
  assert.ok(c.format(10, "CNY").startsWith("CN¥"));
});

test("URL parameter wins over saved preference; invalid values are ignored", () => {
  const s = memStore(); s.setItem("armenu.currency", "EUR");
  const c = mk({}, { storage: s });
  assert.strictEqual(c.resolveInitial("kes"), "KES");
  assert.strictEqual(c.resolveInitial(null), "EUR");
  assert.strictEqual(c.resolveInitial("XXX"), "EUR");
  assert.strictEqual(mk().resolveInitial("<script>"), "USD");
});

test("set() persists choice and rejects unknown codes", () => {
  const s = memStore(); const c = mk({}, { storage: s });
  assert.strictEqual(c.set("JPY"), true);
  assert.strictEqual(s._m["armenu.currency"], "JPY");
  assert.strictEqual(c.set("GBP"), false);
  assert.strictEqual(c.current, "JPY");
});

test("onChange listeners fire on set()", () => {
  const c = mk(); let seen = null;
  c.onChange((x) => { seen = x; });
  c.set("EUR");
  assert.strictEqual(seen, "EUR");
});

test("works when storage throws (private browsing)", () => {
  const bad = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  const c = mk({}, { storage: bad });
  assert.strictEqual(c.set("EUR"), true);
  assert.strictEqual(c.resolveInitial(null), "EUR");
});

test("live rates are applied when the feed succeeds", async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => ({ result: "success", rates: { KES: 130, EUR: 0.9, JPY: 150, CNY: 7 } }) });
  const c = mk({}, { storage: memStore(), fetch: fakeFetch, now: () => Date.parse("2026-11-27T10:00:00Z") });
  assert.strictEqual(await c.refreshLive(), true);
  assert.strictEqual(c.source, "live");
  assert.strictEqual(c.asOf, "2026-11-27");
  assert.strictEqual(c.convert(10, "KES"), 1300);
  assert.strictEqual(c.convert(10, "USD"), 10);
});

test("falls back to built-in rates when the feed fails or returns junk", async () => {
  const c1 = mk({}, { storage: memStore(), fetch: async () => { throw new Error("offline"); } });
  assert.strictEqual(await c1.refreshLive(), false);
  assert.strictEqual(c1.source, "static");
  assert.strictEqual(c1.convert(10, "KES"), 1290);
  const c2 = mk({}, { storage: memStore(), fetch: async () => ({ ok: true, json: async () => ({ result: "error" }) }) });
  assert.strictEqual(await c2.refreshLive(), false);
  const c3 = mk({}, { storage: memStore(), fetch: async () => ({ ok: true, json: async () => ({ result: "success", rates: { KES: -5, EUR: "x" } }) }) });
  assert.strictEqual(await c3.refreshLive(), false);
  assert.strictEqual(c3.convert(10, "KES"), 1290);
});

test("liveRates:false never calls the network", async () => {
  let called = false;
  const c = mk({ liveRates: false }, { storage: memStore(), fetch: async () => { called = true; } });
  await c.refreshLive();
  assert.strictEqual(called, false);
});

test("menu.json: every dish has a numeric USD price and a known placeholder shape", () => {
  const shapes = ["bowl", "bowl-salmon", "steak", "cake", "pizza"];
  menu.dishes.forEach((d) => {
    assert.strictEqual(typeof d.priceUsd, "number", d.id);
    assert.ok(d.priceUsd > 0, d.id);
    assert.ok(shapes.includes(d.placeholderShape), d.id);
  });
  assert.strictEqual(new Set(menu.dishes.map((d) => d.id)).size, menu.dishes.length);
  assert.ok(menu.dishes.some((d) => d.id === menu.defaultDishId));
});
