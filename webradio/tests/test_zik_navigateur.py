import array
import json
import math
import threading
import wave
from http.server import ThreadingHTTPServer

import pytest

import server

sync_api = pytest.importorskip("playwright.sync_api")


@pytest.fixture
def url(monkeypatch):
    monkeypatch.setattr(server, "STATIC_PATTERNS", [p for p in server.STATIC_PATTERNS if "samples" not in p.pattern])
    yield from serve_zik()


@pytest.fixture
def real_url():
    yield from serve_zik()


def serve_zik():
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    httpd.interface = "user"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}/creazik/zik.html"
    httpd.shutdown()
    httpd.server_close()


def unfold(page):
    page.evaluate("document.querySelectorAll('.fold[aria-expanded=false]').forEach(b => b.click())")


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
        assert not page.is_visible(".line >> nth=0") and page.locator(".line.folded").count() == 11
        hidden = (".config[data-track=kick]", ".fill[data-track=kick] >> nth=0", ".clear[data-track=kick]")
        assert not any(page.is_visible(selector) for selector in hidden)
        page.click(".fold[data-track=kick]")
        assert page.is_visible(".cell[data-track=kick] >> nth=0") and not page.is_visible(".cell[data-track=snare] >> nth=0")
        assert all(page.is_visible(selector) for selector in hidden)
        page.click(".fold[data-track=kick]")
        assert not page.is_visible(".cell[data-track=kick] >> nth=0") and not any(page.is_visible(selector) for selector in hidden)
        unfold(page)
        assert page.evaluate("[...document.querySelectorAll('.head button')].every(b => b.getBoundingClientRect().right <= innerWidth)")
        cells = page.locator(".cell[data-track=snare]")
        assert cells.count() == 64 and page.locator(".cell[data-track=kick]").count() == 64
        tops = page.evaluate("[...document.querySelectorAll('.cell[data-track=snare]')].map(c => c.offsetTop)")
        assert len(set(tops)) == 4 and len(set(tops[:16])) == 1
        for width in (320, 375):
            page.set_viewport_size({"width": width, "height": 667})
            assert page.evaluate(
                "[...document.querySelectorAll('.line')].every(l => l.scrollWidth <= l.clientWidth"
                " && l.lastElementChild.getBoundingClientRect().right <= innerWidth)")
        for i in (0, 4, 6):
            cells.nth(i).click()
        page.click("#bpmBtn")
        page.fill("#bpm", "120")
        page.evaluate("window.starts.length = 0")
        page.click("#playBtn")
        page.wait_for_function("window.starts.length >= 4")
        page.click("#playBtn")
        starts = page.evaluate("window.starts")
        gaps = [round(b - a, 3) for a, b in zip(starts, starts[1:])][:3]
        assert gaps == [0.5, 0.25, 7.25]

        page.click("#filesBtn")
        page.click("#recBtn")
        assert "nom" in page.inner_text("#message")
        page.fill("#patternName", "Mon <b>beat</b>")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.fill("#bpm", "60")
        page.reload()
        unfold(page)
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
        unfold(page)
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
        assert page.locator("#soundDialog .tweak:visible").count() == 6
        page.press("#soundDialog [data-param=pitch]", "End")
        assert "Aiguë" in page.inner_text("#soundDialog")
        box = page.locator("#soundDialog [data-param=tone] .knob").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        def turn(start, end):
            points = [(x + 30 * math.sin(math.radians(a)), y - 30 * math.cos(math.radians(a)))
                      for a in range(start, end + (1 if end > start else -1), 5 if end > start else -5)]
            page.mouse.move(*points[0])
            page.mouse.down()
            for point in points[1:]:
                page.mouse.move(*point)
            page.mouse.up()
            return int(page.get_attribute("#soundDialog [data-param=tone]", "aria-valuenow"))

        assert 66 <= turn(0, 50) <= 72
        assert turn(0, -250) == 0
        assert turn(0, 280) == 100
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
        page.wait_for_function("document.querySelector('.track[data-track=kick]').getAnimations().length > 0")
        assert page.evaluate("document.querySelector('.track[data-track=pad]').getAnimations().length") == 0
        page.click("#playBtn")

        page.click("#mixerBtn")
        page.click(".unfold[data-group=beat]")
        page.fill(".mixer input[data-track=kick]", "40")
        page.click("#filesBtn")
        page.fill("#patternName", "duo")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.reload()
        unfold(page)
        page.click("#filesBtn")
        page.click("text=duo")
        assert page.input_value(".mixer input[data-track=kick]") == "40"
        assert pressed("kick") == [0] and pressed("snare") == [4]

        page.click("#filesBtn")
        page.click("text=ancien")
        assert page.input_value(".mixer input[data-track=kick]") == "100"
        assert pressed("kick") == [] and pressed("snare") == [1, 17, 33, 49]
        page.click(".track[data-track=snare]")
        page.click(".track[data-track=snare]", button="right")
        assert "Aiguë" in page.inner_text("#soundDialog")
        assert not errors
        browser.close()


