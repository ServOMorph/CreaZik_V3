import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pytest

sync_api = pytest.importorskip("playwright.sync_api")

ROOT = Path(__file__).resolve().parent.parent
DATA = ("radio_content.json", "scenes_spec.json", "taxonomy.json", "voice_jingles.json")
SPY = """
window.__els = new Set();
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function () {
    window.__els.add(this);
    if (window.__blocked) return Promise.reject(new DOMException('refus', 'NotAllowedError'));
    return play.call(this);
};
window.__sounding = () => [...window.__els].some(e => !e.paused && !e.error && e.readyState >= 2 && e.currentTime > 0 && /mp3/.test(e.currentSrc));
"""


AUDIO = re.compile(r"/playlists/.*\.(mp3|wav)(\?|$)")


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def silent(path, seconds, rate=8000):
    data = b"\x80" * int(seconds * rate)
    head = b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate, 1, 8)
    path.write_bytes(head + b"data" + struct.pack("<I", len(data)) + data)


@pytest.fixture
def site(tmp_path):
    """Copie du programme dans un dossier temporaire, avec de faux morceaux et ses propres ports."""
    web = tmp_path / "webradio"
    web.mkdir()
    for f in ROOT.iterdir():
        if f.suffix in (".py", ".js", ".html", ".css", ".png", ".jpg") or f.name in DATA:
            shutil.copy(f, web / f.name)
    for name in ("plugins", "profiles"):
        shutil.copytree(ROOT / name, web / name)
    shutil.copytree(ROOT.parent / "TEXTES" / "tools", tmp_path / "TEXTES" / "tools", ignore=shutil.ignore_patterns("__pycache__"))
    out = web / "playlists" / "essai" / "outputs"
    out.mkdir(parents=True)
    gens = []
    for i in range(1, 9):
        silent(out / f"{i:02d}.mp3", 90)
        (out / f"{i:02d}.wav.feat.json").write_text('{"duration_s": 90}', encoding="utf-8")
        shutil.copy(ROOT / "cover-placeholder.png", out / f"{i:02d}.cover.png")
        gens.append({"test_case_id": str(i), "name": f"Titre {i}", "status": "generated", "output_file": f"playlists/essai/outputs/{i:02d}.wav"})
    (out / "playlist_results.json").write_text(json.dumps({"generations": gens}), encoding="utf-8")
    (web / "playlists.json").write_text(json.dumps(
        [{"id": "essai", "label": "Essai", "results": "playlists/essai/outputs/playlist_results.json"}]), encoding="utf-8")
    (web / "radio_settings.json").write_text(json.dumps({"excluded": ["essai:8"], "weights": {"essai": 7}, "jingles_enabled": False}), encoding="utf-8")
    port, admin = free_port(), free_port()
    with open(tmp_path / "log.txt", "w") as log:
        proc = subprocess.Popen([sys.executable, "-B", "server.py", "--port", str(port), "--admin-port", str(admin), "--no-browser"],
                                cwd=web, stdout=log, stderr=log, env=dict(os.environ, CREAZIK_DEV_UNIFIED="1"))
        try:
            for _ in range(100):
                try:
                    urllib.request.urlopen(f"http://127.0.0.1:{admin}/api/me", timeout=1).read()
                    break
                except OSError:
                    time.sleep(0.1)
            yield type("Site", (), {"web": web, "user": f"http://127.0.0.1:{port}/", "admin": f"http://127.0.0.1:{admin}/"})
        finally:
            proc.kill()
            proc.wait()


@pytest.fixture
def browser():
    with sync_api.sync_playwright() as p:
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        yield b
        b.close()


def open_page(browser, url, admin=False, audio=None):
    ctx = browser.new_context(bypass_csp=True, viewport={"width": 390, "height": 800})
    if audio:
        ctx.route(AUDIO, audio)
    ctx.add_init_script(SPY)
    page = ctx.new_page()
    if admin:
        page.goto(url + "login")
        page.fill("#lu", "admin")
        page.fill("#lp", "admin")
        page.click("button")
    else:
        page.goto(url)
    page.wait_for_function("window.__radioDebug && window.__radioDebug().live.active.length")
    page.wait_for_function("window.__radioDebug().current")
    return page


