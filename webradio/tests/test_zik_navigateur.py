import threading
from http.server import ThreadingHTTPServer

import pytest

import server

sync_api = pytest.importorskip("playwright.sync_api")


@pytest.fixture
def url():
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    httpd.interface = "user"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}/creazik/zik.html"
    httpd.shutdown()
    httpd.server_close()


def test_pattern_is_programmed_played_saved_and_reloaded(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 375, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.starts = []; const s = AudioBufferSourceNode.prototype.start;"
            "AudioBufferSourceNode.prototype.start = function (t) { window.starts.push(t); return s.call(this, t); };")
        page.goto(url)
        page.click("text=Patterns")
        cells = page.locator(".cell")
        assert cells.count() == 16
        for i in (0, 4, 6):
            cells.nth(i).click()
        page.fill("#bpm", "120")
        page.evaluate("window.starts.length = 0")
        page.click("#playBtn")
        page.wait_for_function("window.starts.length >= 4")
        page.click("#playBtn")
        starts = page.evaluate("window.starts")
        gaps = [round(b - a, 3) for a, b in zip(starts, starts[1:])][:3]
        assert gaps == [0.5, 0.25, 1.25]

        page.click("#recBtn")
        assert "nom" in page.inner_text("#message")
        page.fill("#patternName", "Mon <b>beat</b>")
        page.click("#recBtn")
        page.click("#clearBtn")
        page.fill("#bpm", "60")
        page.reload()
        page.click("text=Patterns")
        page.click(".patterns .load")
        pressed = page.evaluate("[...document.querySelectorAll('.cell')].map(c => c.getAttribute('aria-pressed'))")
        assert [i for i, v in enumerate(pressed) if v == "true"] == [0, 4, 6]
        assert page.input_value("#bpm") == "120"
        assert page.inner_text(".patterns .load") == "Mon <b>beat</b>"

        page.click("#recBtn")
        assert page.inner_text("#recBtn") == "Remplacer ?"
        page.click(".patterns .remove")
        assert page.locator(".patterns li").count() == 1
        page.click(".patterns .remove")
        assert page.locator(".patterns li").count() == 0
        assert page.evaluate("document.documentElement.scrollWidth") <= 375
        assert not errors
        browser.close()