def test_added_instruments_have_their_own_tracks(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.tones = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.tones.push(this.type); return s.call(this, t); };")
        page.goto(url)
        unfold(page)
        for track in ("hihat", "cymbal"):
            page.evaluate("window.tones.length = 0")
            page.click(f".track[data-track={track}]")
            assert "square" in page.evaluate("window.tones")
            page.locator(f".cell[data-track={track}]").nth(2).click()
        page.evaluate("window.tones.length = 0")
        page.click(".track[data-track=bass]")
        assert "sawtooth" in page.evaluate("window.tones")
        page.locator(".cell[data-track=bass]").nth(2).click()
        for track, wave in (("perc", "sine"), ("pad", "sawtooth")):
            page.evaluate("window.tones.length = 0")
            page.click(f".track[data-track={track}]")
            assert wave in page.evaluate("window.tones")
            page.locator(f".cell[data-track={track}]").nth(2).click()
        for key, expected in (("beat", list(range(0, 64, 4))), ("half", list(range(0, 64, 8))), ("off", list(range(2, 64, 4)))):
            page.click(f".fill[data-track=perc][data-fill={key}]")
            assert page.evaluate(
                "[...document.querySelectorAll('.cell[data-track=perc]')].flatMap((c, i) => c.getAttribute('aria-pressed') === 'true' ? [i] : [])") == expected
        assert page.evaluate(
            "[...document.querySelectorAll('.head button')].every(b => b.getBoundingClientRect().right <= innerWidth)")
        page.click(".clear[data-track=perc]")
        assert page.locator(".cell[data-track=perc][aria-pressed=true]").count() == 0
        assert page.locator(".cell[data-track=hihat][aria-pressed=true]").count() == 1
        page.locator(".cell[data-track=perc]").nth(2).click()
        page.click("#mixerBtn")
        assert page.locator(".mixer input").count() == 13
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        page.click("#filesBtn")
        page.fill("#patternName", "metal")
        page.click("#recBtn")
        page.click("#filesClose")
        page.click("#clearBtn")
        page.click("#filesBtn")
        page.click(".patterns .load")
        for track in ("hihat", "cymbal", "bass", "perc", "pad"):
            assert page.locator(f".cell[data-track={track}]").nth(2).get_attribute("aria-pressed") == "true"
        assert not errors
        browser.close()


def test_playlist_is_shown_played_and_edited(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        unfold(page)
        grid = "[...document.querySelectorAll('.cell')].map(c => c.getAttribute('aria-pressed')).join()"
        page.locator(".cell[data-track=cymbal]").nth(3).click()
        mine = page.evaluate(grid)
        assert page.is_visible("#playlist") and page.locator(".block").count() == 0
        assert page.evaluate("document.querySelector('.toolbar').compareDocumentPosition(document.getElementById('grid')) & Node.DOCUMENT_POSITION_FOLLOWING")
        page.click("#filesBtn")
        assert not page.is_visible("#songs")
        page.click("[data-folder=aiFolder]")
        assert page.locator("#songs button").count() == 15
        for i in range(15):
            page.locator("#songs button").nth(i).click()
            assert page.locator(".block").count() == 5
            page.click("#playBtn")
            assert page.inner_text(".block[aria-pressed=true]") == "2. Rythme"
            assert page.locator(".cell[data-track=bass][aria-pressed=true]").count() > 0
            assert page.locator(".cell[data-track=perc][aria-pressed=true]").count() > 0
            page.click("#filesBtn")
        page.click("#filesClose")
        page.click("#playlistClose")
        page.click("#playlistClose")
        page.click("#filesBtn")
        page.click("#songs >> text=Drum and bass")
        assert page.is_visible("#playlist")
        labels = [t.split(". ")[1] for t in page.locator(".block").all_inner_texts()]
        assert labels == ["Intro", "Rythme", "Variation", "Rythme", "Fin"]
        page.wait_for_function("document.querySelectorAll('.block')[1].getAttribute('aria-pressed') === 'true'", timeout=30000)
        page.wait_for_function("document.getElementById('songPlay').getAttribute('aria-pressed') === 'false'", timeout=90000)
        assert page.inner_text(".block[aria-pressed=true]") == "2. Rythme"
        shown = "[...document.querySelectorAll('.cell[data-track=kick]')].filter(c => c.offsetParent).length"
        assert page.evaluate(shown) == 64
        for index in (0, 2, 4):
            page.click(f".block >> nth={index}")
            assert page.evaluate(shown) == 32
        page.click(".block >> nth=4")
        assert page.evaluate(shown) == 64 and page.evaluate(grid) == mine

        page.click(".block >> nth=0")
        intro = page.evaluate(grid)
        page.locator(".cell[data-track=snare]").nth(2).click()
        edited = page.evaluate(grid)
        assert edited != intro
        page.click(".block >> nth=0")
        assert page.evaluate(grid) == mine
        page.click(".block >> nth=0")
        assert page.evaluate(grid) == edited

        def drag(a, b):
            start = page.locator(f".block >> nth={a}").bounding_box()
            stop = page.locator(f".block >> nth={b}").bounding_box()
            page.mouse.move(start["x"] + start["width"] / 2, start["y"] + start["height"] / 2)
            page.mouse.down()
            page.mouse.move(stop["x"] + stop["width"] / 2, stop["y"] + stop["height"] / 2, steps=6)
            page.mouse.up()

        names = lambda: [t.split(". ")[1] for t in page.locator(".block").all_inner_texts()]
        drag(0, 4)
        assert names() == ["Rythme", "Variation", "Rythme", "Fin", "Intro"]
        assert page.locator(".block >> nth=4").get_attribute("aria-pressed") == "true"
        assert page.evaluate(grid) == edited
        drag(4, 0)
        assert names() == ["Intro", "Rythme", "Variation", "Rythme", "Fin"]

        page.click("#blockRight")
        assert page.inner_text(".block >> nth=1") == "2. Intro"
        page.click("#blockCopy")
        assert page.locator(".block").count() == 6
        page.click("#blockRemove")
        assert page.locator(".block").count() == 5
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Variation]")
        assert page.locator(".block").count() == 6
        assert page.evaluate("document.documentElement.scrollWidth") <= 320

        page.click("#songSave")
        assert "enregistrée" in page.inner_text("#songMessage")
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Variation]")
        page.reload()
        unfold(page)
        assert page.locator(".block").count() == 7
        page.click("#filesBtn")
        page.click("#songNew")
        assert page.locator(".block").count() == 0
        page.click("#filesBtn")
        assert page.locator("#playlists li").count() == 2
        page.click("#playlists >> text=Brouillon")
        assert page.locator(".block").count() == 7
        page.click("#songPlay")
        page.click("#filesBtn")
        page.click("#playlists >> text=Drum and bass")
        assert page.locator(".block").count() == 6
        page.click("#songPlay")
        page.click(".block >> nth=1")
        assert page.evaluate(grid) == edited
        page.click("#foldBtn")
        assert not page.is_visible(".line >> nth=0") and not page.is_visible(".track >> nth=1") and not page.is_visible("#grid")
        assert page.locator("#songBtn, #rhythmBtn").count() == 0
        assert not page.is_visible("#tempo")
        page.click("#bpmBtn")
        assert page.is_visible("#tempo")
        assert page.evaluate("document.querySelector('.toolbar').getBoundingClientRect().bottom <= document.getElementById('playlist').getBoundingClientRect().top")
        page.click("#foldBtn")
        assert page.is_visible(".line >> nth=0")
        page.click("#playlistClose")
        assert page.is_visible("#playlist")
        page.click("#playlistClose")
        assert not page.is_visible("#playlist")
        assert not errors
        browser.close()


