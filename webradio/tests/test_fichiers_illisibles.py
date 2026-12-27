import http.client
import json
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))

import accounts  # noqa: E402
import catalog_build  # noqa: E402
import covers_review  # noqa: E402
import server  # noqa: E402
import user_songs  # noqa: E402
from radio_engine import RadioEngine  # noqa: E402

TRONQUE = '{"tracks": {"a:1": {"up": 30'
TEST_FILE = "playlists/tests-ace/outputs/01.mp3"


@pytest.fixture
def data(tmp_path, monkeypatch):
    for name, file in (("VOTES_FILE", "votes.json"), ("USER_VOTES_FILE", "user_votes.json"),
                       ("COMMENTS_FILE", "comments.json"), ("TESTS_STATE", "tests_state.json")):
        monkeypatch.setattr(server, name, tmp_path / file)
    monkeypatch.setattr(server, "tests_list", lambda: [{"file": TEST_FILE}])
    monkeypatch.setattr(server.ENGINE, "db", None)
    monkeypatch.setattr(server, "_vote_times", {})
    return tmp_path


def comment():
    with server.COMMENTS_LOCK:
        items = server.read_comments()
        server.write_json_atomic(server.COMMENTS_FILE, items + [{"id": "x"}])


WRITES = [
    ("votes.json", lambda d: server.apply_vote("v", "a:1", "up")),
    ("votes.json", lambda d: server.reset_mine("v", "a:1")),
    ("votes.json", lambda d: server.reset_votes("a:1")),
    ("user_votes.json", lambda d: server.set_user_vote("v", "a:1", "up")),
    ("comments.json", lambda d: comment()),
    ("tests_state.json", lambda d: server.tests_vote(TEST_FILE, "up")),
    ("tests_state.json", lambda d: server.tests_comment(TEST_FILE, "bien")),
    ("tests_state.json", lambda d: server.tests_mark_played(TEST_FILE)),
    ("covers.json", lambda d: covers_review.update_item("a:1", {"status": "redo"}, d / "covers.json")),
    ("catalog_classement.json", lambda d: catalog_build.set_classement(d, {"a:1": {"jingle": False}}, "a:1", "", "")),
    ("comptes.json", lambda d: accounts.add_account("Essai", "essai", "classique", path=d / "comptes.json")),
    ("catalog_overrides.json", lambda d: engine(d).edit_catalog("rename_track", {"key": "a:1", "name": "Neuf"})),
]


def engine(root):
    (root / "playlists.json").write_text(json.dumps([{"id": "a", "label": "a", "results": "a/r.json"}]), encoding="utf-8")
    return RadioEngine(root)


@pytest.mark.parametrize("content", [TRONQUE, "", "[]x", "12"])
@pytest.mark.parametrize("name,write", WRITES, ids=[f"{n}-{i}" for i, (n, _) in enumerate(WRITES)])
def test_fichier_illisible_jamais_reecrit(data, name, write, content):
    path = data / name
    path.write_text(content, encoding="utf-8")
    with pytest.raises(Exception, match="rien n'"):
        write(data)
    assert path.read_text(encoding="utf-8") == content


@pytest.mark.parametrize("name,write", WRITES, ids=[f"{n}-{i}" for i, (n, _) in enumerate(WRITES)])
def test_fichier_absent_vaut_vide(data, name, write):
    write(data)
    assert not list(data.glob("*.tmp")) and not list(data.glob("*.illisible-*"))


def test_copie_gardee_une_seule_fois(data):
    server.VOTES_FILE.write_text(TRONQUE, encoding="utf-8")
    for _ in range(3):
        with pytest.raises(Exception):
            server.apply_vote("v", "a:1", "up")
    copies = list(data.glob("votes.json.illisible-*"))
    assert len(copies) == 1 and copies[0].read_text(encoding="utf-8") == TRONQUE


def test_comptes_sans_copie(data):
    (data / "comptes.json").write_text(TRONQUE, encoding="utf-8")
    with pytest.raises(Exception):
        accounts.add_account("Essai", "essai", "classique", path=data / "comptes.json")
    assert [f.name for f in data.iterdir() if f.is_file()] == ["comptes.json"]


def test_copie_de_la_veille(data):
    server.apply_vote("v", "a:1", "up")
    server.apply_vote("v", "a:1", "up")
    server.apply_vote("v", "a:1", "up")
    veille = json.loads((data / "votes.json.veille").read_text(encoding="utf-8"))
    assert veille["tracks"]["a:1"]["up"] == 1
    assert json.loads(server.VOTES_FILE.read_text(encoding="utf-8"))["tracks"]["a:1"]["up"] == 3


