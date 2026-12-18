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
    page.evaluate("scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})")
    expect(thread).to_have_attribute("stroke-dashoffset", "0")
    page.emulate_media(reduced_motion="reduce")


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