def test_session_is_restored_after_reload(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 375, "height": 500}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.click(".fold[data-track=bass]")
        page.locator(".cell[data-track=bass]").nth(5).click()
        page.click("#mixerBtn")
        page.fill(".mixer input[data-track=bass]", "30")
        page.click("#bpmBtn")
        page.fill("#bpm", "133")
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Rythme]")
        page.wait_for_timeout(100)
        page.reload()
        assert page.is_visible(".cell[data-track=bass] >> nth=0") and not page.is_visible(".cell[data-track=kick] >> nth=0")
        assert page.locator(".cell[data-track=bass]").nth(5).get_attribute("aria-pressed") == "true"
        assert page.is_visible("#mixer") and page.input_value(".mixer input[data-track=bass]") == "30"
        assert page.is_visible("#tempo") and page.input_value("#bpm") == "133"
        assert page.locator(".block[aria-pressed=true]").count() == 1
        assert not errors
        browser.close()


def test_bass_and_pad_follow_the_chords(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 375, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.saws = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) {"
            " if (this.type === 'sawtooth') window.saws.push(Math.round(this.frequency.value)); return s.call(this, t); };")
        page.goto(url)
        page.click("#filesBtn")
        page.click("[data-folder=aiFolder]")
        page.click("#songs >> text=boom bap")
        assert page.locator("#chords button").all_inner_texts() == ["La m", "Fa", "Ré m", "Mi m"]
        page.wait_for_function("[55, 262, 87].every(f => window.saws.includes(f))", timeout=40000)
        page.click("#songPlay")
        assert page.locator(".cell[data-track=pad][aria-pressed=true]").count() == 4
        page.click("#songSave")
        page.reload()
        assert page.input_value("#emotion") == "Tristesse"
        assert not errors
        browser.close()


