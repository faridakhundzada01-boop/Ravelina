import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def verify_atelier(page, width):
    expect(page.get_by_role("heading", name="Stilini özün biç.")).to_be_visible()
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Landing overflow"
    thread = page.locator(".stitch-thread .strand")
    expect(thread).to_have_attribute("stroke-dashoffset", "0")
    expect(page.locator(".stitch-needle")).to_be_hidden()
    expect(page.locator(".opening")).to_be_hidden()
    assert not page.locator(".loose-thread path").evaluate("el => el.getAnimations().length")

    page.keyboard.press("Tab")
    expect(page.locator(".skip-link")).to_be_focused()
    header = page.locator("header")
    for item in header.locator("a:visible, select").all():
        page.keyboard.press("Tab")
        expect(item).to_be_focused()
    expect(header.get_by_role("link", name="Daxil ol")).to_have_attribute("href", "/sign-in")
    expect(header.get_by_role("link", name="Qeydiyyatdan keç")).to_have_attribute("href", "/sign-up")
    page.get_by_role("combobox", name="Dil").select_option("en")
    expect(page.get_by_role("heading", name="Make it your style.")).to_be_visible()
    for area in [header, page.locator("footer")]:
        for action in ["Sign in", "Sign up"]:
            expect(area.get_by_role("link", name=action)).to_have_attribute(
                "href", "/" + action.lower().replace(" ", "-") + "?lang=en")
    page.screenshot(path=f"artifacts/landing-{width}.png", full_page=True, animations="disabled")

    page.locator(".cover").get_by_role("button", name="Next look").click()
    expect(page.locator(".cover .noir")).to_be_visible()
    page.get_by_role("link", name="3D form").click()
    slider = page.get_by_role("slider", name="Rotate dress form")
    slider.press("ArrowRight")
    expect(slider).to_have_value("26")
    expect(page.get_by_role("button", name="Ink pleats")).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Pearl satin").click()
    expect(page.locator(".fabric .pan")).to_have_attribute("src", "/atelier/satin.webp")
    page.get_by_role("button", name="Draped").click()
    expect(page.locator(".dial")).to_have_text("9.2")
    page.get_by_role("button", name="Rain").click()
    expect(page.locator(".forecast")).to_contain_text("waterproof")
    expect(page.locator(".outfit")).to_contain_text("Ivory")
    page.locator(".wardrobe").get_by_role("button", name="Next look").click()
    expect(page.locator(".outfit")).to_contain_text("Corset")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Chapter overflow"

    page.evaluate("scrollTo(0, 0)")
    page.emulate_media(reduced_motion="no-preference")
    expect(thread).to_have_attribute("stroke-dashoffset", "1")
    page.evaluate("scrollTo({top: document.documentElement.scrollHeight / 2, behavior: 'instant'})")
    expect(thread).not_to_have_attribute("stroke-dashoffset", "1")
    assert 0 < float(thread.get_attribute("stroke-dashoffset")) < 1
    expect(page.locator(".stitch-needle")).to_be_visible()
    # Stop at a puncture, then reverse to the raised part of the same stitch.
    for phase, depth in [(0.62, 58), (0.1, 0)]:
        page.locator(".stitch-thread").evaluate("""(rail, phase) => {
            const count = rail.querySelector('#chapter-seam').pathLength.baseVal
            const start = rail.getBoundingClientRect().top + scrollY - innerHeight * .64
            const span = Math.min(rail.clientHeight, document.documentElement.scrollHeight - innerHeight - start)
            scrollTo({top: start + (Math.floor(count / 2) + phase) * span / count, behavior: 'instant'})
        }""", phase)
        page.wait_for_function("""depth => {
            const shaft = document.querySelector('.stitch-needle .shaft')
            return Math.abs(new DOMMatrix(getComputedStyle(shaft).transform).m42 - depth) < 2
        }""", arg=depth)
    page.evaluate("scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})")
    expect(thread).to_have_attribute("stroke-dashoffset", "0")
    page.emulate_media(reduced_motion="reduce")