def management(page):
    page.click('[data-plugin="gestion"] .plugin-toggle')
    page.wait_for_selector("iframe.admin-frame")
    for _ in range(100):
        frame = next((f for f in page.frames if f.url.endswith("radio.html")), None)
        if frame:
            frame.wait_for_function("typeof step === 'function'")
            return frame
        page.wait_for_timeout(50)
    raise AssertionError("page Gestion absente")


def test_coupure_pendant_le_chargement(site, browser):
    page = open_page(browser, site.user, audio=lambda r: r.abort())
    page.click("#playBtn")
    page.wait_for_timeout(1500)
    assert not page.evaluate("window.__sounding()")
    page.context.unroute(AUDIO)
    page.wait_for_function("window.__sounding()", timeout=12000)


@pytest.mark.parametrize("wake", ["window.dispatchEvent(new Event('online'))", "document.getElementById('playBtn').click()"])
def test_reprise_apres_une_longue_coupure(site, browser, wake):
    """Les 40 essais sont épuisés (plus de 5 minutes) : le retour du réseau ou un appui sur ▶ relance le morceau."""
    asked = []

    def refuse(route):
        asked.append(route.request.url)
        route.abort()

    page = open_page(browser, site.user, audio=refuse)
    page.evaluate("""() => {
        const later = window.setTimeout;
        window.setTimeout = (f, ms, ...a) => later(f, [2000, 4000, 8000].includes(ms) ? 1 : ms, ...a);
    }""")
    page.click("#playBtn")
    seen = -1
    while seen != len(asked):
        seen = len(asked)
        page.wait_for_timeout(3000)
    assert seen >= 41
    page.context.unroute(AUDIO)
    if "playBtn" in wake:
        page.click("#playBtn")
    page.evaluate(wake)
    page.wait_for_function("window.__sounding()", timeout=5000)


def test_essais_espaces_apres_une_erreur(site, browser):
    asked = []

    def refuse(route):
        if "mp3" in route.request.url:
            asked.append(time.time())
        route.abort()

    page = open_page(browser, site.user, audio=refuse)
    page.click("#playBtn")
    page.wait_for_timeout(8000)
    assert len(asked) == 3, asked
    assert 1.5 < asked[1] - asked[0] < 3 and 3.5 < asked[2] - asked[1] < 5


def test_premier_appui_apres_un_refus_du_navigateur(site, browser):
    page = open_page(browser, site.user)
    page.evaluate("window.__blocked = true")
    page.click("#playBtn")
    page.wait_for_function("!window.__radioDebug().listening")
    page.evaluate("window.__blocked = false")
    page.click("#playBtn")
    page.wait_for_timeout(500)
    assert page.evaluate("window.__radioDebug().listening")


def test_vote_change_en_une_demande_et_echec_signale(site, browser):
    page = open_page(browser, site.user)
    posts = []
    page.on("request", lambda r: posts.append(r.url.split("/api/")[1]) if r.method == "POST" else None)
    page.click("#thumbUp")
    page.wait_for_selector('#thumbUp[aria-pressed="true"]')
    page.click("#thumbDown")
    page.wait_for_selector('#thumbDown[aria-pressed="true"]')
    assert posts == ["vote", "vote"]
    page.route("**/api/vote*", lambda r: r.abort())
    page.click("#thumbUp")
    page.get_by_text("Vote non enregistré").wait_for(timeout=3000)
    assert page.get_attribute("#thumbDown", "aria-pressed") == "true"


def test_vote_administrateur_session_expiree(site, browser):
    """Session finie, page restée ouverte : le vote ne part pas en silence dans les votes d'auditeur."""
    page = open_page(browser, site.admin, admin=True)
    page.click("#thumbUp")
    page.wait_for_timeout(1500)
    before = (site.web / "votes.json").read_text(encoding="utf-8")
    page.context.clear_cookies()
    page.click("#thumbUp")
    page.wait_for_function("document.getElementById('voteHint') && /reconnectez/.test(document.getElementById('voteHint').textContent)", timeout=5000)
    assert (site.web / "votes.json").read_text(encoding="utf-8") == before and not (site.web / "user_votes.json").exists()


