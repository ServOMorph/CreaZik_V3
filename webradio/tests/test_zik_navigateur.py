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
        cells = page.locator(".cell[data-track=snare]")
        assert cells.count() == 32 and page.locator(".cell[data-track=kick]").count() == 32
        tops = page.evaluate("[...document.querySelectorAll('.cell[data-track=snare]')].map(c => c.offsetTop)")
        assert len(set(tops)) == 2 and len(set(tops[:16])) == 1
        for width in (320, 375):
            page.set_viewport_size({"width": width, "height": 667})
            assert page.evaluate(
                "[...document.querySelectorAll('.line')].every(l => l.scrollWidth <= l.clientWidth"
                " && l.lastElementChild.getBoundingClientRect().right <= innerWidth)")
        for i in (0, 4, 6):
            cells.nth(i).click()
        page.fill("#bpm", "120")
        page.evaluate("window.starts.length = 0")
        page.click("#playBtn")
        page.wait_for_function("window.starts.length >= 4")
        page.click("#playBtn")
        starts = page.evaluate("window.starts")
        gaps = [round(b - a, 3) for a, b in zip(starts, starts[1:])][:3]
        assert gaps == [0.5, 0.25, 3.25]

        page.click("#filesBtn")
        page.click("#recBtn")
        assert "nom" in page.inner_text("#message")
        page.fill("#patternName", "Mon <b>beat</b>")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.fill("#bpm", "60")
        page.reload()
        page.click("#filesBtn")
        page.click(".patterns .load")
        assert not page.is_visible("#filesDialog")
        pressed = page.evaluate("[...document.querySelectorAll('.cell[data-track=snare]')].map(c => c.getAttribute('aria-pressed'))")
        assert [i for i, v in enumerate(pressed) if v == "true"] == [0, 4, 6]
        assert page.input_value("#bpm") == "120"
        page.click("#filesBtn")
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


def test_kick_has_its_own_track_and_old_patterns_still_load(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 375, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.tones = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.tones.push(this.type); return s.call(this, t); };"
            "if (!localStorage.getItem('zik.patterns')) localStorage.setItem('zik.patterns',"
            " JSON.stringify([{name: 'ancien', steps: [false, true], bpm: 100, settings: {pitch: 2, length: 1, tone: 1}}]));")
        page.goto(url)
        def pressed(track):
            return page.evaluate(
                "t => [...document.querySelectorAll(`.cell[data-track=${t}]`)].flatMap((c, i) => c.getAttribute('aria-pressed') === 'true' ? [i] : [])",
                track)

        assert page.locator("#pad, .tabs, .instruments").count() == 0
        for track, wave in (("snare", "triangle"), ("kick", "sine")):
            page.evaluate("window.tones.length = 0")
            page.click(f".track[data-track={track}]")
            assert wave in page.evaluate("window.tones")
        page.click(".track[data-track=snare]", button="right")
        assert page.is_visible("#soundDialog") and page.inner_text("#soundTitle") == "Caisse claire"
        page.click("#soundDialog [data-param=pitch]")
        assert "Aiguë" in page.inner_text("#soundDialog")
        box = page.locator("#soundDialog [data-param=tone] .knob").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        for dx, dy, expected in ((-40, 0, "Mate"), (0, -40, "Claire"), (40, 0, "Brillante")):
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + dx, y + dy, steps=4)
            page.mouse.up()
            assert expected in page.inner_text("#soundDialog [data-param=tone]")
        page.click("#soundClose")
        assert not page.is_visible("#soundDialog")
        page.click(".track[data-track=kick]", delay=700)
        assert page.is_visible("#soundDialog") and page.inner_text("#soundTitle") == "Kick"
        assert "Aigu" not in page.inner_text("#soundDialog")
        page.click("#soundClose")
        assert page.locator(".listen").count() == 0
        for track, title in (("snare", "Caisse claire"), ("kick", "Kick")):
            page.click(f".config[data-track={track}]")
            assert page.inner_text("#soundTitle") == title
            page.click("#soundClose")
        page.locator(".cell[data-track=kick]").nth(0).click()
        page.locator(".cell[data-track=snare]").nth(4).click()
        assert pressed("kick") == [0] and pressed("snare") == [4]
        page.evaluate("window.tones.length = 0")
        page.click("#playBtn")
        page.wait_for_function("window.tones.includes('sine') && window.tones.includes('triangle')")
        page.click("#playBtn")

        page.click("#mixerBtn")
        page.fill(".mixer input[data-track=kick]", "40")
        page.click("#filesBtn")
        page.fill("#patternName", "duo")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.reload()
        page.click("#filesBtn")
        page.click("text=duo")
        assert page.input_value(".mixer input[data-track=kick]") == "40"
        assert pressed("kick") == [0] and pressed("snare") == [4]

        page.click("#filesBtn")
        page.click("text=ancien")
        assert page.input_value(".mixer input[data-track=kick]") == "100"
        assert pressed("kick") == [] and pressed("snare") == [1, 17]
        page.click(".track[data-track=snare]")
        page.click(".track[data-track=snare]", button="right")
        assert "Aiguë" in page.inner_text("#soundDialog")
        assert not errors
        browser.close()


