import http.client
import json
import threading
from http.server import ThreadingHTTPServer

import pytest

import server


@pytest.fixture
def auditor(tmp_path, monkeypatch):
    votes = tmp_path / "user_votes.json"
    monkeypatch.setattr(server, "USER_VOTES_FILE", votes)
    monkeypatch.setattr(server, "_vote_times", {})
    key = "auto:1"
    monkeypatch.setattr(server.ENGINE.cat, "tracks", {key: {}})

    def refuse(*a, **k):
        raise AssertionError("un vote auditeur ne doit pas toucher les votes de gestion")

    monkeypatch.setattr(server, "apply_vote", refuse)
    monkeypatch.setattr(server, "reset_mine", refuse)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    httpd.interface = "user"
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    jar = {}

    def post(path, body):
        conn = http.client.HTTPConnection("127.0.0.1", httpd.server_address[1], timeout=10)
        headers = {"Content-Type": "application/json", "X-Creazik-Ui": "user"}
        if jar:
            headers["Cookie"] = "; ".join(f"{k}={v}" for k, v in jar.items())
        conn.request("POST", path, body=json.dumps(body), headers=headers)
        r = conn.getresponse()
        data = r.read()
        for c in r.msg.get_all("Set-Cookie") or []:
            name, _, value = c.split(";")[0].partition("=")
            jar[name] = value
        conn.close()
        return r.status, json.loads(data)

    yield post, key, votes, jar
    httpd.shutdown()
    httpd.server_close()


def test_auditor_vote_replace_and_remove(auditor):
    post, key, votes, jar = auditor
    status, data = post("/api/vote", {"key": key, "vote": "up", "count": 5})
    assert status == 200 and (data["up"], data["down"]) == (1, 0)
    assert list(jar) == [server.VOTER_COOKIE_USER]
    data = post("/api/vote", {"key": key, "vote": "down"})[1]
    assert (data["up"], data["down"], data["score"]) == (0, 1, -1)
    data = post("/api/vote/reset", {"key": key})[1]
    assert (data["up"], data["down"]) == (0, 0)
    stored = json.loads(votes.read_text(encoding="utf-8"))
    assert stored["voters"] == {jar[server.VOTER_COOKIE_USER]: {}}


def test_auditor_vote_refusals(auditor):
    post, key, votes, _ = auditor
    assert post("/api/vote", {"key": key, "vote": "maybe"})[0] == 400
    assert post("/api/vote", {"key": "inconnue:1", "vote": "up"})[0] == 400
    assert not votes.exists()