def test_vote_refuse_garde_l_ancien(site, browser):
    page = open_page(browser, site.user)
    page.click("#thumbUp")
    page.wait_for_selector('#thumbUp[aria-pressed="true"]')
    page.route("**/api/vote", lambda r: r.abort())
    page.click("#thumbDown")
    page.wait_for_timeout(800)
    stored = json.loads((site.web / "user_votes.json").read_text(encoding="utf-8"))["voters"]
    assert [v["vote"] for mine in stored.values() for v in mine.values()] == ["up"]


def test_gestion_mal_chargee_n_efface_rien(site, browser):
    page = open_page(browser, site.admin, admin=True)
    before = (site.web / "radio_settings.json").read_text(encoding="utf-8")
    blocked = re.compile(r"/(api/radio|radio_settings\.json)\?t=")
    page.route(blocked, lambda r: r.abort())
    frame = management(page)
    page.wait_for_timeout(1500)
    frame.evaluate("step('default_weight', 1, 0, 10)")
    page.wait_for_timeout(1000)
    assert (site.web / "radio_settings.json").read_text(encoding="utf-8") == before
    assert "non chargés" in frame.text_content("#saved") and frame.evaluate("document.getElementById('secPlay').inert")
    page.unroute(blocked)
    frame.wait_for_function("!document.getElementById('secPlay').inert", timeout=15000)
    assert frame.text_content("#v_default_weight") == "5"


def test_page_restee_ouverte_n_ecrase_pas(site, browser):
    pc = open_page(browser, site.admin, admin=True)
    old = management(pc)
    old.wait_for_function("document.getElementById('v_no_repeat').textContent === '3'")
    phone = management(open_page(browser, site.admin, admin=True))
    phone.wait_for_function("document.getElementById('v_no_repeat').textContent === '3'")

    def stored():
        return json.loads((site.web / "radio_settings.json").read_text(encoding="utf-8"))

    phone.evaluate("step('no_repeat', 1, 0, 50)")
    phone.wait_for_function("/^Enregistré/.test(document.getElementById('saved').textContent)")
    old.evaluate("step('default_weight', 1, 0, 10)")
    old.wait_for_function("!/^Enregistrement/.test(document.getElementById('saved').textContent)")
    assert stored()["no_repeat"] == 4 and stored()["excluded"] == ["essai:8"]
    assert "autre appareil" in old.text_content("#saved") and old.text_content("#v_no_repeat") == "4"
    for _ in range(2):
        old.evaluate("step('default_weight', 1, 0, 10)")
        old.wait_for_function("/^Enregistré/.test(document.getElementById('saved').textContent)")
    pc.wait_for_timeout(600)
    assert stored()["default_weight"] == 7 and stored()["no_repeat"] == 4


def test_geste_perdu_jamais_annonce_enregistre(site, browser):
    """Deux gestes rapprochés sur une page dépassée, réseau lent : le second ne doit pas afficher « Enregistré »."""
    pc = open_page(browser, site.admin, admin=True)
    old = management(pc)
    old.wait_for_function("document.getElementById('v_no_repeat').textContent === '3'")
    phone = management(open_page(browser, site.admin, admin=True))
    phone.wait_for_function("document.getElementById('v_no_repeat').textContent === '3'")
    phone.evaluate("step('no_repeat', 1, 0, 50)")
    phone.wait_for_function("/^Enregistré/.test(document.getElementById('saved').textContent)")
    old.evaluate("""() => {
        const send = window.fetch;
        window.fetch = async (url, o) => {
            if (/api\\/radio($|\\?)/.test(url)) await new Promise(done => setTimeout(done, 700));
            return send(url, o);
        };
    }""")
    old.evaluate("step('default_weight', 1, 0, 10)")
    pc.wait_for_timeout(500)
    old.evaluate("step('ads_every', 1, 1, 50)")
    pc.wait_for_timeout(4000)
    assert "autre appareil" in old.text_content("#saved")
    old.evaluate("step('default_weight', 1, 0, 10)")
    old.wait_for_function("/^Enregistré/.test(document.getElementById('saved').textContent)")
    stored = json.loads((site.web / "radio_settings.json").read_text(encoding="utf-8"))
    assert stored["no_repeat"] == 4 and stored["default_weight"] == 6