def verify_access(page, width):
    base = os.getenv("RAVELINA_TEST_URL", "http://localhost:8080").rstrip("/")
    page.goto(base + "/sign-in")
    expect(page.get_by_role("tab", name="Daxil ol")).to_have_attribute("aria-selected", "true")
    page.evaluate("document.fonts.ready")
    expect(page.get_by_role("link", name="Ana səhifə")).to_have_attribute("href", "/")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Sign-in overflow"
    assert not page.locator(".embroidery").evaluate("el => el.getAnimations({subtree:true}).length")
    page.screenshot(path=f"artifacts/sign-in-{width}.png", full_page=True)
    page.get_by_role("combobox", name="Dil").select_option("en")
    expect(page.get_by_role("link", name="Home")).to_have_attribute("href", "/?lang=en")

    def angle():
        return page.locator(".shuttle").evaluate("el => parseFloat(el.style.transform.slice(7))")

    requests = []
    page.on("request", lambda req: requests.append(req.method) if req.method != "GET" else None)
    start = angle()
    email = page.get_by_label("Email", exact=True)
    password = page.get_by_label("Password", exact=True)
    email.fill("sample@example.test")
    page.keyboard.press("Tab")
    expect(password).to_be_focused()
    assert angle() == start + 6, "Expected one stitch per field"
    password.fill("sample-only")
    page.get_by_role("button", name="Show password").click()
    expect(password).to_have_attribute("type", "text")
    password.press("Enter")
    expect(page.get_by_role("status")).to_contain_text("Nothing was sent")
    expect(password).to_have_value("")
    expect(password).to_have_attribute("type", "password")

    before_tab = angle()
    page.get_by_role("tab", name="Sign in").press("ArrowRight")
    expect(page.get_by_role("tab", name="Create account")).to_be_focused()
    expect(page).to_have_url(base + "/sign-up?lang=en")
    assert angle() == before_tab + 3
    page.get_by_role("combobox").select_option("az")
    page.go_back()
    expect(page.get_by_role("tab", name="Sign in")).to_have_attribute("aria-selected", "true")
    page.go_forward()
    expect(page.get_by_role("tab", name="Hesab yarat")).to_have_attribute("aria-selected", "true")
    page.get_by_role("combobox").select_option("en")
    page.reload()
    expect(page.get_by_role("tab", name="Create account")).to_have_attribute("aria-selected", "true")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Sign-up overflow"
    page.screenshot(path=f"artifacts/sign-up-{width}.png", full_page=True)
    page.get_by_role("button", name="Create account").click()
    expect(email).to_be_focused()
    expect(email).to_have_attribute("aria-invalid", "true")
    email.fill("sample@example.test")
    password.fill("sample-only")
    password.press("Enter")
    expect(page.get_by_role("status")).to_contain_text("Nothing was sent")
    expect(page).to_have_url(base + "/sign-up?lang=en")
    assert not requests, "Preview form should not send credentials"

    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="Pause stitching").click()
    expect(page.get_by_role("button", name="Resume stitching")).to_be_visible()
    page.get_by_role("button", name="Resume stitching").click()
    before_idle = angle()
    page.wait_for_function(
        "angle => parseFloat(document.querySelector('.shuttle').style.transform.slice(7)) > angle",
        arg=before_idle, timeout=8000)
    page.wait_for_function("""() => {
        const tack = document.querySelector('.shuttle .tack')
        return parseFloat(getComputedStyle(tack).getPropertyValue('--pierce')) > .8
    }""", timeout=5000)
    page.emulate_media(reduced_motion="reduce")
    page.get_by_role("link", name="Continue to Studio as guest").click()
    expect(page.get_by_role("heading", name="Studio", exact=True)).to_be_visible()


def verify(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce",
                            has_touch=width == 390, is_mobile=width == 390)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" and not (
        message.location.get("url", "").endswith("/api/product") and "422" in message.text) else None)
    try:
        page.goto(os.getenv("RAVELINA_TEST_URL", "http://localhost:8080"))
        verify_atelier(page, width)
        page.get_by_role("link", name="Try the studio").click()
        expect(page.get_by_role("heading", name="Studio", exact=True)).to_be_visible()
        verify_salon(page, width)
        verify_access(page, width)
        assert not errors, errors
    finally:
        page.close()