def test_hihat_and_cymbal_have_their_own_tracks(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.tones = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.tones.push(this.type); return s.call(this, t); };")
        page.goto(url)
        for track in ("hihat", "cymbal"):
            page.evaluate("window.tones.length = 0")
            page.click(f".track[data-track={track}]")
            assert "square" in page.evaluate("window.tones")
            page.locator(f".cell[data-track={track}]").nth(2).click()
        page.click("#mixerBtn")
        assert page.locator(".mixer input").count() == 4
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        page.click("#filesBtn")
        page.fill("#patternName", "metal")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.click("#filesBtn")
        page.click(".patterns .load")
        for track in ("hihat", "cymbal"):
            assert page.locator(f".cell[data-track={track}]").nth(2).get_attribute("aria-pressed") == "true"
        assert not errors
        browser.close()


def test_preset_rhythms_load_and_play(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        assert page.evaluate(
            "(() => { const h = document.querySelector('.head'), b = document.getElementById('rhythmBtn');"
            " return b.parentElement === h && b.getBoundingClientRect().right <= innerWidth"
            " && new Set([...h.children].map(c => c.offsetTop)).size === 1; })()")
        page.click("#rhythmBtn")
        buttons = page.locator("#rhythms button")
        assert buttons.count() == 15
        grids = set()
        for i in range(15):
            buttons.nth(i).click()
            assert page.get_attribute("#playBtn", "aria-pressed") == "true"
            grids.add(page.evaluate("[...document.querySelectorAll('.cell')].map(c => c.getAttribute('aria-pressed')).join()"))
        assert len(grids) == 15
        assert page.input_value("#bpm") == "96"
        page.click("#rhythmClose")
        page.click("#playBtn")
        assert not errors
        browser.close()


def test_playlist_is_shown_played_and_edited(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        grid = "[...document.querySelectorAll('.cell')].map(c => c.getAttribute('aria-pressed')).join()"
        page.locator(".cell[data-track=cymbal]").nth(3).click()
        mine = page.evaluate(grid)
        assert not page.is_visible("#playlist")
        page.click("#songBtn")
        assert page.locator("#songs button").count() == 15
        page.click("#songs >> text=Drum and bass")
        assert page.is_visible("#playlist")
        labels = [t.split(". ")[1] for t in page.locator(".block").all_inner_texts()]
        assert labels == ["Intro", "Rythme", "Variation", "Rythme", "Fin"]
        page.wait_for_function("document.querySelectorAll('.block')[1].getAttribute('aria-pressed') === 'true'", timeout=10000)
        page.wait_for_function("document.getElementById('songPlay').getAttribute('aria-pressed') === 'false'", timeout=30000)
        assert page.evaluate(grid) == mine

        page.click(".block >> nth=0")
        intro = page.evaluate(grid)
        page.locator(".cell[data-track=snare]").nth(2).click()
        edited = page.evaluate(grid)
        assert edited != intro
        page.click(".block >> nth=0")
        assert page.evaluate(grid) == mine
        page.click(".block >> nth=0")
        assert page.evaluate(grid) == edited

        page.click("#blockRight")
        assert page.inner_text(".block >> nth=1") == "2. Intro"
        page.click("#blockCopy")
        assert page.locator(".block").count() == 6
        page.click("#blockRemove")
        assert page.locator(".block").count() == 5
        page.click("#blockAdd")
        assert page.locator(".block").count() == 6
        assert page.evaluate("document.documentElement.scrollWidth") <= 320

        page.reload()
        assert page.locator(".block").count() == 6
        page.click(".block >> nth=1")
        assert page.evaluate(grid) == edited
        page.click("#foldBtn")
        assert not page.is_visible(".line >> nth=0") and not page.is_visible(".track >> nth=0")
        assert page.is_visible("#rhythmBtn") and page.is_visible("#songBtn")
        page.click("#foldBtn")
        assert page.is_visible(".line >> nth=0")
        page.click("#playlistClose")
        assert page.is_visible("#playlist")
        page.click("#playlistClose")
        assert not page.is_visible("#playlist")
        assert not errors
        browser.close()