def test_favoris_de_deux_appareils_conserves(site, browser):
    frames = [management(open_page(browser, site.admin, admin=True)) for _ in range(2)]
    for f in frames:
        f.wait_for_selector("[data-fav]", state="attached")
    frames[0].evaluate("toggleFav('essai:1')")
    frames[1].evaluate("toggleFav('essai:2')")
    frames[1].evaluate("toggleFav('essai:3')")
    frames[1].evaluate("toggleFav('essai:3')")
    assert sorted(json.loads((site.web / "favorites.json").read_text(encoding="utf-8"))) == ["essai:1", "essai:2"]
    assert frames[1].get_attribute('[data-fav="essai:1"]', "class") == "fav-btn on"


def test_favoris_uniquement_prevenu(site, browser):
    frame = management(open_page(browser, site.admin, admin=True))
    frame.wait_for_function("document.getElementById('v_no_repeat').textContent === '3'")
    frame.evaluate("setBool('favorites_only', true)")
    frame.wait_for_function("/programmation normale/.test(document.body.textContent) && /Aucun favori/.test(document.body.textContent)", timeout=9000)


def test_pochettes_par_la_passerelle(site, browser):
    page = open_page(browser, site.admin + "creazik/", admin=True)
    page.click('[data-plugin="pochettes"] .plugin-toggle')
    page.wait_for_selector(".cov-img")
    assert page.evaluate("document.querySelector('.cov-img').src").startswith(site.admin + "creazik/playlists/")
    page.wait_for_function("document.querySelector('.cov-img').naturalWidth > 0", timeout=4000)


def test_cadenas_accessible_sous_le_menu_de_la_passerelle(site, browser):
    page = open_page(browser, site.admin, admin=True)
    before = page.locator("#sessionIcon").bounding_box()
    page.evaluate("""() => { const d = document.createElement('details'); d.className = 'passerelle-menu';
        d.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;font:600 14px system-ui';
        d.innerHTML = '<summary style="padding:8px 14px;display:block;background:#111c">Interfaces</summary>'; document.body.append(d); }""")
    lock = page.locator("#sessionIcon").bounding_box()
    assert before["y"] == 10
    for y in (2, lock["height"] / 2, lock["height"] - 2):
        assert page.evaluate("([x, y]) => !!document.elementFromPoint(x, y).closest('#sessionIcon')", [lock["x"] + 22, lock["y"] + y])


def test_precedent_pour_tous_remonte(site, browser):
    page = open_page(browser, site.admin, admin=True)

    def on_air():
        return page.evaluate("""async () => { const s = await (await fetch('api/radio/state')).json();
            return s.active.reduce((a, b) => b.start >= a.start ? b : a).key; }""")

    seen = [on_air()]
    for _ in range(3):
        page.click('.btn-global[data-act="next"]')
        page.wait_for_timeout(1000)
        seen.append(on_air())
    back = []
    for _ in range(3):
        page.click('.btn-global[data-act="prev"]')
        page.wait_for_timeout(1000)
        back.append(on_air())
    assert back == seen[:3][::-1]


def test_fichier_illisible_signale_a_l_administrateur(site, browser):
    page = open_page(browser, site.admin, admin=True)
    (site.web / "votes.json").write_text('{"tracks"', encoding="utf-8")
    page.get_by_text("votes.json est illisible").wait_for(timeout=8000)
    page.click("#thumbUp")
    page.get_by_text("Vote non enregistré").wait_for(timeout=5000)
    assert (site.web / "votes.json").read_text(encoding="utf-8") == '{"tracks"'
