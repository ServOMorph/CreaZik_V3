import http.client
import json
import threading
from http.server import ThreadingHTTPServer

import pytest

import annonce_api
import server


def serve(handler, interface=None):
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    httpd.interface = interface
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def call(httpd, method, path, body=None, headers=None):
    c = http.client.HTTPConnection("127.0.0.1", httpd.server_address[1], timeout=10)
    c.request(method, path, body=body, headers=headers or {})
    r = c.getresponse()
    data = r.read()
    c.close()
    return r.status, data


@pytest.fixture
def public():
    httpd = serve(server.Handler, "user")
    yield httpd
    httpd.shutdown()
    httpd.server_close()


def test_public_port_has_no_admin(public):
    cookie = {"Cookie": f"{server.COOKIE}={server.STATE.session_value()}", "Content-Type": "application/json"}
    for path in ("/radio.html", "/ui.html", "/login", "/api/tests", "/api/suivi", "/api/radio/library",
                 "/api/radio/analytics", "/api/catalog/overrides", "/api/covers/review", "/plugins/gestion.js",
                 "/playlists/tests-ace/outputs/playlist_results.json"):
        assert call(public, "GET", path, headers=cookie)[0] in (401, 404), path
    for path in ("/login", "/api/radio/action", "/api/admin/jingle", "/api/skip", "/api/songs",
                 "/api/dynamics", "/creazik/api/radio/action"):
        assert call(public, "POST", path, body="{}", headers=cookie)[0] in (401, 404), path


def test_dev_ui_login_stays_under_prefix(monkeypatch):
    monkeypatch.setattr(server, "DEV_UNIFIED", True)
    httpd = serve(server.Handler, "user")
    try:
        c = http.client.HTTPConnection("127.0.0.1", httpd.server_address[1], timeout=10)
        c.request("GET", "/radio.html")
        r = c.getresponse()
        assert r.status == 303 and r.getheader("Location") == "/login?next=/radio.html"
        r.read()
        c.request("GET", "/radio.html", headers={"X-Forwarded-Prefix": "/creazik"})
        r = c.getresponse()
        assert r.getheader("Location") == "/creazik/login?next=/radio.html"
        r.read()
        c.close()
        status, data = call(httpd, "GET", "/login")
        assert status == 200 and b'action="login"' in data
    finally:
        httpd.shutdown()
        httpd.server_close()


def test_prefix(public):
    assert call(public, "GET", "/creazik")[0] == 303
    assert call(public, "GET", "/creazik/")[0] == 200
    status, data = call(public, "GET", "/creazik/api/session")
    assert status == 200 and json.loads(data)["public"] is True


def test_gateway_home_offers_radio_and_zik(public):
    status, data = call(public, "GET", "/creazik/")
    assert status == 200 and b'href="user.html"' in data and b'href="zik.html"' in data
    for path in ("/creazik/user.html", "/creazik/zik.html", "/creazik/zik.css", "/creazik/zik-donnees.js", "/creazik/zik-librairie.js", "/creazik/zik-sons.js",
                 "/creazik/zik-sequenceur.js", "/creazik/zik-interface.js", "/creazik/samples/kick.mp3"):
        assert call(public, "GET", path)[0] == 200, path
    assert b'id="playBtn"' in call(public, "GET", "/")[1]


def test_login_through_gateway_returns_to_radio(monkeypatch):
    monkeypatch.setattr(server, "DEV_UNIFIED", True)
    monkeypatch.setattr(server.STATE, "is_admin_id", lambda user: True)
    monkeypatch.setattr(server.STATE, "check_login", lambda user, password: True)
    httpd = serve(server.Handler, "user")
    try:
        for path, expected in (("/creazik/login", "/creazik/user.html"), ("/login", "/")):
            c = http.client.HTTPConnection("127.0.0.1", httpd.server_address[1], timeout=10)
            c.request("POST", path, body="user=admin&password=x",
                      headers={"Content-Type": "application/x-www-form-urlencoded"})
            r = c.getresponse()
            assert r.status == 303 and r.getheader("Location") == expected, path
            c.close()
    finally:
        httpd.shutdown()
        httpd.server_close()


def test_announce_api(monkeypatch):
    monkeypatch.setattr(annonce_api.Handler, "token", "secret")
    monkeypatch.setattr(annonce_api, "SENT", [])
    jobs = []
    monkeypatch.setattr(annonce_api.JOBS, "put", jobs.append)
    httpd = serve(annonce_api.Handler)
    good = {"Authorization": "Bearer secret"}
    body = json.dumps({"text": "Le branchement de la webradio est prêt."})
    try:
        assert call(httpd, "POST", "/api/annonce", body)[0] == 401
        assert call(httpd, "POST", "/api/annonce", json.dumps({"text": "a" * 201}), good)[0] == 400
        codes = [call(httpd, "POST", "/api/annonce", body, good)[0] for _ in range(7)]
    finally:
        httpd.shutdown()
        httpd.server_close()
    assert codes == [202] * 6 + [429] and len(jobs) == 6
