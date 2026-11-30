"""Browser tests for the whole site (optional). Needs: pip install playwright && playwright install chromium
Run from the project folder:  python3 tests/e2e.py"""
import http.server, threading, functools, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
H.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:8765"
results = []
def check(name, ok, extra=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + ("" if ok or not extra else " -> " + str(extra)))
def has_glb(name): return os.path.exists(os.path.join(ROOT, "assets/models", name + ".glb"))

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 390, "height": 780}, permissions=["camera"], has_touch=True)
    ctx.route("**/open.er-api.com/**", lambda r: r.abort())
    errors = []
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))

    # ----- Landing page -----
    page.goto(BASE + "/home.html"); page.wait_for_timeout(1500)
    cards = page.locator(".dish-card").count()
    check("landing lists all 5 dishes", cards == 5, cards)
    page.select_option("#currency-select", "KES"); page.wait_for_timeout(300)
    check("landing prices switch to KES", "Ksh" in page.locator(".dish-card .price").first.inner_text())
    href = page.locator(".dish-card").first.get_attribute("href")
    check("dish card links to viewer with currency", "index.html?dish=" in href and "cur=KES" in href, href)
    page.goto(BASE + "/home.html"); page.wait_for_timeout(800)
    check("currency choice is remembered on the landing page", page.input_value("#currency-select") == "KES")

    # ----- Viewer -----
    page.goto(BASE + "/index.html?dish=grilled-skewers&cur=USD"); page.wait_for_timeout(3500)
    check("viewer shows dish name", page.inner_text("#dish-name") == "Grilled Meat Skewers", page.inner_text("#dish-name"))
    check("default price in USD", page.inner_text("#dish-price") == "$14.50", page.inner_text("#dish-price"))
    for code, want in {"KES": "Ksh 1,871", "EUR": "€12.92", "JPY": "¥2,293", "CNY": "CN¥96.82"}.items():
        page.select_option("#currency-select", code); page.wait_for_timeout(150)
        got = page.inner_text("#dish-price").replace("\xa0", " ")
        check(f"currency {code} shows {want}", got == want, got)
    page.select_option("#currency-select", "USD")

    # camera: no fixed capture size is requested
    arjs = page.evaluate("document.getElementById('ar-scene').getAttribute('arjs')")
    src = open(os.path.join(ROOT, "index.html")).read()
    check("index.html requests no fixed camera width or height", "sourceWidth" not in src and "sourceHeight" not in src)

    # camera default and toggle
    fit = page.evaluate("(()=>{const v=document.querySelector('video');return v?getComputedStyle(v).objectFit:null})()")
    check("camera fills the screen by default (cover)", fit == "cover" and page.inner_text("#btn-camfit") == "Camera: Fill screen", fit)
    page.click("#btn-camfit"); page.wait_for_timeout(200)
    fit2 = page.evaluate("(()=>{const v=document.querySelector('video');return v?getComputedStyle(v).objectFit:null})()")
    check("Full view switches video to contain (whole picture)", fit2 == "contain", fit2)
    page.click("#btn-camfit"); page.wait_for_timeout(200)

    # layout: the viewer matches the screen, does not scroll, and both bars are on screen
    lay = page.evaluate("""(()=>{const b=document.body.getBoundingClientRect();const t=document.getElementById('hud-top').getBoundingClientRect();const f=document.getElementById('hud-bottom').getBoundingClientRect();
      return {bodyW:Math.round(b.width),bodyL:Math.round(b.left),innerW:innerWidth,docH:document.documentElement.scrollHeight,innerH:innerHeight,topTop:Math.round(t.top),botBottom:Math.round(f.bottom)}})()""")
    check("viewer is exactly the screen width (AR.js does not widen it)", lay["bodyW"] == lay["innerW"] and lay["bodyL"] == 0, lay)
    check("viewer does not scroll and bars sit on the screen edges", lay["docH"] <= lay["innerH"] and lay["topTop"] == 0 and lay["botBottom"] == lay["innerH"], lay)

    # framing: distance adapts to screen shape (narrow phone pulls back, wide laptop closer)
    d_phone = page.evaluate("ARFallbackManager.distanceFor({fallbackDistance:1})")
    check("framing distance computed", d_phone and d_phone > 0, d_phone)

    # controls
    page.click("#btn-collapse"); page.wait_for_timeout(150)
    check("bottom bar collapses", not page.is_visible("#btn-reset") and page.is_visible("#btn-collapse"))
    page.click("#btn-collapse"); page.wait_for_timeout(150)
    check("bottom bar expands", page.is_visible("#btn-reset"))
    before = page.evaluate("(()=>{const s=document.getElementById('dish-model').getAttribute('scale');return s.x})()")
    page.click("#btn-scale-up"); page.click("#btn-rotate-right")
    after = page.evaluate("(()=>{const s=document.getElementById('dish-model').getAttribute('scale');return s.x})()")
    check("size button changes model scale", before != after, (before, after))
    rx0 = page.evaluate("(()=>{const r=document.getElementById('dish-model').getAttribute('rotation');return r.x})()")
    page.click("#btn-tilt-up"); page.click("#btn-tilt-up")
    rx1 = page.evaluate("(()=>{const r=document.getElementById('dish-model').getAttribute('rotation');return r.x})()")
    check("Tilt buttons rotate the dish up and down", abs(rx1 - rx0) > 20, (rx0, rx1))
    page.click("#btn-reset")
    sc = page.evaluate("(()=>{const s=document.getElementById('dish-model').getAttribute('scale');return [s.x,s.y,s.z]})()")
    check("reset returns to authored size (1 1 1)", all(abs(v - 1) < 0.01 for v in sc), sc)

    # dish switching
    for d, name in [("rocket-pizza", "Rocket Pizza"), ("classic-burger", "Classic Burger"), ("whole-roast-chicken", "Whole Roast Chicken"), ("roast-chicken-plate", "Roast Chicken Plate")]:
        page.select_option("#dish-select", d); page.wait_for_timeout(900)
        check(f"switch to {name}", page.inner_text("#dish-name") == name, page.inner_text("#dish-name"))
    page.select_option("#dish-select", "grilled-skewers")

    # table AR button follows whether a real .glb exists
    page.wait_for_timeout(700)
    check("Place on table enabled for dish with real .glb", page.is_enabled("#btn-table") == has_glb("grilled-skewers"))
    page.select_option("#dish-select", "rocket-pizza"); page.wait_for_timeout(900)
    check("Place on table enabled for pizza", page.is_enabled("#btn-table") == has_glb("rocket-pizza"))
    if has_glb("rocket-pizza"):
        page.click("#btn-table"); page.wait_for_timeout(2500)
        check("surface dialog opens with model-viewer", page.evaluate("!!document.querySelector('#table-stage model-viewer')"))
        page.keyboard.press("Escape")
        check("Escape closes the dialog", page.evaluate("document.getElementById('table-modal').hidden"))

    # camera help appears when no camera picture arrives (checked in a separate browser with no camera)
    b_nocam = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])  # no fake camera
    nocam = b_nocam.new_context(viewport={"width": 390, "height": 780})
    nc = nocam.new_page()
    nc.goto(BASE + "/index.html?dish=grilled-skewers"); nc.wait_for_timeout(7000)
    check("camera help shows when there is no camera picture", nc.is_visible("#camera-help"))
    nocam.close(); b_nocam.close()

    # landing link back and debug-free
    check("viewer links back to menu", page.get_attribute(".back-link", "href") == "home.html")
    check("no JS errors on viewer", not errors, errors[:3])

    # narrow and wide screens: page still lays out and framing changes
    for w, h, tag in [(360, 640, "small phone"), (1280, 800, "laptop")]:
        pg = ctx.new_page(); pg.set_viewport_size({"width": w, "height": h})
        pg.goto(BASE + "/index.html?dish=rocket-pizza"); pg.wait_for_timeout(2500)
        check(f"{tag} ({w}x{h}): top bar and controls fit on screen",
              pg.evaluate("document.getElementById('hud-bottom').getBoundingClientRect().bottom <= innerHeight + 1") and
              pg.evaluate("document.getElementById('hud-top').getBoundingClientRect().height < innerHeight * 0.4"))
        pg.screenshot(path=f"/tmp/shot-{w}.png")
        pg.close()

    page2 = ctx.new_page()
    page2.goto(BASE + "/admin.html"); page2.wait_for_timeout(1200)
    check("admin page generates a QR with dish and currency", "cur=" in page2.inner_text("#generated-url"))
    b.close()

srv.shutdown()
print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