def verify_touch(page):
    touch = page.context.new_cdp_session(page)

    def dispatch(action, *points):
        touch.send("Input.dispatchTouchEvent", {"type": "touch" + action, "touchPoints": [
            {"id": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(points)
        ]})

    canvas = page.get_by_role("slider")
    box = canvas.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    dispatch("Start", (x-40, y), (x+40, y))
    dispatch("Move", (x-60, y), (x+60, y))
    expect(page.locator(".zoom-tools span")).to_have_text("150%")
    dispatch("Move", (x-40, y), (x+40, y))
    dispatch("End")
    expect(page.locator(".zoom-tools span")).to_have_text("100%")
    expect(canvas).to_have_attribute("aria-valuenow", "12")
    dispatch("Start", (x, y))
    dispatch("Move", (x+80, y))
    dispatch("End")
    expect(canvas).to_have_attribute("aria-valuenow", "72")
    dispatch("Start", (x, y))
    dispatch("Move", (x, y-50))
    dispatch("Move", (x, y-100))
    dispatch("End")
    page.wait_for_function("() => scrollY > 0")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth && visualViewport.scale === 1")
    touch.detach()


def verify_salon(page, width):
    base = os.getenv("RAVELINA_TEST_URL", "http://localhost:8080").rstrip("/")
    # Still exercise the Compose inference proxy, using only bundled fixtures.
    photo = Path("public/atelier/jacket.webp")
    fixture = dict(name="sample.webp", mimeType="image/webp", buffer=photo.read_bytes())
    preview = page.request.post(base + "/api/tryon", multipart={"body": fixture, "clothing": fixture})
    assert preview.ok and preview.json()["preview"].startswith("data:image/jpeg;base64,")
    expect(page.locator(".salon nav a")).to_have_text(["Home", "My design", "Studio", "Analysis"])

    def check(route):
        expect(page.locator(".salon nav [aria-current]")).to_have_attribute("href", "/" + route)
        expect(page.locator(".salon main .dark")).to_be_visible()
        expect(page.locator(".salon main .paper")).to_be_visible()
        expect(page.locator(".upload-card, .preview, .workspace, .shell")).to_have_count(0)
        page.evaluate("document.fonts.ready")
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), route
        assert not page.locator(".salon").evaluate("el => el.getAnimations({subtree:true}).length")
        page.screenshot(path=f"artifacts/{route}-{width}.png", full_page=True)

    for path in ("studio", "analysis", "my-design"):
        page.goto(base + "/" + path)
        check(path)
        if width == 390 and path == "studio":
            verify_touch(page)
    expect(page.locator(".salon nav a")).to_have_text(["Ana səhifə", "Mənim dizaynım", "Studiya", "Təhlil"])
    page.goto(base + "/onboarding")
    expect(page.get_by_role("heading", name="İlk addım")).to_be_visible()
    page.get_by_role("button", name="Kişi", exact=True).click()
    page.reload()
    expect(page.get_by_role("button", name="Kişi", exact=True)).to_have_attribute("aria-pressed", "true")
    page.get_by_role("link", name="Mənim dizaynım", exact=True).click()
    page.get_by_role("button", name="EN", exact=True).click()
    expect(page.get_by_role("button", name="Male", exact=True)).to_have_attribute("aria-pressed", "true")
    expect(page.locator(".provider")).to_have_count(0)
    expect(page.locator("body")).not_to_contain_text("AVATAR_3D")
    page.locator(".tags button").nth(2).click()
    expect(page.locator(".style-sheet")).to_contain_text("Romantic")
    page.get_by_role("button", name="Retake quiz").click()
    page.locator(".portraits button").first.click()
    page.locator(".quiz-footer button").click()
    steps = ("Archetype", "Silhouette", "Tops", "Neckline", "Bottoms", "Outerwear",
             "Fabrics", "Footwear", "Accessories", "Bags", "Occasion", "Color palette")
    for step, choice in zip(steps, (1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1), strict=True):
        expect(page.locator(".style-sheet p")).to_contain_text(step)
        images = page.locator(".portraits img")
        expect(images).to_have_count(2)
        assert images.evaluate_all("""async photos => {
            await Promise.all(photos.map(img=>img.decode()))
            return photos.every(img=>img.complete && img.naturalWidth > 0 && img.offsetWidth > 0)
        }"""), step
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        if step == "Color palette":
            chips = page.locator(".duel-palette b")
            expect(chips).to_have_count(8)
            assert chips.evaluate_all("chips => chips.every(c => c.offsetWidth > 30 && c.offsetHeight > 30)")
        page.locator(".portraits button").nth(choice).press("Enter")
    expect(page.locator(".style-sheet p")).to_contain_text("Streetwear · Cool neutrals")
    assert page.locator(".winner img").evaluate("async img=>{await img.decode(); return img.naturalWidth>0}")
    for field, n in zip(page.locator(".measure-grid input").all(), (31, 172, 64, 90, 70, 94, 39, 79, 38), strict=True):
        field.fill(str(n))
    uploads = []
    page.on("request", lambda r: uploads.append(True)
            if "multipart" in r.headers.get("content-type", "") else None)
    page.get_by_label("Front", exact=True).set_input_files(photo)
    expect(page.locator(".views img")).to_have_count(1)
    page.get_by_role("button", name="Remove · Front").click()
    expect(page.locator(".views img")).to_have_count(0)
    avatar = page.locator(".base-body canvas")
    original = avatar.evaluate("c=>c.toDataURL()")
    for view in ("Front", "Back", "Left", "Right", "Face"):
        page.get_by_label(view, exact=True).set_input_files(photo)
    expect(page.locator(".views img")).to_have_count(5)
    assert avatar.evaluate("c=>c.toDataURL()") != original
    expect(page.locator(".provider")).to_have_count(0)
    page.route("**/api/weather", lambda route: route.fulfill(json={
        "place": "Baku, AZ", "day": "2026-01-01", "low": 6, "high": 12, "rain": 80, "wind": 25}))
    page.get_by_label("City", exact=True).fill("Baku")
    page.get_by_role("button", name="Forecast").click()
    expect(page.get_by_role("status")).to_contain_text("80%")
    page.route("https://ipapi.co/json/", lambda r: r.fulfill(
        json={"city": "Baku", "latitude": 40.377, "longitude": 49.892},
        headers={"Access-Control-Allow-Origin": "*"}))
    with page.expect_request("**/api/weather") as approx:
        page.get_by_role("button", name="Estimate location by IP").click()
    assert approx.value.post_data_json == {"latitude": 40.4, "longitude": 49.9}
    expect(page.get_by_role("status")).to_contain_text("IP ≈ Baku")
    page.context.grant_permissions(["geolocation"])
    page.context.set_geolocation({"latitude": 40.377, "longitude": 49.892})
    with page.expect_request("**/api/weather") as weather:
        page.get_by_role("button", name="Locate me").click()
    assert weather.value.post_data_json == {"latitude": 40.4, "longitude": 49.9}
    expect(page.get_by_role("status")).not_to_contain_text("IP ≈")
    expect(page.get_by_role("status")).to_contain_text("80%")
    page.get_by_role("link", name="Enter studio").click()
    expect(page).to_have_url(base + "/studio?lang=en")
    expect(page.locator(".profile-line")).to_contain_text("Streetwear · Cool neutrals")
    shop = page.locator(".partner-shop")
    expect(shop).to_be_visible()
    shop.locator("select").select_option(label="Zara")
    expect(shop.get_by_role("group", name="External link consent")).to_be_visible()
    shop.get_by_role("button", name="Cancel").click()
    expect(shop.get_by_role("group", name="External link consent")).to_have_count(0)
    stage = page.get_by_role("slider", name="Rotate mannequin")
    stage.press("ArrowRight")
    expect(stage).to_have_attribute("aria-valuenow", "22")
    page.wait_for_function("""() => {const c=document.querySelector('.stage canvas')
        return c.getContext('2d').getImageData(c.width/2,c.height*.35,1,1).data[3] > 0}""")
    box = stage.bounding_box()
    x = box["x"] + box["width"] / 2
    y = box["y"] + box["height"] / 2 - min(box["height"], box["width"] / .75) * .19
    if width == 390:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
    expect(page.locator(".slot-picker")).to_have_attribute("aria-label", "Upper body")
    page.keyboard.press("Escape")
    stage.press("Enter")
    expect(page.locator(".slot-picker")).to_be_visible()
    page.keyboard.press("Tab")
    page.keyboard.press("Escape")
    expect(page.locator(".slot-picker")).to_have_count(0)
    page.get_by_role("button", name="Photos & size chart").click()
    for size, chest in (("S", "86"), ("L", "116")):
        page.get_by_label(size + " Chest", exact=True).fill(chest)
    page.get_by_role("button", name="Continue").click()
    page.locator(".sizes button").nth(1).click()
    expect(page.locator(".fit-delta")).to_contain_text("Tight")
    small = stage.screenshot()
    page.locator(".sizes button").nth(3).click()
    expect(page.locator(".fit-delta")).to_contain_text("Oversized")
    assert small != stage.screenshot()
    page.locator(".sizes button").nth(2).click()
    male = stage.evaluate("c=>c.toDataURL()")
    page.get_by_role("button", name="Female", exact=True).click()
    page.wait_for_function("previous => document.querySelector('canvas').toDataURL() !== previous", arg=male)
    page.get_by_role("button", name="Male", exact=True).click()
    expect(page.get_by_label("Hair style")).to_have_value("0")
    page.get_by_label("Hair style").select_option(label="Bob")
    page.get_by_role("button", name="Copper", exact=True).click()
    expect(page.get_by_role("button", name="Copper", exact=True)).to_have_attribute("aria-pressed", "true")
    standing = stage.screenshot()
    page.get_by_role("button", name="Turn", exact=True).click()
    assert stage.screenshot() != standing
    page.get_by_role("button", name="Seated").click()
    assert stage.screenshot() != standing
    page.get_by_role("button", name="Walking").click()
    page.get_by_role("button", name="Zoom in").click()
    page.get_by_role("button", name="Product URL").click()
    page.get_by_role("textbox", name="Product URL").fill("https://example.test/silk-burgundy-xl")
    page.get_by_label("Brand", exact=True).fill("Atelier")
    expect(page.get_by_label("Material", exact=True)).to_have_value("1")
    page.get_by_role("textbox", name="Product URL").fill("https://127.0.0.1/")
    with page.expect_response("**/api/product") as blocked:
        page.get_by_role("button", name="Try on", exact=True).click()
    assert blocked.value.status == 422
    expect(page.locator(".product-status")).to_contain_text("Upload an image")
    dialog = page.get_by_role("dialog")
    expect(dialog.get_by_label("Brand")).to_have_value("Atelier")
    expect(dialog.locator("input[type=file]")).to_have_count(3)
    dialog.get_by_label("Front", exact=True).set_input_files("public/atelier/silk.webp")
    expect(dialog.locator(".file-slot img")).to_be_visible()
    dialog.get_by_role("button", name="Continue").click()
    expect(dialog).to_have_count(0)
    expect(page.locator(".file-slot img")).to_be_visible()
    page.get_by_role("button", name="Product URL").click()
    page.get_by_role("textbox", name="Product URL").fill("https://example.test/jacket")
    page.route("**/api/product", lambda r: r.fulfill(json={
        "name": "Silk jacket", "image": preview.json()["preview"], "size": "XL", "brand": "Atelier"}))
    prev = stage.evaluate("c=>c.toDataURL()")
    page.get_by_role("button", name="Try on", exact=True).click()
    expect(page.locator(".product-status img")).to_be_visible()
    page.wait_for_function("prev => document.querySelector('canvas').toDataURL() !== prev", arg=prev)
    expect(page.get_by_label("Cut", exact=True)).to_have_value("2")
    page.get_by_role("link", name="View analysis").click()
    expect(page.locator(".look-index img")).to_be_visible()
    page.get_by_role("link", name="Back to studio").click()
    page.unroute("**/api/product")
    page.get_by_role("button", name="Upload image").click()
    prev = stage.evaluate("c=>c.toDataURL()")
    page.get_by_label("Garment file", exact=True).set_input_files(photo)
    expect(page.locator(".file-slot img")).to_be_visible()
    page.wait_for_function("prev => document.querySelector('canvas').toDataURL() !== prev", arg=prev)
    page.get_by_role("button", name="Photo fitting").click()
    expect(page.locator(".photo-fit canvas")).to_be_visible()
    expect(page.locator(".photo-fit")).to_contain_text("Illustrative fitting")
    fitting = page.locator(".photo-fit canvas")
    page.get_by_label("Horizontal placement").fill("0")
    filled = fitting.evaluate("c=>c.toDataURL()")
    page.get_by_label("Horizontal placement").fill("12")
    page.wait_for_function("p=>document.querySelector('.photo-fit canvas').toDataURL()!==p", arg=filled)
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.get_by_role("button", name="3D Studio").click()
    occasion = page.get_by_label("Occasion", exact=True)
    expect(occasion.locator("option")).to_have_count(9)
    occasion.select_option(label="Others")
    custom = page.get_by_label("Where are you going?")
    custom.fill("Açıq havada yay toyu")
    expect(page.locator(".destination small")).to_contain_text("Wedding")
    with page.expect_response("**/api/score") as score:
        page.get_by_role("link", name="View analysis").click()
    assert score.value.ok
    data = score.value.request.post_data_json
    assert data["gender"] == "male" and data["measurements"]["height"] == 172
    assert data["weather"] == "rainy" and data["style"] == 4 and data["size"] == "XL"
    assert data["undertone"] == "cool" and data["reference_color"] == "#384559"
    expect(page.locator(".look-index")).to_contain_text("Streetwear")
    assert data["material"] == 1 and data["age"] == 31
    assert data["occasion"] == "party" and "context" not in data and "toyu" not in str(data)
    assert "avatar_width" in data and "avatar_depth" in data and "photos" not in data
    expect(page).to_have_url(base + "/analysis?lang=en")
    expect(page.locator(".look-index")).to_contain_text("Atelier · Silk · XL")
    expect(page.locator(".look-index img")).to_be_visible()
    expect(page.locator(".criteria button")).to_have_count(5)
    page.get_by_text("View fitting", exact=True).click()
    expect(page.get_by_label("Horizontal placement")).to_have_value("12")
    expect(page.locator(".photo-fit canvas")).to_be_visible()
    expect(custom).to_have_value("Açıq havada yay toyu")
    expect(page.locator(".breakdown")).to_contain_text("waterproof layer and flat shoes")
    page.get_by_role("button", name="Weather & climate").click()
    expect(page.locator(".criteria p:visible")).to_contain_text("waterproof")
    dial = page.get_by_role("meter")
    before = dial.get_attribute("aria-valuenow")
    custom.fill("winter hiking trip")
    expect(page.locator(".breakdown")).to_contain_text("wool coat and boots")
    expect(dial).not_to_have_attribute("aria-valuenow", before)
    before = dial.get_attribute("aria-valuenow")
    page.get_by_label("Occasion").select_option(label="Evening")
    expect(dial).not_to_have_attribute("aria-valuenow", before)
    assert 0 <= int(dial.get_attribute("aria-valuenow")) <= 100
    expect(page.locator(".breakdown")).to_contain_text("satin midi skirt")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.go_back()
    expect(page.get_by_label("Brand", exact=True)).to_have_value("Atelier")
    page.get_by_role("button", name="Product URL").click()
    expect(page.locator(".product-status img")).to_be_visible()
    page.get_by_role("button", name="Upload image").click()
    expect(page.locator(".file-slot img")).to_be_visible()
    expect(page.get_by_role("button", name="Walking")).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_label("Hair style")).to_have_value("1")
    page.get_by_role("link", name="My design").click()
    expect(page.get_by_label("Height", exact=True)).to_have_value("172")
    expect(page.locator(".views img")).to_have_count(5)
    page.reload()
    expect(page.get_by_label("Height", exact=True)).to_have_value("172")
    expect(page.locator(".views img")).to_have_count(0)
    expect(page.locator(".base-body")).to_contain_text("Estimated from photos")
    assert "data:image" not in page.evaluate("JSON.stringify(sessionStorage)")
    assert not uploads, "Inner routes must keep photos in the browser"
    page.unroute("**/api/weather")
    page.evaluate("""() => {
        navigator.geolocation.getCurrentPosition = (_,fail) => fail({code:1})
    }""")
    page.get_by_role("button", name="Locate me").click()
    expect(page.get_by_role("status")).to_contain_text("Location denied")
    page.route("**/api/score", lambda route: route.fulfill(status=204))
    page.get_by_role("link", name="Analysis", exact=True).click()
    occasion.select_option(label="Others")
    custom.fill("University lecture")
    expect(page.locator(".breakdown")).to_contain_text("campus walks")
    assert 0 <= int(dial.get_attribute("aria-valuenow")) <= 100
    page.unroute("**/api/score")
    page.get_by_role("link", name="My design", exact=True).click()
    if width == 1440:
        verify_reconstruction(page, base, fixture, photo)


