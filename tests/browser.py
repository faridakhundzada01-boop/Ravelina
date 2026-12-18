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
    expect(page.get_by_role("heading", name="Style studio")).to_be_visible()


def verify(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    try:
        page.goto(os.getenv("RAVELINA_TEST_URL", "http://localhost:8080"))
        verify_atelier(page, width)
        page.get_by_role("link", name="Try the studio").click()
        expect(page.get_by_role("heading", name="Style studio")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Horizontal overflow"
        with page.expect_response(lambda response: "/api/tryon" in response.url) as response:
            page.get_by_role("button", name="Create preview").click()
        assert response.value.ok
        expect(page.get_by_alt_text("Look preview")).to_have_attribute("src", type_pattern())
        page.screenshot(path=f"artifacts/studio-{width}.png", full_page=True, animations="disabled")
        page.get_by_role("button", name="Insights").click()
        page.get_by_label("Occasion").select_option("office")
        with page.expect_response(lambda response: "/api/score" in response.url) as response:
            page.get_by_role("button", name="Score style").click()
        assert response.value.ok
        expect(page.get_by_text("Try clean colors and classic cuts.")).to_be_visible()
        verify_access(page, width)
        assert not errors, errors
    finally:
        page.close()


def type_pattern():
    import re
    return re.compile(r"^data:image/jpeg;base64,")


if __name__ == "__main__":
    Path("artifacts").mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for viewport in [(1440, 1000), (390, 844)]:
            verify(browser, *viewport)
