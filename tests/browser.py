import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def verify(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    try:
        page.goto(os.getenv("RAVELINA_TEST_URL", "http://localhost:8080"))
        expect(page.get_by_role("heading", name="Stilini özün biç.")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth"), "Landing overflow"
        expect(page.locator(".stitch-thread path").last).to_have_attribute("stroke-dashoffset", "0")
        page.get_by_role("combobox", name="Dil").select_option("en")
        expect(page.get_by_role("heading", name="Make it your style.")).to_be_visible()
        expect(page.get_by_role("link", name="Sign up").first).to_have_attribute("href", "/sign-up?lang=en")
        page.screenshot(path=f"artifacts/landing-{width}.png", full_page=True, animations="disabled")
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