def test_modifie_a_la_main_avec_bom(data):
    server.VOTES_FILE.write_text(json.dumps({"tracks": {"a:1": {"up": 30, "down": 0, "score": 30}}}), encoding="utf-8-sig")
    server.apply_vote("v", "a:1", "up")
    assert server.read_votes()["tracks"]["a:1"]["up"] == 31


def test_registre_illisible_pas_remplace_par_les_creations(data, monkeypatch):
    pl = data / "playlists" / user_songs.PID
    for name, value in (("HERE", data), ("PL_DIR", pl), ("OUT", pl / "outputs"), ("LYRICS_DIR", pl / "lyrics"), ("CONFIG", pl / "config.json")):
        monkeypatch.setattr(user_songs, name, value)
    (data / "playlists.json").write_text('[{"id": "a"', encoding="utf-8")
    with pytest.raises(Exception, match="rien n'"):
        user_songs.ensure_playlist()
    assert (data / "playlists.json").read_text(encoding="utf-8") == '[{"id": "a"'


def test_cle_de_session_bloquee_pas_remplacee(tmp_path, monkeypatch):
    path = tmp_path / "essai.key"
    path.write_text("ab" * 32, encoding="utf-8")
    monkeypatch.setattr(accounts.time, "sleep", lambda s: None)
    real = Path.read_text

    def locked(self, *a, **k):
        if self == path:
            raise PermissionError("verrou")
        return real(self, *a, **k)

    monkeypatch.setattr(Path, "read_text", locked)
    accounts.load_secret(path)
    monkeypatch.setattr(Path, "read_text", real)
    assert path.read_text(encoding="utf-8") == "ab" * 32


def test_votes_pendant_des_lectures(data):
    """Sous Windows, une lecture en cours refuse le remplacement du fichier : aucun vote ne doit se perdre."""
    server.set_user_vote("v0", "a:0", "up")
    stop, errors = threading.Event(), []

    def read():
        while not stop.is_set():
            try:
                server.user_votes_mine("v0")
                with open(server.USER_VOTES_FILE, "rb") as f:
                    f.read()
                    time.sleep(0.001)
            except PermissionError:
                pass
            time.sleep(0.002)

    def vote(n):
        for i in range(25):
            try:
                server.set_user_vote(f"v{n}", f"a:{i}", "up")
            except Exception as e:
                errors.append(e)

    readers = [threading.Thread(target=read) for _ in range(3)]
    voters = [threading.Thread(target=vote, args=(n,)) for n in range(1, 5)]
    for t in readers + voters:
        t.start()
    for t in voters:
        t.join()
    stop.set()
    for t in readers:
        t.join()
    stored = json.loads(server.USER_VOTES_FILE.read_text(encoding="utf-8"))["voters"]
    assert not errors and all(len(stored[f"v{n}"]) == 25 for n in range(1, 5))


@pytest.fixture
def sites():
    out = {}
    for interface in ("user", "admin"):
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        httpd.interface = interface
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        out[interface] = httpd
    yield {k: v.server_address[1] for k, v in out.items()}
    for httpd in out.values():
        httpd.shutdown()
        httpd.server_close()


def call(port, method, path, body=None, admin=False, **headers):
    headers = {k.replace("_", "-"): v for k, v in headers.items()}
    headers.setdefault("Content-Type", "application/json")
    if admin:
        headers["Cookie"] = f"{server.COOKIE}={server.STATE.session_value()}"
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=20)
    c.request(method, path, body=None if body is None else json.dumps(body), headers=headers)
    r = c.getresponse()
    raw = r.read()
    c.close()
    try:
        return r.status, json.loads(raw)
    except ValueError:
        return r.status, raw


def test_reponse_claire_quand_illisible(data, sites, monkeypatch):
    monkeypatch.setattr(server.ENGINE.cat, "tracks", {"auto:1": {}})
    for f in (server.VOTES_FILE, server.USER_VOTES_FILE, server.COMMENTS_FILE, server.TESTS_STATE):
        f.write_text(TRONQUE, encoding="utf-8")
    for path, body in (("/api/vote", {"key": "auto:1", "vote": "up"}), ("/api/vote/reset", {"key": "auto:1"}),
                       ("/api/comments", {"text": "bonjour"})):
        status, d = call(sites["user"], "POST", path, body, X_Creazik_Ui="user")
        assert status == 503 and "rien n'a été enregistré" in d["error"] and ".json" not in d["error"], path
    assert call(sites["user"], "GET", "/api/votes")[0] == 503
    assert call(sites["user"], "GET", "/api/comments")[0] == 503
    status, d = call(sites["admin"], "POST", "/api/tests/vote", {"file": TEST_FILE, "vote": "up"}, admin=True)
    assert status == 503 and "tests_state.json" in d["error"]


TARGETS = [("/api/radio", {"excluded": ["a:1"]}, {"excluded": []}), ("/api/favorites", ["a:1"], []),
           ("/api/content", {"ads": [1]}, {"ads": []})]


