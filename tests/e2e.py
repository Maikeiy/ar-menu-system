"""End-to-end browser test (optional). Needs: pip install playwright && playwright install chromium
Run from the project root:  python3 tests/e2e.py
Starts a local server, opens the viewer and admin page with a fake camera, and checks the
currency switcher, dish switching, fallback models and QR generation."""
import http.server, threading, functools, sys, os
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
handler.log_message = lambda *a, **k: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:8765"
results = []
def check(name, cond, extra=""):
    results.append(cond); print(("PASS " if cond else "FAIL ") + name + (" -> " + str(extra) if extra and not cond else ""))

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    ctx = b.new_context(viewport={"width": 390, "height": 780}, permissions=["camera"], has_touch=True)
    ctx.route("**/open.er-api.com/**", lambda r: r.abort())   # force offline rates
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text and "ERR_FAILED" not in m.text and "glb" not in m.text.lower() else None)

    page.goto(BASE + "/index.html?dish=grilled-skewers")
    page.wait_for_function("document.getElementById('ar-mode-badge').textContent !== 'Checking AR...'", timeout=20000)
    page.wait_for_timeout(2500)
    check("viewer loads dish name", page.inner_text("#dish-name") == "Grilled Meat Skewers", page.inner_text("#dish-name"))
    check("default price is USD", page.inner_text("#dish-price") == "$14.50", page.inner_text("#dish-price"))
    expected = {"KES": "Ksh 1,871", "EUR": "€12.92", "JPY": "¥2,293", "CNY": "CN¥96.82", "USD": "$14.50"}
    for code, want in expected.items():
        page.select_option("#currency-select", code)
        got = page.inner_text("#dish-price")
        check(f"switch to {code} shows {want}", got.replace("\xa0", " ") == want, got)
    page.select_option("#currency-select", "EUR")
    check("rate note shown for non-USD", "Converted from $14.50" in page.inner_text("#rate-note"), page.inner_text("#rate-note"))
    page.reload(); page.wait_for_timeout(2000)
    check("currency choice survives reload", page.input_value("#currency-select") == "EUR")
    page.goto(BASE + "/index.html?dish=rocket-pizza&cur=JPY"); page.wait_for_timeout(2500)
    check("?cur=JPY from QR link applies", page.inner_text("#dish-price") == "¥2,372", page.inner_text("#dish-price"))
    check("?dish=rocket-pizza applies", "Pizza" in page.inner_text("#dish-name"))

    for did, label, glb in [("grilled-skewers","Skewers","grilled-skewers"),("roast-chicken-plate","Plate","roast-chicken-plate"),("rocket-pizza","Pizza","rocket-pizza"),("classic-burger","Burger","classic-burger"),("whole-roast-chicken","Whole","whole-roast-chicken")]:
        page.select_option("#dish-select", did); page.wait_for_timeout(1800)
        path = os.path.join(ROOT, "assets/models", glb + ".glb")
        kids = page.evaluate("document.getElementById('dish-model').children.length")
        has_gltf = page.evaluate("!!document.getElementById('dish-model').getAttribute('gltf-model')")
        valid = os.path.exists(path) and open(path, "rb").read(4) == b"glTF"
        if valid:
            check(f"{did}: real .glb is loaded, no preview needed", has_gltf and kids == 0 and label in page.inner_text("#dish-name"), (has_gltf, kids))
        else:
            check(f"{did}: preview model built ({kids} parts) when .glb is missing or invalid", kids >= 3 and not has_gltf and label in page.inner_text("#dish-name"), (kids, has_gltf))
    check("preview-model tag shown when any dish uses a preview", "Preview model" in page.inner_text("#dish-portion") or all(os.path.exists(os.path.join(ROOT, "assets/models", g + ".glb")) for g in ["whole-roast-chicken"]))
    sc = page.evaluate("(() => { const s = document.getElementById('dish-model').getAttribute('scale'); return [s.x, s.y, s.z]; })()")
    check("reset returns to 1:1", sc == [1, 1, 1], sc)
    check("camera video feed element present", page.evaluate("!!document.querySelector('video')"))
    check("viewport zoom not disabled", "user-scalable=no" not in page.evaluate("document.querySelector('meta[name=viewport]').content"))
    # camera Fit (default) / Fill toggle + Zoom out / in controls
    fit = page.evaluate("(()=>{const v=document.querySelector('video');const r=v.getBoundingClientRect();return [document.body.classList.contains('cam-fit'),Math.round(r.width),Math.round(r.left),getComputedStyle(v).objectFit]})()")
    check("Camera: Fit is active by default (no crop)", fit[0] and fit[1] == 390 and fit[2] == 0 and fit[3] == "contain", fit)
    page.click("#btn-camfit"); page.wait_for_timeout(300)
    check("Camera: Fill toggles full-screen crop", not page.evaluate("document.body.classList.contains('cam-fit')"))
    page.click("#btn-camfit"); page.wait_for_timeout(300)
    check("Camera: Fit restores full frame", page.evaluate("document.body.classList.contains('cam-fit')"))
    z_before = page.evaluate("document.getElementById('dish-anchor').getAttribute('position').z")
    page.click("#btn-zoom-out"); page.wait_for_timeout(150)
    z_after = page.evaluate("document.getElementById('dish-anchor').getAttribute('position').z")
    check("Zoom out moves dish further back", z_after < z_before, (z_before, z_after))
    page.click("#btn-reset"); page.wait_for_timeout(150)
    z_reset = page.evaluate("document.getElementById('dish-anchor').getAttribute('position').z")
    check("Reset restores default camera distance", z_reset == z_before, (z_before, z_reset))
    # collapsible bottom bar
    page.click("#btn-collapse")
    check("controls collapse to a slim handle", not page.is_visible("#btn-reset") and page.is_visible("#btn-collapse"))
    page.click("#btn-collapse")
    check("controls expand again", page.is_visible("#btn-reset"))
    # surface placement button follows whether the dish has a real .glb
    for did, expect_enabled in [("rocket-pizza", os.path.exists(os.path.join(ROOT, "assets/models/rocket-pizza.glb"))), ("classic-burger", os.path.exists(os.path.join(ROOT, "assets/models/classic-burger.glb")))]:
        page.select_option("#dish-select", did); page.wait_for_timeout(1500)
        check(f"Place-on-table button for {did} enabled only when .glb exists", page.is_enabled("#btn-table") == expect_enabled, page.is_enabled("#btn-table"))
    if os.path.exists(os.path.join(ROOT, "assets/models/rocket-pizza.glb")):
        page.select_option("#dish-select", "rocket-pizza"); page.wait_for_timeout(1200)
        page.click("#btn-table"); page.wait_for_timeout(2500)
        check("surface dialog opens and model-viewer loads", page.evaluate("!!customElements.get('model-viewer') && !!document.querySelector('#table-stage model-viewer')"))
        page.screenshot(path="/tmp/table.png")
        page.keyboard.press("Escape")
        check("Escape closes the dialog", page.evaluate("document.getElementById('table-modal').hidden"))
    else:
        page.select_option("#dish-select", "classic-burger"); page.wait_for_timeout(800)
        check("note explains why button is disabled", "3D file" in page.inner_text("#table-note"))
    page.screenshot(path="/tmp/viewer.png")
    check("no JS errors in viewer", not errors, errors[:3])

    admin = ctx.new_page(); aerr = []
    admin.on("pageerror", lambda e: aerr.append(str(e)))
    admin.goto(BASE + "/admin.html"); admin.wait_for_timeout(1500)
    admin.select_option("#currency-select", "KES"); admin.select_option("#dish-select", "rocket-pizza"); admin.wait_for_timeout(500)
    url = admin.inner_text("#generated-url")
    check("admin QR URL encodes dish and currency", "dish=rocket-pizza&cur=KES" in url, url)
    check("no template placeholder text on admin page", "your-domain" not in admin.content())
    check("admin QR rendered", admin.evaluate("!!document.querySelector('#qr-container canvas, #qr-container img')"))
    admin.fill("#base-url-input", "http://example.com/index.html"); admin.click("#btn-generate-qr")
    check("admin warns on non-HTTPS base", "HTTPS" in admin.inner_text("#generated-url"))
    admin.screenshot(path="/tmp/admin.png")
    check("no JS errors in admin", not aerr, aerr[:3])
    b.close()

srv.shutdown()
print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