def test_emotion_changes_the_chords_of_the_playlist(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.click("#filesBtn")
        page.click("[data-folder=aiFolder]")
        page.click("#songs >> text=Techno")
        page.click("#songPlay")
        pads = "document.querySelectorAll('.cell[data-track=pad][aria-pressed=true]').length"
        assert page.input_value("#emotion") == "" and page.evaluate(pads) == 0
        assert page.locator("#emotion option").count() == 11
        for emotion in page.locator("#emotion option").all_inner_texts()[1:]:
            page.select_option("#emotion", emotion)
            chords = page.locator("#chords button").all_inner_texts()
            assert len(chords) == 4 and not any("undefined" in c or "NaN" in c for c in chords)
        assert page.evaluate(pads) == 4
        page.select_option("#emotion", "Joie")
        assert page.locator("#chords button").all_inner_texts() == ["Do", "Sol", "La m", "Fa"]
        page.reload()
        assert page.input_value("#emotion") == "Joie"
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert not errors
        browser.close()


def test_folded_tracks_can_be_muted_or_soloed(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        silent = "[...document.querySelectorAll('.track.silent')].map(t => t.dataset.track)"
        page.click(".mute[data-track=kick]")
        assert page.evaluate(silent) == ["kick"]
        page.click(".mute[data-track=kick]")
        page.click(".solo[data-track=bass]")
        assert page.evaluate(silent) == ["snare", "kick", "hihat", "cymbal", "perc", "clap", "shaker", "pad", "lead", "lead2"]
        assert page.evaluate("[...document.querySelectorAll('.head button')].every(b => b.getBoundingClientRect().right <= innerWidth)")
        assert 0 <= page.evaluate("document.querySelector('.fold[data-track=kick]').getBoundingClientRect().left - document.querySelector('.track[data-track=kick]').getBoundingClientRect().right") < 12
        page.click(".fold[data-track=bass]")
        assert not page.is_visible(".mute[data-track=bass]") and not page.is_visible(".solo[data-track=bass]")
        page.wait_for_timeout(100)
        page.reload()
        assert page.get_attribute(".solo[data-track=bass]", "aria-pressed") == "true"
        assert len(page.evaluate(silent)) == 10
        assert not errors
        browser.close()


def test_mixer_is_kept_with_each_song(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 375, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        kick = ".mixer input[data-track=kick]"

        def preset(index):
            page.click("#filesBtn")
            page.click("button[data-folder=aiFolder]")
            page.locator("#songs button").nth(index).click()

        def saved(title):
            page.click("#filesBtn")
            page.click("button[data-folder=myFolder]")
            page.click(f"#playlists .load >> text={title}")

        page.click("#mixerBtn")
        page.click(".unfold[data-group=beat]")
        preset(0)
        page.fill(kick, "40")
        preset(1)
        assert page.input_value(kick) == "100"
        page.fill(kick, "70")
        preset(0)
        assert page.input_value(kick) == "40"
        page.click("#songSave")
        title = page.inner_text("#playlistTitle")
        page.fill(kick, "25")
        preset(1)
        assert page.input_value(kick) == "70"
        saved(title)
        assert page.input_value(kick) == "25"
        page.reload()
        assert page.input_value(kick) == "25"
        assert not errors
        browser.close()


def test_bass_notes_are_written_in_the_piano_roll(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.pitches = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.pitches.push(this.frequency.value); return s.call(this, t); };")
        page.goto(url)
        assert not page.is_visible(".head .keys")
        page.click(".fold[data-track=bass]")
        page.click(".head .keys")
        assert page.is_visible(".roll") and not page.is_visible(".cell[data-track=bass] >> nth=0")
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        fifth = ".note[data-degree='5'][data-column='2']"
        page.evaluate("window.pitches.length = 0")
        page.click(fifth)
        assert page.get_attribute(fifth, "aria-pressed") == "true"
        assert page.get_attribute(".cell[data-track=bass] >> nth=2", "aria-pressed") == "true"
        assert any(abs(f - 110) < 0.5 for f in page.evaluate("window.pitches"))
        page.click(".pages button >> nth=1")
        assert page.get_attribute(fifth, "aria-pressed") == "false"
        page.click(".note[data-degree='1'][data-column='0']")
        page.reload()
        assert page.is_visible(".roll") and page.get_attribute(".note[data-degree='1'][data-column='0']", "aria-pressed") == "true"
        page.click(".pages button >> nth=0")
        assert page.get_attribute(fifth, "aria-pressed") == "true"
        page.click(fifth)
        assert page.get_attribute(".cell[data-track=bass] >> nth=2", "aria-pressed") == "false"
        page.click(".head .keys")
        assert page.is_visible(".cell[data-track=bass] >> nth=16")
        assert not errors
        browser.close()


def test_bass_keys_play_and_write_notes(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.pitches = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.pitches.push(this.frequency.value); return s.call(this, t); };")
        page.goto(url)
        page.click(".fold[data-track=bass]")
        page.click(".head .keys")
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        cell = ".cell[data-track=bass] >> nth={}"
        page.evaluate("window.pitches.length = 0")
        page.click(".key[data-degree='5']")
        assert any(abs(f - 110) < 0.5 for f in page.evaluate("window.pitches"))
        assert page.get_attribute(cell.format(0), "aria-pressed") == "false"
        assert not page.is_visible(".entry .rest")
        page.click(".entry .write")
        page.click(".key[data-degree='5']")
        page.click(".entry .rest")
        page.focus(".key[data-degree='8']")
        page.keyboard.press("Enter")
        assert page.get_attribute(".note[data-degree='5'][data-column='0']", "aria-pressed") == "true"
        assert page.get_attribute(cell.format(1), "aria-pressed") == "false"
        assert page.get_attribute(".note[data-degree='8'][data-column='2']", "aria-pressed") == "true"
        page.click(".entry .previous")
        page.click(".entry .rest")
        assert page.get_attribute(cell.format(2), "aria-pressed") == "false"
        page.click(".pages button >> nth=1")
        page.click(".key[data-degree='1']")
        assert page.get_attribute(cell.format(16), "aria-pressed") == "true"
        page.click("#playBtn")
        page.wait_for_timeout(300)
        before = page.locator(".cell[data-track=bass][aria-pressed=true]").count()
        page.click(".key[data-degree='3']")
        assert page.locator(".cell[data-track=bass][aria-pressed=true]").count() == before + 1
        page.click("#playBtn")
        assert not errors
        browser.close()


def test_melody_track_has_its_grid_keys_and_tunes(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.squares = []; const s = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) {"
            " if (this.type === 'square') window.squares.push(Math.round(this.frequency.value)); return s.call(this, t); };")
        page.goto(url)
        page.click(".fold[data-track=lead]")
        page.click(".keys[data-track=lead]")
        roll = ".roll[data-track=lead] "
        assert page.is_visible(roll) and not page.is_visible(".roll[data-track=bass]")
        page.click(roll + ".key[data-degree='5']")
        assert page.evaluate("window.squares") == [440]
        page.click(roll + ".write")
        page.click(roll + ".key[data-degree='8']")
        note = roll + ".note[data-degree='8'][data-column='0']"
        assert page.get_attribute(note, "aria-pressed") == "true"
        assert page.get_attribute(".cell[data-track=bass] >> nth=0", "aria-pressed") == "false"
        page.reload()
        assert page.is_visible(roll) and page.get_attribute(note, "aria-pressed") == "true"

        page.click("#filesBtn")
        page.click("button[data-folder=aiFolder]")
        page.click("#songs >> text=Techno")
        lead = page.locator(".cell[data-track=lead][aria-pressed=true]")
        assert lead.count() == 18
        page.click(".block >> nth=0")
        assert lead.count() == 0
        assert not errors
        browser.close()


def test_added_blocks_are_chosen_by_part(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)

        def offered():
            page.click("#blockAdd")
            return page.locator("#partDialog [data-part]:visible").all_inner_texts()

        def add(part):
            page.click(f"#partDialog [data-part={part}]")

        assert offered() == ["Intro", "Rythme", "Variation 1", "Fin"]
        add("Intro")
        assert offered() == ["Rythme", "Variation 1", "Fin"]
        add("Variation")
        assert offered() == ["Rythme", "Variation 2", "Fin"]
        add("Variation")
        assert offered() == ["Rythme", "Variation 3", "Fin"]
        add("Fin")
        assert offered() == ["Rythme", "Variation 3"]
        page.click("#partClose")
        assert page.locator(".block").all_inner_texts() == ["1. Intro", "2. Variation 1", "3. Variation 2", "4. Fin"]
        page.click(".block >> nth=0")
        page.click("#blockRemove")
        assert offered() == ["Intro", "Rythme", "Variation 3"]
        assert not errors
        browser.close()


def test_songs_and_patterns_are_exported_and_imported(url, tmp_path):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 320, "height": 667}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.click("#filesBtn")
        page.click("#exportBtn")
        assert "Rien à exporter" in page.inner_text("#message")
        page.fill("#patternName", "Essai")
        page.click("#filesClose")
        unfold(page)
        page.click(".cell[data-track=kick] >> nth=2")
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Intro]")
        page.click("#songSave")
        page.click("#filesBtn")
        page.fill("#patternName", "Essai")
        page.click("#recBtn")
        with page.expect_download() as download:
            page.click("#exportBtn")
        path = tmp_path / download.value.suggested_filename
        download.value.save_as(path)
        data = json.loads(path.read_text(encoding="utf-8"))
        assert path.name.startswith("zik-") and len(data["playlists"]) == 1 and len(data["patterns"]) == 1

        page.set_input_files("#importFile", str(path))
        page.wait_for_selector("#message:has-text('0 morceau(x) et 0 pattern(s)')")
        page.evaluate("localStorage.clear()")
        page.set_input_files("#importFile", str(path))
        page.wait_for_selector("#message:has-text('1 morceau(x) et 1 pattern(s)')")
        assert page.locator("#playlists li").count() == 1 and page.locator("#patterns li").count() == 1
        page.click("#patterns .load")
        assert page.get_attribute(".cell[data-track=kick] >> nth=2", "aria-pressed") == "true"

        data["playlists"][0]["blocks"][0]["label"] = "Fin"
        data["playlists"][0]["harmony"] = {"emotion": "x"}
        path.write_text(json.dumps(data), encoding="utf-8")
        page.click("#filesBtn")
        page.set_input_files("#importFile", str(path))
        page.wait_for_selector("#message:has-text('1 morceau(x) et 0 pattern(s)')")
        assert page.locator("#playlists li").count() == 2
        page.click("#playlists .load >> nth=1")
        assert "Fin" in page.inner_text("#blocks")

        path.write_text("[1]", encoding="utf-8")
        page.click("#filesBtn")
        page.set_input_files("#importFile", str(path))
        page.wait_for_selector("#message:has-text('pas un export Zik')")
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert not errors
        browser.close()


def test_instruments_play_the_chosen_sound(real_url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(
            "window.tones = 0; window.played = []; const o = OscillatorNode.prototype.start;"
            "OscillatorNode.prototype.start = function (t) { window.tones++; return o.call(this, t); };"
            "const s = AudioBufferSourceNode.prototype.start;"
            "AudioBufferSourceNode.prototype.start = function (...a) {"
            " window.played.push(this.buffer.duration); return s.apply(this, a); };")
        page.goto(real_url)
        loaded = "NAMES.every(name => !soundOf(name).files || ready(name))"
        page.wait_for_function(loaded)
        for name in ("snare", "kick", "hihat", "cymbal", "bass", "perc", "clap", "shaker", "pad", "lead"):
            page.evaluate("window.tones = 0; window.played = []")
            page.click(f".track[data-track={name}]")
            assert page.evaluate("window.tones") == 0, name
            assert page.evaluate("window.played.length") == (4 if name == "pad" else 1), name
        assert page.evaluate(
            "Promise.all(NAMES.flatMap(n => SOUNDS[n]).flatMap(s => Object.keys(s.files || {})).map(loadFile))"
            ".then(() => NAMES.flatMap(n => SOUNDS[n]).flatMap(s => Object.keys(s.files || {})).filter(f => !samples[f]))") == []
        unfold(page)
        labels = "[...document.querySelectorAll('#soundDialog .tweak:not([hidden]) span')].map(s => s.textContent)"

        def choose(sound):
            page.evaluate("window.tones = 0; window.played = []")
            page.click("#soundPick")
            assert not page.is_visible("#soundDialog .tweaks")
            page.click(f"#soundList [data-sound='{sound}']")
            assert page.is_visible("#soundDialog .tweaks") and not page.is_visible("#soundList")

        page.click(".config[data-track=lead]")
        assert page.inner_text("#soundName") == "Piano"
        assert page.evaluate(labels) == ["Octave", "Résonance", "Brillance", "Attaque", "Filtre"]
        choose("flute")
        page.wait_for_function("window.played.length === 1")
        assert page.evaluate(labels) == ["Attaque", "Durée", "Brillance", "Vibrato", "Filtre"]
        page.evaluate("window.tones = 0")
        page.press("#soundDialog [data-param=vibrato]", "End")
        assert page.evaluate("window.tones") == 1
        choose("synth")
        page.wait_for_function("window.tones > 0")
        assert page.evaluate(labels) == ["Hauteur", "Durée", "Timbre", "Saturation", "Attaque", "Filtre"]
        choose("flute")
        assert page.get_attribute("#soundDialog [data-param=vibrato]", "aria-valuenow") == "100"
        page.click("#soundPick")
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert page.evaluate("document.querySelector('#soundDialog').scrollWidth <= document.querySelector('#soundDialog').clientWidth")
        page.click("#soundPick")
        page.click("#soundClose")
        page.reload()
        page.wait_for_function(loaded)
        assert page.evaluate("settings.lead.sound") == "flute" and page.evaluate("settings.lead.vibrato") == 2
        assert page.evaluate("settings.kick.sound") == "reel"
        assert errors == []
        browser.close()


def test_mixer_meters_keep_peaks_and_push_a_full_track(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.click("#mixerBtn")
        assert page.locator(".mixer .channel").count() == 13 and page.locator(".mixer .boost").count() == 12
        shown = "[...document.querySelectorAll('.mixer .channel')].filter(c => c.offsetParent).map(c => c.dataset.track)"
        assert page.evaluate(shown) == ["beat", "bass", "pad", "lead", "lead2", "total"]
        page.click(".unfold[data-group=beat]")
        assert len(page.evaluate(shown)) == 13
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        page.click(".boost[data-track=beat]")
        assert page.input_value(".mixer input[data-track=beat]") == "100"
        assert page.input_value(".mixer input[data-track=bass]") == "90"
        assert page.input_value(".mixer input[data-track=snare]") == "100"
        page.wait_for_function("meters.beat.peak > 0")
        page.fill(".mixer input[data-track=beat]", "80")
        page.fill(".mixer input[data-track=bass]", "100")
        page.click(".boost[data-track=kick]")
        assert page.input_value(".mixer input[data-track=kick]") == "100"
        assert page.input_value(".mixer input[data-track=snare]") == "90"
        page.wait_for_function("meters.kick.peak > 0 && meters.total.peak > 0 && meters.perc.peak === 0")
        assert "dB" in page.inner_text(".channel[data-track=kick] .peakdb")
        assert page.is_visible(".channel[data-track=kick] .meter .peak")
        page.click(".channel[data-track=kick] .peakdb")
        page.wait_for_function("!meters.perc.line.offsetParent")
        page.fill(".mixer input[data-track=kick]", "50")
        page.click(".boost[data-track=kick]")
        assert page.input_value(".mixer input[data-track=kick]") == "55"
        assert page.input_value(".mixer input[data-track=snare]") == "90"
        page.reload()
        assert page.input_value(".mixer input[data-track=snare]") == "90"
        assert page.input_value(".mixer input[data-track=beat]") == "80"
        assert page.is_visible(".mixer input[data-track=kick]")
        assert not errors
        browser.close()


def test_sounds_and_kits_are_saved_under_a_name(url, tmp_path):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        context = browser.new_context(viewport={"width": 320, "height": 667}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        unfold(page)
        page.click(".config[data-track=snare]")
        page.press("#soundDialog [data-param=cutoff]", "Home")
        assert page.evaluate("filters.snare.frequency.value") == 200
        page.press("#soundDialog [data-param=attack]", "End")
        page.fill("#soundSaveName", "Feutrée")
        page.click("#soundSave")
        assert page.inner_text("#soundName") == "Feutrée"
        page.press("#soundDialog [data-param=cutoff]", "End")
        assert page.inner_text("#soundName") == "Acoustique"
        assert page.evaluate("filters.snare.frequency.value") == 20000
        page.click("#soundPick")
        assert not page.is_visible("#soundForm")
        page.click("#soundList [data-mine='Feutrée']")
        assert page.evaluate("[settings.snare.cutoff, settings.snare.attack]") == [0, 2]
        assert page.evaluate("document.querySelector('#soundDialog').scrollWidth <= document.querySelector('#soundDialog').clientWidth")
        page.click("#soundClose")

        page.click("#filesBtn")
        page.fill("#kitName", "Studio")
        page.click("#kitSave")
        page.click("#filesClose")
        page.evaluate("settings.snare.cutoff = 2")
        page.click("#filesBtn")
        page.click("#kits .load")
        assert page.evaluate("settings.snare.cutoff") == 0
        with page.expect_download() as download:
            page.click("#exportBtn")
        path = tmp_path / download.value.suggested_filename
        download.value.save_as(path)
        page.evaluate("localStorage.clear()")
        page.set_input_files("#importFile", str(path))
        page.wait_for_selector("#message:has-text('1 son(s), 1 kit(s)')")
        assert page.locator("#kits li").count() == 1
        page.click("#kits .remove")
        page.click("#kits .remove")
        assert page.locator("#kits li").count() == 0
        page.click("#filesClose")

        page.click(".config[data-track=snare]")
        page.click("#soundPick")
        page.click("#soundList .forget")
        page.click("#soundList .forget")
        assert page.locator("#soundList .mine").count() == 0
        assert not errors
        browser.close()


def test_notes_have_a_strength_and_the_beat_can_swing(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        unfold(page)
        cell = ".cell[data-track=clap] >> nth=1"
        page.click(cell)
        assert page.evaluate("tracks.clap[1]") is True
        for expected, level in ((21, "2"), (11, "1"), (True, "0")):
            page.click(cell, delay=600)
            assert page.evaluate("tracks.clap[1]") == expected
            assert page.get_attribute(cell, "data-level") == level
        page.click(cell, button="right")
        assert page.evaluate("tracks.clap[1]") == 21
        page.click(cell)
        assert page.evaluate("tracks.clap[1]") is False
        page.click(".cell[data-track=shaker] >> nth=3", delay=600)
        page.click(".keys[data-track=bass]")
        note = ".roll[data-track=bass] .note[data-degree='5'][data-column='0']"
        page.click(note, delay=600)
        assert page.evaluate("tracks.bass[0]") == 25
        page.click("#bpmBtn")
        page.fill("#swing", "60")
        assert page.inner_text("#swingValue") == "Swing 60 %"
        page.evaluate("window.times = []; const v = voice; voice = (n, t, c, x) => { window.times.push([n, t]); v(n, t, c, x); };"
                      "tracks.kick[0] = tracks.kick[1] = tracks.kick[2] = true")
        page.click("#playBtn")
        page.wait_for_function("times.filter(x => x[0] === 'kick').length >= 3")
        page.click("#playBtn")
        a, b, c = page.evaluate("times.filter(x => x[0] === 'kick').slice(0, 3).map(x => x[1])")
        step = 15 / page.evaluate("Number(slider.value)")
        assert math.isclose(b - a, step * 1.3, abs_tol=0.002) and math.isclose(c - a, step * 2, abs_tol=0.002)
        page.reload()
        assert page.input_value("#swing") == "60"
        assert page.evaluate("[tracks.shaker[3], tracks.bass[0]]") == [21, 25]
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert not errors
        browser.close()


def test_chords_note_lengths_second_melody_and_repeated_blocks(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Intro]")
        page.select_option("#emotion", "Joie")
        page.click("#chords button >> nth=1")
        page.click("#chordList >> text=Ré m")
        chords = ["Do", "Ré m", "La m", "Fa"]
        assert page.locator("#chords button").all_inner_texts() == chords

        unfold(page)
        page.click(".keys[data-track=lead2]")
        roll = ".roll[data-track=lead2] "
        page.click(roll + ".hold")
        page.click(roll + ".hold")
        assert page.inner_text(roll + ".hold") == "Durée : 4 pas"
        page.click(roll + ".note[data-degree='5'][data-column='0']")
        assert page.evaluate("tracks.lead2[0]") == 405
        assert page.locator(roll + ".note[data-tail]").count() == 3
        page.click(roll + ".note[data-degree='5'][data-column='0']", delay=600)
        assert page.evaluate("tracks.lead2[0]") == 425

        page.click("#blockRepeat")
        assert page.inner_text("#blocks .block") == "1. Intro ×2"
        page.click("#blockAdd")
        page.click("#partDialog [data-part=Fin]")
        page.click("#bpmBtn")
        page.fill("#bpm", "240")
        page.evaluate("window.seen = []; const r = renderPlaylist; renderPlaylist = () => { if (song) seen.push(playing); r(); };")
        page.click("#songPlay")
        page.wait_for_function("seen.includes(1)", timeout=20000)
        assert [i for i in page.evaluate("seen") if i >= 0][:3] == [0, 0, 1]
        page.click("#songPlay")

        page.reload()
        assert page.locator("#chords button").all_inner_texts() == chords
        assert page.inner_text("#blocks .block >> nth=0") == "1. Intro ×2"
        assert page.evaluate("playlist.blocks[0].grid.lead2[0]") == 425
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert not errors
        browser.close()


def test_effects_pan_and_master_volume_are_kept_with_the_song(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)

        def preset(index):
            page.click("#filesBtn")
            page.click("button[data-folder=aiFolder]")
            page.locator("#songs button").nth(index).click()

        preset(0)
        page.click("#mixerBtn")
        page.click(".unfold[data-group=beat]")
        page.click(".fx[data-track=snare]")
        page.fill("#fxDialog [data-fx=pan]", "-50")
        page.fill("#fxDialog [data-fx=reverb]", "60")
        page.fill("#fxDialog [data-fx=echo]", "40")
        assert page.inner_text("#panValue") == "Gauche 50 %"
        page.click("#fxClose")
        page.fill(".mixer input[data-track=total]", "80")
        page.fill(".mixer input[data-track=beat]", "50")
        page.wait_for_function("meters.total.peak > 0")
        wet = "[panners.snare.pan.value, sends.snare.reverb.gain.value, sends.snare.echo.gain.value, output.gain.value]"
        assert page.evaluate(wet) == pytest.approx([-0.5, 0.3, 0.14, 0.6])
        assert page.evaluate("echo.delayTime.value") == pytest.approx(45 / page.evaluate("Number(slider.value)"))

        preset(1)
        assert page.evaluate("[effects.snare.reverb, volumes.total]") == [0, 100]
        preset(0)
        kept = "[effects.snare.pan, effects.snare.reverb, effects.snare.echo, volumes.total]"
        assert page.evaluate(kept) == [-50, 60, 40, 80]
        page.reload()
        assert page.evaluate(kept) == [-50, 60, 40, 80]
        assert "on" in page.get_attribute(".fx[data-track=snare]", "class")
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        assert not errors
        browser.close()


def test_ai_songs_load_with_structure_sounds_and_mix_and_stay_editable(url):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        lines = page.evaluate(
            "AI_SONGS.flatMap(s => Object.values(s.parts).flatMap(part => Object.values(part).flatMap(l => [].concat(l))))")
        assert all(len(line) == 16 and set(line) <= set(".-xXo12345678") for line in lines)
        assert page.evaluate(
            "AI_SONGS.every(s => Object.entries(s.sounds).every(([n, [id]]) => SOUNDS[n].some(o => o.id === id)))")
        count = page.evaluate("AI_SONGS.length")
        for i in range(count):
            page.click("#filesBtn")
            page.click("[data-folder=aiFolder]")
            page.locator("#aiSongs button").nth(i).click()
            assert page.evaluate(
                "i => playlist.title === AI_SONGS[i].title && playlist.blocks.length === AI_SONGS[i].structure.length"
                " && Number(slider.value) === AI_SONGS[i].bpm"
                " && NAMES.every(n => settings[n].sound === aiSounds(AI_SONGS[i])[n].sound)"
                " && playlist.blocks.every(b => NAMES.every(n => b.grid[n].length === STEPS))", i)
        assert page.evaluate("effects.pad.reverb") == 70
        assert page.evaluate("readPlaylists().length") == 0
        unfold(page)
        page.locator(".cell[data-track=clap]").first.click()
        page.click("#songSave")
        assert page.evaluate("readPlaylists()[0].blocks.some(b => b.grid.clap.some(Boolean))")
        assert not errors
        browser.close()


def test_song_is_exported_as_a_wav_file_without_breaking_playback(real_url, tmp_path):
    with sync_api.sync_playwright() as p:
        browser = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 320, "height": 667}, bypass_csp=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(real_url)
        page.click("#filesBtn")
        page.click("#wavBtn")
        assert "morceau" in page.inner_text("#wavMessage")
        assert "Rien" in page.inner_text("#wavMessage")
        page.click("#filesClose")
        assert page.evaluate("[...document.querySelectorAll('.toolbar button')].every(b => b.getBoundingClientRect().right <= innerWidth)")
        page.click(".fold[data-track=kick]")
        page.locator(".cell[data-track=kick]").first.click()
        page.click("#wavQuick")
        page.wait_for_selector("#wavLink", state="visible", timeout=90000)
        assert page.inner_text("#wavMessage").startswith("Pattern.wav")
        page.click("#filesClose")
        page.click("#filesBtn")
        page.click("[data-folder=aiFolder]")
        page.locator("#aiSongs button").first.click()
        page.click("#filesBtn")
        page.click("[data-folder=myFolder]")
        page.click("#wavBtn")
        page.wait_for_selector("#wavLink", state="visible", timeout=90000)
        with page.expect_download() as download:
            page.click("#wavLink")
        target = tmp_path / "song.wav"
        download.value.save_as(target)
        with wave.open(str(target)) as audio:
            assert (audio.getnchannels(), audio.getframerate(), audio.getsampwidth()) == (2, 44100, 2)
            seconds = audio.getnframes() / audio.getframerate()
            frames = array.array("h", audio.readframes(audio.getnframes()))
        expected = page.evaluate(
            "playlist.blocks.reduce((s, b) => s + (b.length || STEPS) * (b.repeat || 1), 0) * 15 / Number(slider.value) + TAIL")
        assert abs(seconds - expected) < 0.01
        assert 8000 < max(frames) < 32767
        assert page.evaluate("ctx instanceof AudioContext && buses.pad.context === ctx")
        page.click("#filesClose")
        page.click("#songPlay")
        page.wait_for_timeout(500)
        assert page.evaluate("Boolean(timer)")
        assert not errors
        browser.close()