@pytest.fixture
def targets(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "ADMIN_POST_TARGETS", {
        p: (tmp_path / Path(f).name, kind) for p, (f, kind) in server.ADMIN_POST_TARGETS.items()})
    return {p: f for p, (f, _) in server.ADMIN_POST_TARGETS.items()}


@pytest.mark.parametrize("path,mine,other", TARGETS)
def test_page_ancienne_refusee(targets, sites, path, mine, other):
    file, port = targets[path], sites["admin"]
    file.write_text(json.dumps(mine), encoding="utf-8")
    status, d = call(port, "POST", path, other, admin=True)
    assert status == 409 and "recharge" in d["error"]
    assert json.loads(file.read_text(encoding="utf-8")) == mine


@pytest.mark.parametrize("path,mine,other", TARGETS)
def test_versions(targets, sites, path, mine, other):
    file, port = targets[path], sites["admin"]
    first = call(port, "GET", path, admin=True)[1]
    assert first["data"] in ({}, []) and first["version"]
    status, d = call(port, "POST", path, mine, admin=True, X_Creazik_Version=first["version"])
    assert status == 200 and call(port, "GET", path, admin=True)[1] == {"version": d["version"], "data": mine}
    status, late = call(port, "POST", path, other, admin=True, X_Creazik_Version=first["version"])
    assert status == 409 and "rien n'a été enregistré" in late["error"]
    assert json.loads(file.read_text(encoding="utf-8")) == mine
    assert call(port, "POST", path, other, admin=True, X_Creazik_Version=d["version"])[0] == 200
    file.write_text(TRONQUE, encoding="utf-8")
    assert call(port, "GET", path, admin=True)[0] == 503
    assert call(port, "POST", path, other, admin=True, X_Creazik_Version=d["version"])[0] == 503
    assert file.read_text(encoding="utf-8") == TRONQUE
    assert call(port, "GET", path)[0] == 401 and call(sites["user"], "GET", path)[0] in (401, 404)


def test_autre_site_refuse(data, sites, monkeypatch):
    monkeypatch.setattr(server.ENGINE.cat, "tracks", {"auto:1": {}})
    skipped = []
    monkeypatch.setattr(server.ENGINE, "action", lambda *a: skipped.append(a))
    port = sites["admin"]
    host = f"127.0.0.1:{port}"
    vote = {"key": "auto:1", "vote": "down", "count": 200}
    for headers in ({"Origin": "https://ailleurs.example"}, {"Origin": "null"}, {"Sec_Fetch_Site": "cross-site"}):
        assert call(port, "POST", "/api/skip", {}, **headers)[0] == 403, headers
        assert call(port, "POST", "/api/vote", vote, **headers)[0] == 403, headers
    assert not skipped and not server.VOTES_FILE.exists()
    assert call(port, "POST", "/api/skip", {})[0] in (401, 404)
    assert not skipped
    monkeypatch.setattr(server, "USER_VOTES_FILE", data / "user_votes.json")
    for headers in ({}, {"Origin": f"http://{host}"}, {"Sec_Fetch_Site": "same-origin", "Origin": f"http://{host}"},
                    {"Origin": "https://passerelle.example", "X_Forwarded_Host": "passerelle.example"}):
        assert call(port, "POST", "/api/vote", dict(vote, count=1), **headers)[0] == 200, headers
    assert call(port, "POST", "/login", {}, Origin="null")[0] in (401, 429)
    server.STATE.login_fails.clear()


def test_reponse_recue_meme_si_le_corps_est_ignore(sites, monkeypatch):
    """Sans lecture du corps, Windows coupe la connexion (WinError 10053) et la réponse est perdue."""
    monkeypatch.setattr(server.Handler, "log_message", lambda *a: None)
    left = []
    finish = server.Handler.finish

    def spy(handler):
        handler.connection.setblocking(False)
        try:
            left.append(handler.rfile.peek(1))
        except (BlockingIOError, ValueError):
            left.append(b"")
        handler.connection.setblocking(True)
        finish(handler)

    monkeypatch.setattr(server.Handler, "finish", spy)
    big = {"x": "a" * 400_000}
    for port, path, body, code, extra in (
            (sites["user"], "/login", {}, 404, {}), (sites["admin"], "/api/radio/action", {}, 401, {}),
            (sites["user"], "/api/vote", {}, 403, {"Origin": "https://autre.example"}),
            (sites["user"], "/login", big, 404, {}), (sites["user"], "/api/vote", big, 400, {})):
        for _ in range(20):
            assert call(port, "POST", path, body, **extra)[0] == code, path
    assert len(left) >= 100 and not any(left)