def verify_reconstruction(page, base, fixture, photo):
    # A known, self-contained GLB exercises the viewer without transmitting photos to Meshy.
    model = page.request.post(base + "/api/three-d", multipart={"image": fixture})
    assert model.ok and model.body().startswith(b"glTF")
    calls = []

    def intercept(route):
        req = route.request
        calls.append(req.method)
        if req.url.endswith("provider"):
            return route.fulfill(json={"configured": True, "provider": "Meshy"})
        if req.method == "POST":
            assert req.post_data_buffer.count(b"filename=") == 4
            assert b'filename="face' not in req.post_data_buffer
            return route.fulfill(status=202, json={"job": "example"})
        assert req.headers["x-avatar-job"] == "example"
        if req.method == "DELETE":
            return route.fulfill(status=204)
        if req.url.endswith("status"):
            if len(calls) == 3:
                return route.fulfill(json={"state": "pending", "progress": 65})
            return route.fulfill(json={"state": "ready", "progress": 100})
        return route.fulfill(body=model.body(), content_type="model/gltf-binary")

    page.route("**/api/avatar/*", intercept)
    page.reload()
    for view in ("Front", "Back", "Left", "Right", "Face"):
        page.get_by_label(view, exact=True).set_input_files(photo)
    expect(page.locator(".views img")).to_have_count(5)
    build = page.get_by_role("button", name="Build 3D model")
    expect(build).to_be_disabled()
    expect(page.locator(".provider")).to_contain_text("External 3D export")
    assert calls == ["GET"]
    page.get_by_role("checkbox").check()
    build.click()
    expect(page.locator(".provider")).to_contain_text("65%")
    expect(page.get_by_text("3D model ready", exact=False)).to_be_visible(timeout=10000)
    page.get_by_role("link", name="Enter studio").click()
    expect(page.locator(".stage canvas[data-engine]")).to_be_visible(timeout=15000)
    expect(page.locator(".asset-loading")).to_have_count(0)
    before = page.locator(".stage canvas").screenshot()
    page.get_by_role("button", name="Projection", exact=True).click()
    page.get_by_role("button", name="Burgundy", exact=True).click()
    assert page.locator(".stage canvas").screenshot() != before
    page.get_by_role("button", name="Walking").click()
    expect(page.locator(".stage canvas[data-engine]")).to_have_count(0)
    assert calls == ["GET", "POST", "GET", "GET", "GET", "DELETE"]
    page.get_by_role("button", name="Remove model").click()
    expect(page.locator(".model-modes")).to_have_count(0)
    page.unroute("**/api/avatar/*")


if __name__ == "__main__":
    Path("artifacts").mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for viewport in [(1440, 1000), (390, 844)]:
            verify(browser, *viewport)