def test_annonce_deja_programmee_pas_repetee(tmp_path, monkeypatch):
    """Demande impossible à supprimer un moment (fichier ouvert ailleurs) : programmée une seule fois."""
    monkeypatch.setattr(server.ENGINE.cat, "refresh", lambda: False)
    asked = []
    monkeypatch.setattr(server.ENGINE, "add_urgent", lambda key: asked.append(key) or True)
    f = tmp_path / "1.json"
    f.write_text('{"key": "jingles-annonces:1"}', encoding="utf-8")
    with open(f, "rb"):
        for _ in range(3):
            server.process_announce(f)
        assert f.exists()
    server.process_announce(f)
    assert asked == ["jingles-annonces:1"] and not f.exists()


def test_vote_public_sans_effet_sur_la_programmation(data, sites, monkeypatch):
    monkeypatch.setattr(server.ENGINE.cat, "tracks", {"auto:1": {}})
    vote = {"key": "auto:1", "vote": "down", "count": 200}
    for unified in (False, True):
        monkeypatch.setattr(server, "DEV_UNIFIED", unified)
        assert call(sites["user"], "POST", "/api/vote", vote)[0] == 200
        assert not server.VOTES_FILE.exists()
    assert call(sites["admin"], "POST", "/api/vote", vote, admin=True)[0] == 200
    assert server.read_votes()["tracks"]["auto:1"]["down"] == 200


@pytest.mark.filterwarnings("ignore::pytest.PytestUnhandledThreadExceptionWarning")
def test_annonces_malformees_ne_bloquent_pas(tmp_path, monkeypatch):
    sent, stop = [], threading.Event()
    monkeypatch.setattr(server, "ANNOUNCE_REQUESTS", tmp_path)
    monkeypatch.setattr(server.ENGINE, "add_urgent", lambda key: sent.append(key) or True)
    monkeypatch.setattr(server.ENGINE.cat, "refresh", lambda: None)

    def nap(_):
        if stop.is_set():
            raise SystemExit
        threading.Event().wait(0.01)

    monkeypatch.setattr(server, "time", type("T", (), {"sleep": staticmethod(nap), "time": staticmethod(time.time)}))
    (tmp_path / "1.json").write_text('["liste"]', encoding="utf-8")
    (tmp_path / "2.json").write_text('{"key": "coup', encoding="utf-8")
    (tmp_path / "3.json").write_text('{"key": "jingles-annonces:3"}', encoding="utf-8")
    t = threading.Thread(target=server.watch_announce_requests, daemon=True)
    t.start()
    deadline = time.time() + 5
    while time.time() < deadline and (not sent or list(tmp_path.glob("*.json"))):
        threading.Event().wait(0.02)
    alive = t.is_alive()
    stop.set()
    t.join(5)
    assert alive and sent == ["jingles-annonces:3"] and not list(tmp_path.glob("*.json"))
    assert sorted(f.name for f in (tmp_path / "rejetees").iterdir()) == ["1.json", "2.json"]


def test_annonces_simultanees_numeros_differents(tmp_path, monkeypatch):
    import annonce
    out = tmp_path / "jingles" / "annonces" / "outputs"
    monkeypatch.setattr(annonce, "WEB", tmp_path)
    monkeypatch.setattr(annonce, "OUT", out)
    monkeypatch.setattr(annonce, "RESULTS", out / "playlist_results.json")
    monkeypatch.setattr(annonce, "REQUESTS", tmp_path / "annonces_requests")
    (tmp_path / "playlists.json").write_text("[]", encoding="utf-8")
    barrier = threading.Barrier(3)

    def voice(text, wav):
        barrier.wait(10)
        Path(wav).write_text(text, encoding="utf-8")

    monkeypatch.setattr(annonce, "synthesize", voice)
    monkeypatch.setattr(annonce, "finalize", lambda wav, mp3: Path(mp3).write_bytes(Path(wav).read_bytes()) and 3.0)
    args = threading.local()
    monkeypatch.setattr(annonce.argparse.ArgumentParser, "parse_args", lambda self: args.value)

    def run(text):
        args.value = annonce.argparse.Namespace(texte=text, affiche=None, sans_diffusion=False, moteur="chatterbox", habillage=None, json=False)
        annonce.main()

    threads = [threading.Thread(target=run, args=(f"texte {i}",)) for i in range(3)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    gens = json.loads(annonce.RESULTS.read_text(encoding="utf-8"))["generations"]
    assert sorted(g["test_case_id"] for g in gens) == ["1", "2", "3"]
    for g in gens:
        mp3 = out / f"{int(g['test_case_id']):02d}_annonce.mp3"
        assert mp3.read_text(encoding="utf-8") == g["prompt"]
    assert len(list(annonce.REQUESTS.glob("*.json"))) == 3 and not list(out.glob("*.reserve"))
