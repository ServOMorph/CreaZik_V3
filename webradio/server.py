import argparse
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sys
import threading
import time
import webbrowser
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

import accounts
import admin_jingle
import catalog_build
import covers_review
import storage
import user_songs
from radio_engine import RadioEngine
from stats_db import parse_level

HERE = Path(__file__).parent.resolve()
CRED_FILE = HERE / "admin_credentials.json"
COMMENTS_FILE = HERE / "comments.json"
COOKIE = "creazik_admin"
SESSION_COOKIE = "creazik_session"
VIEW_AS_COOKIE = "creazik_view_as"
URL_PREFIX = "/creazik"
PRIVATE_PREFIXES = ("/playlists/tests-ace/", "/playlists/tests-modeles/")
DEV_UNIFIED = os.environ.get("CREAZIK_DEV_UNIFIED") == "1"
MAX_BODY = 256 * 1024
DISCARD_MAX = 8 * 1024 * 1024
BODY_TIMEOUT_S = 30
PBKDF2_ROUNDS = 200_000
LOGIN_WINDOW_S = 60
LOGIN_MAX_FAILS = 5
COMMENT_WINDOW_S = 60
COMMENT_MAX_PER_WINDOW = 3
COMMENT_MAX_STORED = 1000

ADMIN_POST_TARGETS = {
    "/api/favorites": (HERE / "favorites.json", "list"),
    "/api/radio": (HERE / "radio_settings.json", "dict"),
    "/api/content": (HERE / "radio_content.json", "dict"),
}
VERSION_HEADER = "X-Creazik-Version"

STATIC_FILES = {"/user.html", "/silence.wav", "/listen.css", "/listen.js", "/mascot.js", "/visuals.js", "/cover-placeholder.png",
                "/traveling-sound.png", "/pub-robot.jpg", "/scenes.js", "/transitions.js", "/motion.js", "/scenes_spec.json", "/radio_content.json",
                "/playlists.json", "/favorites.json", "/radio_settings.json", "/fonts/Sora-latin.woff2",
                "/plugins/index.json", "/accueil.html", "/zik.html", "/zik.css",
                "/zik-donnees.js", "/zik-librairie.js", "/zik-sons.js", "/zik-sequenceur.js", "/zik-interface.js",
                "/zik-morceaux.js"}
STATIC_PATTERNS = [
    re.compile(r"^/plugins/[\w\-]+\.(?:js|css)$"),
    re.compile(r"^/samples/[\w\-]+\.mp3$"),
    re.compile(r"^/(?:playlists|jingles)/[\w\-]+/outputs/playlist_results\.json$"),
    re.compile(r"^/(?:playlists|jingles)/[\w\-]+/outputs/[^/]+\.cover\.png$"),
    re.compile(r"^/(?:playlists|jingles)/[\w\-]+/outputs/[^/]+\.(?:wav|mp3|flac|ogg)$"),
    re.compile(r"^/(?:playlists|jingles)/[\w\-]+/outputs/[^/]+\.(?:wav|mp3|flac|ogg)\.viz\.json$"),
    re.compile(r"^/[\w\-]+/(?:outputs/)?[^/]+\.(?:wav|mp3|flac|ogg)\.viz\.json$"),
    re.compile(r"^/radio/[\w\-]+\.json$"),
]
ADMIN_PAGES = {"/radio.html", "/ui.html"}
LOGIN_NEXT = ("/", "/radio.html", "/ui.html")
REDIRECT_HOME = {"/listen.html", "/suivi.html", "/index.html"}
PLUGIN_FILE_RE = re.compile(r"^/plugins/([\w\-]+\.(?:js|css))$")
SUIVI_FILE = HERE.parent / "suivi_travail" / "etat.json"

RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")
RESULTS_RE = re.compile(r"^/(?:playlists|jingles)/[\w\-]+/outputs/playlist_results\.json$")
CTRL_RE = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")

CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
       "media-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")

LOGIN_PAGE = """<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>CréaZik IA WebRadio - Connexion</title>
<style>
body{font-family:-apple-system,Segoe UI,sans-serif;background:#1e1e2e;color:#e0e0e0;display:flex;
min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}
form{background:rgba(255,255,255,.06);border:1px solid #ff6b9d;border-radius:12px;padding:20px;width:100%;max-width:360px}
h1{font-size:1.2em;color:#ff6b9d;margin:0 0 14px}
input{width:100%;box-sizing:border-box;min-height:44px;padding:8px 10px;border-radius:8px;border:1px solid #666;
background:#2d2d44;color:#fff;font-size:1em;margin-bottom:12px}
button{width:100%;min-height:44px;border-radius:8px;border:none;background:#ff6b9d;color:#fff;font-size:1em;font-weight:600}
a{color:#6496ff;font-size:.85em}
.err{color:#f44336;font-size:.85em;margin-bottom:10px}
</style></head><body>
<form method="post" action="login">
<h1>CréaZik IA WebRadio - Connexion</h1>
__ERR__
<input type="hidden" name="next" value="__NEXT__">
<label for="lu" style="font-size:.85em">Identifiant</label>
<input id="lu" type="text" name="user" placeholder="Identifiant" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required autofocus>
<label for="lp" style="font-size:.85em">Mot de passe</label>
<input id="lp" type="password" name="password" placeholder="Mot de passe" autocomplete="current-password" required>
<button type="submit">Se connecter</button>
<p style="margin:12px 0 0"><a href="./">Retour à l'écoute</a></p>
</form></body></html>"""


hash_pw = accounts.hash_pw


def new_credentials(password, default):
    salt = secrets.token_hex(16)
    return {"user": "admin", "salt": salt, "hash": hash_pw(password, salt), "default": default}


def load_credentials():
    if CRED_FILE.exists():
        return json.loads(CRED_FILE.read_text(encoding="utf-8"))
    cred = new_credentials("admin", True)
    CRED_FILE.write_text(json.dumps(cred, indent=2), encoding="utf-8")
    return cred


class State:
    def __init__(self):
        self.lock = threading.Lock()
        self.cred = load_credentials()
        self.session_secret = accounts.load_secret()
        self.login_fails = []
        self.comment_times = {}

    def session_value(self):
        return hmac.new(bytes.fromhex(self.cred["hash"]), b"creazik-admin-session-v1", hashlib.sha256).hexdigest()

    def check_login(self, user, password):
        ok_user = hmac.compare_digest(accounts.norm_id(user).encode(), accounts.norm_id(self.cred["user"]).encode())
        ok_pw = hmac.compare_digest(hash_pw(password, self.cred["salt"]), self.cred["hash"])
        return ok_user and ok_pw

    def is_admin_id(self, user):
        return accounts.norm_id(user) == accounts.norm_id(self.cred["user"])

    def set_password(self, password):
        self.cred = new_credentials(password, False)
        tmp = CRED_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.cred, indent=2), encoding="utf-8")
        os.replace(tmp, CRED_FILE)

    def login_blocked(self):
        now = time.time()
        with self.lock:
            self.login_fails[:] = [t for t in self.login_fails if now - t < LOGIN_WINDOW_S]
            return len(self.login_fails) >= LOGIN_MAX_FAILS

    def register_fail(self):
        with self.lock:
            self.login_fails.append(time.time())

    def comment_allowed(self, ip):
        now = time.time()
        with self.lock:
            times = [t for t in self.comment_times.get(ip, []) if now - t < COMMENT_WINDOW_S]
            if len(times) >= COMMENT_MAX_PER_WINDOW:
                self.comment_times[ip] = times
                return False
            times.append(now)
            self.comment_times[ip] = times
            return True


STATE = State()
ENGINE = RadioEngine(HERE, persist=True)
SONG_STATUS_RE = re.compile(r"^/api/songs/([0-9a-f]{32})$")
JINGLE_STATUS_RE = re.compile(r"^/api/admin/jingle/([0-9a-f]{32})$")
JINGLES = admin_jingle.JingleQueue()


def schedule_song(key):
    jingle = user_songs.ensure_jingle()
    with ENGINE.lock:
        ENGINE.cat.refresh()
        if not ENGINE.action("front", {"key": key}):
            return False
        if jingle:
            ENGINE.add_urgent(jingle, follow=key)
    suffix = f" avec jingle {jingle}" if jingle else " sans jingle"
    sys.stderr.write(f"[{datetime.now():%H:%M:%S}] création {key} programmée{suffix}\n")
    return True


SONGS = user_songs.SongQueue(schedule=schedule_song)
COMMENTS_LOCK = threading.Lock()

VOTES_FILE = HERE / "votes.json"
VOTES_LOCK = threading.Lock()
USER_VOTES_FILE = HERE / "user_votes.json"
VOTE_KEY_RE = re.compile(r"^[\w\-]+:\d{1,4}$")
VOTER_COOKIE = "creazik_voter"
VOTER_COOKIE_USER = "creazik_voter_u"
VOTE_WINDOW_S = 60
VOTE_MAX_PER_WINDOW = 600
VOTE_MAX_BATCH = 200
_vote_times = {}


def read_votes():
    data = storage.read(VOTES_FILE, {}, dict)
    data.setdefault("tracks", {})
    data.setdefault("voters", {})
    return data


def read_user_votes():
    data = storage.read(USER_VOTES_FILE, {}, dict)
    data.setdefault("voters", {})
    return data


def set_user_vote(voter, key, vote):
    with VOTES_LOCK:
        data = read_user_votes()
        mine = data["voters"].setdefault(voter, {})
        if vote is None:
            mine.pop(key, None)
        else:
            mine[key] = {"vote": vote, "t": datetime.now().astimezone().isoformat(timespec="seconds")}
        write_json_atomic(USER_VOTES_FILE, data)
    cur = mine.get(key, {}).get("vote")
    return {"up": 1 if cur == "up" else 0, "down": 1 if cur == "down" else 0}


def user_votes_mine(voter):
    with VOTES_LOCK:
        mine = read_user_votes()["voters"].get(voter, {})
    return {k: {"up": 1 if v.get("vote") == "up" else 0, "down": 1 if v.get("vote") == "down" else 0} for k, v in mine.items()}


def vote_allowed(ip, cost=1):
    now = time.time()
    with VOTES_LOCK:
        times = [t for t in _vote_times.get(ip, []) if now - t < VOTE_WINDOW_S]
        if len(times) + cost > VOTE_MAX_PER_WINDOW:
            _vote_times[ip] = times
            return False
        times.extend([now] * cost)
        _vote_times[ip] = times
        return True


def _mine_counts(raw):
    if isinstance(raw, dict):
        return {"up": int(raw.get("up", 0)), "down": int(raw.get("down", 0))}
    if raw in ("up", "down"):
        return {"up": 1 if raw == "up" else 0, "down": 1 if raw == "down" else 0}
    return {"up": 0, "down": 0}


def apply_vote(voter, key, vote, count=1):
    with VOTES_LOCK:
        data = read_votes()
        mine_all = data["voters"].setdefault(voter, {})
        mine = _mine_counts(mine_all.get(key))
        entry = data["tracks"].setdefault(key, {"up": 0, "down": 0, "score": 0})
        entry[vote] += count
        mine[vote] += count
        mine_all[key] = mine
        entry["score"] = entry["up"] - entry["down"]
        write_json_atomic(VOTES_FILE, data)
    if ENGINE.db is not None:
        try:
            ENGINE.db.log_vote(voter, key, vote, count)
            ENGINE.db.clear_neutral(voter, key)
        except Exception:
            pass
    return entry, mine


def reset_mine(voter, key):
    with VOTES_LOCK:
        data = read_votes()
        mine_all = data["voters"].setdefault(voter, {})
        mine = _mine_counts(mine_all.pop(key, None))
        entry = data["tracks"].setdefault(key, {"up": 0, "down": 0, "score": 0})
        entry["up"] = max(0, entry["up"] - mine["up"])
        entry["down"] = max(0, entry["down"] - mine["down"])
        entry["score"] = entry["up"] - entry["down"]
        write_json_atomic(VOTES_FILE, data)
    return entry


def reset_votes(key):
    with VOTES_LOCK:
        data = read_votes()
        data["tracks"][key] = {"up": 0, "down": 0, "score": 0}
        for mine in data["voters"].values():
            mine.pop(key, None)
        write_json_atomic(VOTES_FILE, data)
    if ENGINE.db is not None:
        try:
            ENGINE.db.clear_neutral_key(key)
            ENGINE.db.clear_dynamics_key(key)
        except Exception:
            pass


def read_comments():
    return storage.read(COMMENTS_FILE, [], list)


def write_json_atomic(path, data):
    storage.write(path, data, backup=True)


def clean_text(s, limit):
    return CTRL_RE.sub("", str(s)).strip()[:limit]


TESTS_DIRS = {
    "tests-ace": HERE / "playlists" / "tests-ace" / "outputs",
    "tests-modeles": HERE / "playlists" / "tests-modeles" / "outputs",
}
TESTS_FILE_RE = re.compile(r"^playlists/(?:tests-ace|tests-modeles)/outputs/[\w\-]+\.mp3$")
TESTS_STATE = HERE / "tests_state.json"
TESTS_LOCK = threading.Lock()


def tests_read(path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return fallback


def tests_state():
    return storage.read(TESTS_STATE, {}, dict)


TESTS_FOLDER_RULES = [
    (re.compile(r"\bMarie\b"), "marie", "ACE · Voix Marie (rap, chant, slam)"),
    (re.compile(r"\bLagniel\b"), "lagniel", "ACE · Démo Lagniel « Arroser Les Roses »"),
    (re.compile(r"\bGrille 135 s\b"), "grille-135", "ACE · Grille voix de femme 135 s"),
    (re.compile(r"\bGrille 60 s\b"), "grille-60", "ACE · Grille voix de femme 60 s (texte corrigé)"),
]


def tests_slug(text):
    return re.sub(r"[^\w\-]+", "-", text.lower())


def tests_folder(test_id, g, model):
    explicit = clean_text(g.get("folder", ""), 80)
    if explicit:
        source = str(g.get("reference", ""))
        if source.startswith("TEXTES/") and source.endswith(".md"):
            title = Path(source).stem.replace("-", " ").capitalize()
            explicit = f"{explicit} · {title}"
        return test_id + "/" + tests_slug(explicit), explicit
    if test_id == "tests-modeles":
        return test_id + "/" + tests_slug(model), "Modèles · " + model
    name = str(g.get("name", ""))
    for rx, key, label in TESTS_FOLDER_RULES:
        if rx.search(name):
            return f"{test_id}/{key}", label
    return f"{test_id}/divers", "ACE · Divers"


def tests_list():
    state = tests_state()
    votes = state.get("votes", {})
    played = state.get("played", {})
    comments = state.get("comments", {})
    items = []
    for test_id, test_dir in TESTS_DIRS.items():
        results = tests_read(test_dir / "playlist_results.json", {})
        for g in results.get("generations", []):
            mp3 = re.sub(r"\.wav$", ".mp3", str(g.get("output_file", "")))
            planned = g.get("status") == "planned"
            if TESTS_FILE_RE.match(mp3) and (planned or (HERE / mp3).is_file()):
                model = str(g.get("model", results.get("model", test_id)))
                folder, folder_label = tests_folder(test_id, g, model)
                items.append({"file": mp3, "name": str(g.get("name", "")), "prompt": str(g.get("prompt", "")),
                              "folder": folder, "folder_label": folder_label,
                              "model": model,
                              "duration": g.get("duration"), "generated_at": str(g.get("generated_at", "")),
                              "technical_status": str(g.get("technical_status", "")),
                              "metadata_file": str(g.get("metadata_file", "")),
                              "vote": votes.get(mp3, ""), "played": mp3 in played,
                              "comment": comments.get(mp3, ""), "planned": planned,
                              "description": clean_text(g.get("description", ""), 4000) if planned or g.get("description") else ""})
    if state.get("pending_delete"):
        tests_retry_purge()
    return items


def tests_retry_purge():
    with TESTS_LOCK:
        state = tests_state()
        before = state.get("pending_delete") or []
        left = tests_purge(before)
        if left != before:
            state["pending_delete"] = left
            write_json_atomic(TESTS_STATE, state)


def tests_mark_played(file):
    if file not in {i["file"] for i in tests_list()}:
        return False
    with TESTS_LOCK:
        state = tests_state()
        played = state.setdefault("played", {})
        if file not in played:
            played[file] = datetime.now().isoformat(timespec="seconds")
            write_json_atomic(TESTS_STATE, state)
    return True


def tests_vote(file, vote):
    if file not in {i["file"] for i in tests_list()} or vote not in ("up", "down", "none"):
        return False
    with TESTS_LOCK:
        state = tests_state()
        votes = state.setdefault("votes", {})
        if vote == "none":
            votes.pop(file, None)
        else:
            votes[file] = vote
        write_json_atomic(TESTS_STATE, state)
    return True


def tests_comment(file, text):
    if file not in {i["file"] for i in tests_list()}:
        return False
    text = CTRL_RE.sub("", str(text)).strip()[:2000]
    with TESTS_LOCK:
        state = tests_state()
        comments = state.setdefault("comments", {})
        if text:
            comments[file] = text
        else:
            comments.pop(file, None)
        write_json_atomic(TESTS_STATE, state)
    return True


def tests_delete(file):
    if file not in {i["file"] for i in tests_list()}:
        return False
    if not TESTS_FILE_RE.fullmatch(file):
        return False
    test_id = file.split("/")[1]
    results_path = TESTS_DIRS[test_id] / "playlist_results.json"
    stem = file[:-4]
    with TESTS_LOCK, storage.process_lock(results_path):
        results = storage.read(results_path, {}, dict)
        state = tests_state()
        metadata_files = [str(g.get("metadata_file", "")) for g in results.get("generations", [])
                          if re.sub(r"\.wav$", ".mp3", str(g.get("output_file", ""))) == file]
        results["generations"] = [g for g in results.get("generations", [])
                                  if re.sub(r"\.wav$", ".mp3", str(g.get("output_file", ""))) != file]
        write_json_atomic(results_path, results)
        state.get("votes", {}).pop(file, None)
        state.get("played", {}).pop(file, None)
        pending = state.setdefault("pending_delete", [])
        for name in (file, f"{stem}.metadata.json", f"{stem}.wav", f"{stem}.wav.feat.json", f"{stem}.wav.viz.json",
                     f"{stem}.cover.png", f"{file}.metadata.json", *metadata_files):
            if name not in pending:
                pending.append(name)
        state["pending_delete"] = tests_purge(pending)
        write_json_atomic(TESTS_STATE, state)
    return True


def tests_purge(names):
    left = []
    for name in names:
        if "/" not in name:
            relative = f"playlists/tests-ace/outputs/{name}"
        else:
            relative = name
        if not re.fullmatch(r"playlists/(?:tests-ace|tests-modeles)/outputs/[\w\-.]+", relative):
            continue
        test_id = relative.split("/")[1]
        target = (HERE / relative).resolve()
        if target.parent != TESTS_DIRS[test_id].resolve():
            continue
        try:
            target.unlink(missing_ok=True)
        except OSError:
            left.append(relative)
    return left


class Handler(SimpleHTTPRequestHandler):
    server_version = "CreaZik"
    sys_version = ""

    def _is_https(self):
        return self.headers.get("X-Forwarded-Proto", "").lower() == "https"

    def _client_ip(self):
        ip = self.client_address[0]
        if ip in ("127.0.0.1", "::1"):
            fwd = self.headers.get("X-Forwarded-For") or self.headers.get("CF-Connecting-IP")
            if fwd:
                return fwd.split(",")[0].strip()
        return ip

    def _is_admin(self):
        if self._is_user_interface():
            return False
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == COOKIE and hmac.compare_digest(v, STATE.session_value()):
                return True
        return False

    def _cookie(self, name):
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == name:
                return v
        return None

    def _profile_account(self):
        uid = accounts.read_session(self._cookie(SESSION_COOKIE), STATE.session_secret)
        if uid is None:
            return None, None
        acc = accounts.get_account(uid)
        return (uid, acc) if acc else (None, None)

    def _session(self):
        if self._is_admin() and not self._is_user_interface():
            return accounts.build_session("admin", STATE.cred.get("user", "admin"), view_as=self._cookie(VIEW_AS_COOKIE))
        uid, acc = self._profile_account()
        if acc:
            return accounts.build_session("user", acc.get("id") or uid, profile_id=acc.get("profile"))
        return accounts.build_session("anon", None)

    def _clear_cookies(self):
        return [f"{name}=; Path=/; Max-Age=0; HttpOnly; SameSite={site}"
                for name, site in ((COOKIE, "Strict"), (SESSION_COOKIE, "Lax"), (VIEW_AS_COOKIE, "Strict"))]

    def _is_user_interface(self):
        return not DEV_UNIFIED and getattr(self.server, "interface", "user") == "user"

    def _send_text(self, code, body, ctype="text/html; charset=utf-8"):
        data = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _is_user_ui_request(self):
        return not self._is_admin() or self.headers.get("X-Creazik-Ui") == "user"

    def _foreign_origin(self):
        site = self.headers.get("Sec-Fetch-Site", "").lower()
        if site:
            return site not in ("same-origin", "none")
        origin = self.headers.get("Origin")
        if not origin or (origin == "null" and urlsplit(self.path).path == "/login"):
            return False
        host = urlsplit(origin).netloc.lower()
        return host not in {h.strip().lower() for h in (self.headers.get("Host", ""), self.headers.get("X-Forwarded-Host", "")) if h}

    def _vote_view(self, entry, mine):
        if self._is_user_ui_request():
            return {"up": mine["up"], "down": mine["down"], "score": mine["up"] - mine["down"]}
        return {"up": entry["up"], "down": entry["down"], "score": entry["score"]}

    def _voter_id(self):
        cname = VOTER_COOKIE_USER if self._is_user_ui_request() else VOTER_COOKIE
        for part in self.headers.get("Cookie", "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == cname and re.fullmatch(r"[0-9a-f]{32}", v):
                return v, None
        vid = secrets.token_hex(16)
        secure = "; Secure" if self._is_https() else ""
        return vid, f"{cname}={vid}; Path=/; Max-Age={365 * 86400}; HttpOnly; SameSite=Lax{secure}"

    def _send_json(self, code, obj, cookie=None):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _redirect(self, location, extra=None):
        self.send_response(303)
        self.send_header("Location", self._external(location))
        for k, v in (extra.items() if isinstance(extra, dict) else (extra or [])):
            self.send_header(k, v)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _login_page(self, err="", nxt="/", code=200):
        html = LOGIN_PAGE.replace("__ERR__", f'<div class="err">{err}</div>' if err else "").replace("__NEXT__", nxt)
        self._send_text(code, html)

    def _allowed_static(self, path):
        return path in STATIC_FILES or any(p.match(path) for p in STATIC_PATTERNS)

    def _read_json_body(self, limit=MAX_BODY):
        n = int(self.headers.get("Content-Length", "0"))
        if n > limit:
            raise OverflowError
        return json.loads(self.rfile.read(n).decode("utf-8"))

    def do_GET(self):
        try:
            self._route(head=False)
        except (storage.UnreadableFile, storage.WriteFailed) as e:
            self._unavailable(e)

    def do_HEAD(self):
        try:
            self._route(head=True)
        except (storage.UnreadableFile, storage.WriteFailed) as e:
            self._unavailable(e)

    def _route(self, head):
        if self.path.split("?")[0] == URL_PREFIX:
            self._redirect(URL_PREFIX + "/")
            return
        self._strip_prefix()
        parts = urlsplit(self.path)
        path = unquote(parts.path)
        if "\x00" in path or ".." in path.split("/"):
            self.send_error(400)
            return
        if self._is_user_interface() and (path in ADMIN_PAGES or path in ("/login", "/logout")):
            self.send_error(404)
            return
        if path == "/login":
            nxt = parse_qs(parts.query).get("next", ["/"])[0]
            self._login_page(nxt=nxt if nxt in LOGIN_NEXT else "/")
            return
        if path == "/logout":
            self._redirect("/", [("Set-Cookie", c) for c in self._clear_cookies()])
            return
        if self._is_user_interface() and path.startswith(PRIVATE_PREFIXES):
            self.send_error(404)
            return
        if path == "/api/session":
            self._send_json(200, dict(self._session(), public=self._is_user_interface()))
            return
        if path in REDIRECT_HOME:
            self._redirect("/")
            return
        if path == "/plugins/index.json":
            plugins = accounts.load_plugins()
            if not self._is_admin():
                plugins = [p for p in plugins if isinstance(p, dict) and p.get("scope") == "user"]
            self._send_json(200, plugins)
            return
        m = PLUGIN_FILE_RE.match(path)
        if m and not self._is_admin() and m.group(1) in accounts.admin_only_files(accounts.load_plugins()):
            self.send_error(404)
            return
        m = JINGLE_STATUS_RE.match(path)
        if m:
            if not self._is_admin():
                self.send_error(401)
                return
            st = JINGLES.status(m.group(1))
            if st is None:
                self._send_json(404, {"error": "demande inconnue"})
            else:
                self._send_json(200, st)
            return
        if path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
            return
        if path == "/api/me":
            admin = self._is_admin() and not self._is_user_interface()
            self._send_json(200, {"admin": admin, "default_password": bool(admin and STATE.cred.get("default"))})
            return
        if path == "/api/radio/state":
            self._send_json(200, ENGINE.snapshot(admin=self._is_admin() and not self._is_user_interface()))
            return
        if path == "/api/radio/dynamics":
            self._send_json(200, ENGINE.dynamics_info())
            return
        if path == "/api/energy":
            self._send_json(200, ENGINE.energy())
            return
        if path == "/api/radio/stats":
            if not self._is_admin():
                self.send_error(401)
                return
            self._send_json(200, ENGINE.stats())
            return
        if path == "/api/radio/styles":
            self._send_json(200, ENGINE.styles())
            return
        m = SONG_STATUS_RE.match(path)
        if m:
            st = SONGS.status(m.group(1))
            if st is None:
                self._send_json(404, {"error": "demande inconnue"})
            else:
                self._send_json(200, st)
            return
        if path == "/api/radio/library":
            if not self._is_admin():
                self.send_error(401)
                return
            self._send_json(200, ENGINE.library())
            return
        if path == "/api/comments":
            key = parse_qs(parts.query).get("key", [""])[0]
            with COMMENTS_LOCK:
                items = read_comments()
            if key:
                items = [c for c in items if c.get("key") == key]
            self._send_json(200, items[-200:][::-1])
            return
        if path == "/api/votes":
            voter = self._voter_id()
            with VOTES_LOCK:
                data = read_votes()
            if self._is_user_ui_request():
                mine = user_votes_mine(voter[0])
            else:
                mine = {k: _mine_counts(v) for k, v in data["voters"].get(voter[0], {}).items()}
            neutral = ENGINE.db.neutral_of(voter[0]) if ENGINE.db is not None else []
            dyn = ENGINE.db.dynamics_of(voter[0]) if ENGINE.db is not None else {}
            if self._is_user_ui_request():
                tracks = {k: {"up": m["up"], "down": m["down"], "score": m["up"] - m["down"]} for k, m in mine.items()}
                neutral, dyn = [], {}
            else:
                tracks = data["tracks"]
            self._send_json(200, {"tracks": tracks, "mine": mine, "neutral": neutral, "dynamics": dyn}, cookie=voter[1])
            return
        if path == "/api/tests":
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            self._send_json(200, {"items": tests_list()})
            return
        if path == "/api/covers/review":
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            with ENGINE.lock:
                ENGINE.cat.refresh()
                tracks = dict(ENGINE.cat.tracks)
            self._send_json(200, covers_review.list_review(tracks))
            return
        if path == "/api/admin/catalog":
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            with ENGINE.lock:
                ENGINE.cat.refresh()
                tracks = dict(ENGINE.cat.tracks)
            self._send_json(200, catalog_build.rebuild(HERE, tracks))
            return
        if path in ADMIN_POST_TARGETS:
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            file, kind = ADMIN_POST_TARGETS[path]
            data, version = storage.read_versioned(file, {} if kind == "dict" else [], dict if kind == "dict" else list)
            self._send_json(200, {"version": version, "data": data})
            return
        if path == "/api/catalog/overrides":
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            self._send_json(200, ENGINE.cat.overrides())
            return
        if path == "/api/radio/analytics":
            if not self._is_admin() or self._is_user_interface():
                self.send_error(401)
                return
            self._send_json(200, ENGINE.analytics() or {})
            return
        if path == "/api/suivi":
            if not self._is_admin():
                self.send_error(401)
                return
            try:
                self._send_json(200, json.loads(SUIVI_FILE.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                self._send_json(200, {"maj": "", "sections": []})
            return
        if path in ADMIN_PAGES:
            if not self._is_admin():
                self._redirect("/login?next=" + path)
                return
            self.path = path
            self._serve(head)
            return
        if path == "/":
            path = "/accueil.html" if self._from_gateway() else "/user.html"
        path = re.sub(r"^/playlists/perso-(electro|folk|rock|classique|gregorien|chorale)/",
                      r"/playlists/francais_tests-\1/", path)
        if not self._allowed_static(path):
            self.send_error(404)
            return
        if RESULTS_RE.match(path) and not (HERE / path.lstrip("/")).exists():
            self._send_json(200, {"model": "", "generations": []})
            return
        self.path = path
        self._serve(head)

    def _from_gateway(self):
        return getattr(self, "prefixed", False) or self.headers.get("X-Forwarded-Prefix") == URL_PREFIX

    def _external(self, location):
        proxied = self.headers.get("X-Forwarded-Prefix") == URL_PREFIX or getattr(self, "prefixed", False)
        if proxied and location.startswith("/") and not location.startswith(URL_PREFIX + "/"):
            return URL_PREFIX + location
        return location

    def _strip_prefix(self):
        self.prefixed = self.path.startswith(URL_PREFIX + "/")
        if self.path.startswith(URL_PREFIX + "/"):
            self.path = self.path[len(URL_PREFIX):]

    def _unavailable(self, error):
        detail = str(error) if self._is_admin() else "Données momentanément indisponibles : rien n'a été enregistré."
        self._send_json(503, {"error": detail})

    def _take_body(self):
        """Corps lu avant toute réponse : fermer avec un corps non lu coupe la connexion et perd la réponse."""
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        self.connection.settimeout(BODY_TIMEOUT_S)
        body = self.rfile.read(min(size, MAX_BODY)) if size > 0 else b""
        left = min(size - MAX_BODY, DISCARD_MAX)
        while left > 0:
            chunk = self.rfile.read(min(left, 65536))
            if not chunk:
                break
            left -= len(chunk)
        self.connection.settimeout(None)
        return io.BytesIO(body)

    def do_POST(self):
        stream, body = self.rfile, self._take_body()
        self.rfile = body
        try:
            self._route_post()
        except (storage.UnreadableFile, storage.WriteFailed) as e:
            self._unavailable(e)
        finally:
            self.rfile = stream

    def _route_post(self):
        self._strip_prefix()
        path = urlsplit(self.path).path
        if self._is_user_interface() and path not in ("/api/comments", "/api/vote", "/api/vote/reset", "/api/neutral"):
            self.send_error(404)
            return
        if self._foreign_origin():
            self._send_json(403, {"error": "demande venue d'un autre site : refusée"})
            return
        if path == "/login":
            self._login()
            return
        if (path in ("/api/vote", "/api/vote/reset", "/api/neutral") and self.headers.get("X-Creazik-Ui") == "admin"
                and not self._is_admin()):
            self._send_json(401, {"error": "session administrateur expirée : reconnectez-vous"})
            return
        if path == "/api/songs":
            self._post_song()
            return
        if path == "/api/comments":
            self._post_comment()
            return
        if path == "/api/vote":
            self._post_vote()
            return
        if path == "/api/vote/reset":
            self._post_vote_reset()
            return
        if path == "/api/neutral":
            self._post_neutral()
            return
        if path == "/api/dynamics":
            self._post_dynamics()
            return
        if not self._is_admin():
            self.send_error(401)
            return
        if not self.headers.get("Content-Type", "").lower().startswith("application/json"):
            self.send_error(415)
            return
        try:
            if path in ADMIN_POST_TARGETS:
                file, kind = ADMIN_POST_TARGETS[path]
                data = self._read_json_body()
                if kind == "list" and not (isinstance(data, list) and all(isinstance(x, str) for x in data)):
                    raise ValueError("liste de chaînes attendue")
                if kind == "dict" and not isinstance(data, dict):
                    raise ValueError("objet attendu")
                self._save_versioned(file, data)
            elif path == "/api/session/view-as":
                body = self._read_json_body(1024)
                pid = str(body.get("profile") or "") if isinstance(body, dict) else ""
                if pid and accounts.load_profile(pid) is None:
                    self._send_json(400, {"error": "profil inconnu"})
                    return
                secure = "; Secure" if self._is_https() else ""
                cookie = (f"{VIEW_AS_COOKIE}={pid}; Path=/; Max-Age={365 * 86400}; HttpOnly; SameSite=Strict{secure}" if pid
                          else f"{VIEW_AS_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict")
                self._send_json(200, accounts.build_session("admin", STATE.cred.get("user", "admin"), view_as=pid or None),
                                cookie=cookie)
            elif path == "/api/admin/jingle":
                self._post_admin_jingle()
            elif path == "/api/radio/action":
                body = self._read_json_body(4096)
                ok = ENGINE.action(str(body.get("action", "")), body)
                self._send_json(200 if ok else 400, ENGINE.snapshot(admin=True))
            elif path == "/api/admin/catalog/classement":
                body = self._read_json_body(2048)
                with ENGINE.lock:
                    ENGINE.cat.refresh()
                    tracks = dict(ENGINE.cat.tracks)
                ok = catalog_build.set_classement(HERE, tracks, str(body.get("key", "")),
                                                  str(body.get("category") or ""), str(body.get("subcategory") or ""))
                self._send_json(200 if ok else 400, {"ok": ok})
            elif path == "/api/catalog":
                body = self._read_json_body(4096)
                ok, msg = ENGINE.edit_catalog(str(body.get("action", "")), body)
                self._send_json(200 if ok else 400, {"ok": ok, "error": msg})
            elif path == "/api/covers/verdict":
                body = self._read_json_body(2048)
                with ENGINE.lock:
                    ENGINE.cat.refresh()
                    tracks = dict(ENGINE.cat.tracks)
                status = covers_review.apply_verdict(str(body.get("key", "")), str(body.get("verdict", "")), tracks)
                self._send_json(200 if status else 400, {"ok": bool(status), "status": status})
            elif path == "/api/tests/vote":
                body = self._read_json_body(2048)
                ok = tests_vote(str(body.get("file", "")), str(body.get("vote", "")))
                self._send_json(200 if ok else 400, {"ok": ok})
            elif path == "/api/tests/comment":
                body = self._read_json_body(8192)
                ok = tests_comment(str(body.get("file", "")), body.get("text", ""))
                self._send_json(200 if ok else 400, {"ok": ok})
            elif path == "/api/tests/played":
                ok = tests_mark_played(str(self._read_json_body(2048).get("file", "")))
                self._send_json(200 if ok else 400, {"ok": ok})
            elif path == "/api/tests/delete":
                ok = tests_delete(str(self._read_json_body(2048).get("file", "")))
                self._send_json(200 if ok else 400, {"ok": ok})
            elif path == "/api/votes/reset":
                key = str(self._read_json_body(2048).get("key", ""))
                if not VOTE_KEY_RE.match(key):
                    raise ValueError("clé invalide")
                reset_votes(key)
                self.send_response(204)
                self.end_headers()
            elif path == "/api/comments/delete":
                cid = str(self._read_json_body(4096).get("id", ""))
                with COMMENTS_LOCK:
                    items = [c for c in read_comments() if c.get("id") != cid]
                    write_json_atomic(COMMENTS_FILE, items)
                self.send_response(204)
                self.end_headers()
            elif path == "/api/admin/password":
                body = self._read_json_body(4096)
                old, new = str(body.get("old", "")), str(body.get("new", ""))
                if not STATE.check_login(STATE.cred["user"], old):
                    self._send_json(403, {"error": "ancien mot de passe incorrect"})
                    return
                if len(new) < 8:
                    self._send_json(400, {"error": "8 caractères minimum"})
                    return
                STATE.set_password(new)
                secure = "; Secure" if self._is_https() else ""
                cookie = f"{COOKIE}={STATE.session_value()}; Path=/; Max-Age={30 * 86400}; HttpOnly; SameSite=Strict{secure}"
                self.send_response(204)
                self.send_header("Set-Cookie", cookie)
                self.end_headers()
            else:
                self.send_error(404)
        except OverflowError:
            self.send_error(413)
        except (storage.UnreadableFile, storage.WriteFailed):
            raise
        except Exception as e:
            self.send_error(400, str(e)[:80])

    def _save_versioned(self, file, data):
        seen = self.headers.get(VERSION_HEADER)
        with storage.lock(file):
            _, version = storage.read_versioned(file, None, type(data))
            if seen != version:
                self._send_json(409, {"error": "Réglages changés ailleurs entre-temps : rien n'a été enregistré." if seen
                                      else "Page ancienne : recharge-la. Rien n'a été enregistré.", "version": version})
                return
            write_json_atomic(file, data)
            _, version = storage.read_versioned(file, None, type(data))
        self._send_json(200, {"version": version})

    def _post_vote(self):
        try:
            body = self._read_json_body(2048)
            key = str(body.get("key", ""))
            vote = str(body.get("vote", ""))
            count = int(body.get("count", 1))
        except Exception:
            self.send_error(400)
            return
        if not VOTE_KEY_RE.match(key) or vote not in ("up", "down") or not 1 <= count <= VOTE_MAX_BATCH:
            self._send_json(400, {"error": "vote invalide"})
            return
        if not vote_allowed(self._client_ip(), count):
            self._send_json(429, {"error": "trop de votes, réessaie dans une minute"})
            return
        playlist_id = key.split(":")[0]
        known = {pl["id"] for pl in ENGINE.cat.playlists}
        try:
            known.update(b["id"] for b in json.loads((HERE / "playlists.json").read_text(encoding="utf-8")))
        except Exception:
            pass
        if playlist_id not in known:
            self._send_json(400, {"error": "morceau inconnu"})
            return
        voter, cookie = self._voter_id()
        if self._is_user_ui_request():
            mine = set_user_vote(voter, key, vote)
            self._send_json(200, dict({"key": key, "mine": mine}, **self._vote_view(None, mine)), cookie=cookie)
            return
        entry, mine = apply_vote(voter, key, vote, count)
        self._send_json(200, dict({"key": key, "mine": mine}, **self._vote_view(entry, mine)), cookie=cookie)

    def _post_vote_reset(self):
        try:
            key = str(self._read_json_body(2048).get("key", ""))
        except Exception:
            self.send_error(400)
            return
        if not VOTE_KEY_RE.match(key) or key not in ENGINE.cat.tracks:
            self._send_json(400, {"error": "morceau inconnu"})
            return
        if not vote_allowed(self._client_ip(), 1):
            self._send_json(429, {"error": "trop d'actions, réessaie dans une minute"})
            return
        voter, cookie = self._voter_id()
        if self._is_user_ui_request():
            mine = set_user_vote(voter, key, None)
            self._send_json(200, dict({"key": key, "mine": mine}, **self._vote_view(None, mine)), cookie=cookie)
            return
        entry = reset_mine(voter, key)
        if ENGINE.db is not None:
            try:
                ENGINE.db.clear_neutral(voter, key)
            except Exception:
                pass
        zero = {"up": 0, "down": 0}
        self._send_json(200, dict({"key": key, "mine": zero}, **self._vote_view(entry, zero)), cookie=cookie)

    def _post_neutral(self):
        try:
            body = self._read_json_body(2048)
            key = str(body.get("key", ""))
            on = bool(body.get("on", True))
        except Exception:
            self.send_error(400)
            return
        if not VOTE_KEY_RE.match(key) or key not in ENGINE.cat.tracks or ENGINE.db is None:
            self._send_json(400, {"error": "morceau inconnu"})
            return
        if not vote_allowed(self._client_ip(), 1):
            self._send_json(429, {"error": "trop d'actions, réessaie dans une minute"})
            return
        voter, cookie = self._voter_id()
        ENGINE.db.set_neutral(voter, key, on)
        self._send_json(200, {"key": key, "on": on}, cookie=cookie)

    def _post_dynamics(self):
        try:
            body = self._read_json_body(2048)
            key = str(body.get("key", ""))
            level = str(body.get("level", ""))
        except Exception:
            self.send_error(400)
            return
        if (not VOTE_KEY_RE.match(key) or key not in ENGINE.cat.tracks or ENGINE.db is None
                or (level != "none" and parse_level(level) is None)):
            self._send_json(400, {"error": "requête invalide"})
            return
        if not vote_allowed(self._client_ip(), 1):
            self._send_json(429, {"error": "trop d'actions, réessaie dans une minute"})
            return
        voter, cookie = self._voter_id()
        ENGINE.db.set_dynamics(voter, key, level)
        self._send_json(200, {"key": key, "level": level}, cookie=cookie)

    def _post_admin_jingle(self):
        body = self._read_json_body(4096)
        if not isinstance(body, dict):
            self._send_json(400, {"error": "objet JSON attendu"})
            return
        text = admin_jingle.clean_text(body.get("text"))
        if text is None:
            self._send_json(400, {"error": f"texte vide ou trop long ({admin_jingle.TEXT_MAX} caractères maximum)"})
            return
        engine = body.get("engine", "kokoro")
        if engine not in admin_jingle.ENGINES:
            self._send_json(400, {"error": "moteur inconnu"})
            return
        jid = JINGLES.submit(text, engine, dry_run=body.get("dry_run") is True)
        if jid is None:
            self._send_json(429, {"error": "file pleine, réessaie après la fin des jingles en cours"})
            return
        self._send_json(201, JINGLES.status(jid))

    def _post_song(self):
        self._post_request(SONGS, user_songs.clean_prompt, user_songs.PROMPT_MAX)

    def _post_request(self, queue, clean, limit):
        if not self.headers.get("Content-Type", "").lower().startswith("application/json"):
            self._send_json(415, {"error": "type JSON attendu"})
            return
        try:
            body = self._read_json_body(4096)
        except OverflowError:
            self._send_json(413, {"error": "requête trop longue"})
            return
        except Exception:
            self._send_json(400, {"error": "requête invalide"})
            return
        prompt = clean(body.get("prompt") if isinstance(body, dict) else None)
        if prompt is None:
            self._send_json(400, {"error": f"description vide ou trop longue ({limit} caractères maximum)"})
            return
        job_id = queue.submit(prompt)
        self._send_json(201, queue.status(job_id))

    def _post_comment(self):
        ip = self._client_ip()
        if not STATE.comment_allowed(ip):
            self._send_json(429, {"error": "trop de commentaires, réessaie dans une minute"})
            return
        try:
            body = self._read_json_body(8192)
        except Exception:
            self.send_error(400)
            return
        name = clean_text(body.get("name", ""), 30) or "Anonyme"
        text = clean_text(body.get("text", ""), 500)
        track = clean_text(body.get("track", ""), 120)
        key = str(body.get("key", ""))
        if key and not VOTE_KEY_RE.match(key):
            key = ""
        if not text:
            self._send_json(400, {"error": "commentaire vide"})
            return
        item = {"id": secrets.token_hex(4), "name": name, "text": text, "track": track, "key": key,
                "ts": datetime.now().isoformat(timespec="seconds")}
        with COMMENTS_LOCK:
            items = read_comments()
            items.append(item)
            write_json_atomic(COMMENTS_FILE, items[-COMMENT_MAX_STORED:])
        self._send_json(201, item)

    def _login(self):
        if STATE.login_blocked():
            self._login_page("Trop de tentatives, réessaie dans une minute.", code=429)
            return
        try:
            n = min(int(self.headers.get("Content-Length", "0")), 4096)
            form = parse_qs(self.rfile.read(n).decode("utf-8"))
            user = form.get("user", [""])[0]
            password = form.get("password", [""])[0]
            nxt = form.get("next", ["/"])[0]
        except Exception:
            user = password = ""
            nxt = "/"
        if nxt not in LOGIN_NEXT:
            nxt = "/"
        secure = "; Secure" if self._is_https() else ""
        radio = "/user.html" if self._from_gateway() else "/"
        clear = dict(zip((COOKIE, SESSION_COOKIE, VIEW_AS_COOKIE), self._clear_cookies()))
        if STATE.is_admin_id(user):
            if STATE.check_login(user, password):
                cookie = f"{COOKIE}={STATE.session_value()}; Path=/; Max-Age={30 * 86400}; HttpOnly; SameSite=Strict{secure}"
                self._redirect(radio if nxt == "/" else nxt, [("Set-Cookie", cookie), ("Set-Cookie", clear[SESSION_COOKIE])])
                return
        else:
            uid = accounts.check_account(user, password)
            if uid:
                value = accounts.make_session(uid, STATE.session_secret)
                cookie = f"{SESSION_COOKIE}={value}; Path=/; Max-Age={accounts.SESSION_TTL_S}; HttpOnly; SameSite=Lax{secure}"
                self._redirect(radio, [("Set-Cookie", cookie), ("Set-Cookie", clear[COOKIE]), ("Set-Cookie", clear[VIEW_AS_COOKIE])])
                return
        STATE.register_fail()
        self._login_page("Identifiant ou mot de passe invalide.", nxt=nxt, code=401)

    def _serve(self, head):
        rng = self.headers.get("Range")
        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            self.send_error(404)
            return
        if not rng:
            return super().do_HEAD() if head else super().do_GET()

        size = os.path.getsize(path)
        m = RANGE_RE.match(rng)
        if not m:
            return super().do_HEAD() if head else super().do_GET()
        start, end = m.groups()
        if start == "":
            n = int(end or 0)
            start, end = max(size - n, 0), size - 1
        else:
            start = int(start)
            end = int(end) if end else size - 1
        end = min(end, size - 1)
        if start > end or start >= size:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return

        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        if head:
            return
        try:
            with open(path, "rb") as f:
                f.seek(start)
                remaining = end - start + 1
                while remaining > 0:
                    chunk = f.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        self.send_header("Accept-Ranges", "bytes")
        cached = getattr(self, "path", "").startswith("/samples/")
        self.send_header("Cache-Control", "public, max-age=86400" if cached else "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        csp = CSP
        if DEV_UNIFIED:
            csp = csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'") + "; frame-src 'self'"
            self.send_header("X-Frame-Options", "SAMEORIGIN")
        else:
            self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", csp)
        super().end_headers()

    def log_message(self, fmt, *a):
        sys.stderr.write(f"[{datetime.now():%H:%M:%S}] {fmt % a}\n")


ANNOUNCE_REQUESTS = HERE / "annonces_requests"
ANNOUNCE_READS = 3
_announce_failures = {}
_announce_done = set()


def process_announce(f):
    if f.name in _announce_done:
        _forget_announce(f)
        return
    try:
        key = str(json.loads(f.read_text(encoding="utf-8")).get("key", ""))
        with ENGINE.lock:
            ENGINE.cat.refresh()
        ok = ENGINE.add_urgent(key)
        sys.stderr.write(f"[{datetime.now():%H:%M:%S}] annonce {key} : {'programmée' if ok else 'introuvable'}\n")
    except Exception as e:
        failures = _announce_failures[f.name] = _announce_failures.get(f.name, 0) + 1
        if failures < ANNOUNCE_READS:
            return
        sys.stderr.write(f"[{datetime.now():%H:%M:%S}] annonce mise de côté {f.name} : {type(e).__name__} {e}\n")
        aside = f.with_name("rejetees")
        try:
            aside.mkdir(exist_ok=True)
            os.replace(f, aside / f.name)
        except OSError:
            return
    _announce_failures.pop(f.name, None)
    _announce_done.add(f.name)
    _forget_announce(f)


def _forget_announce(f):
    try:
        f.unlink(missing_ok=True)
    except OSError:
        return
    _announce_done.discard(f.name)


def watch_announce_requests():
    ANNOUNCE_REQUESTS.mkdir(exist_ok=True)
    while True:
        try:
            for f in sorted(ANNOUNCE_REQUESTS.glob("*.json")):
                process_announce(f)
        except Exception as e:
            sys.stderr.write(f"[{datetime.now():%H:%M:%S}] surveillance des annonces : {type(e).__name__} {e}\n")
        time.sleep(2)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1", help="127.0.0.1 par défaut (tunnel local) ; 0.0.0.0 pour le réseau local")
    p.add_argument("--port", type=int, default=5000)
    p.add_argument("--admin-port", type=int, default=5001)
    p.add_argument("--no-browser", action="store_true")
    a = p.parse_args()

    os.chdir(HERE)
    threading.Thread(target=ENGINE.run, daemon=True).start()
    threading.Thread(target=watch_announce_requests, daemon=True).start()
    threading.Thread(target=SONGS.run, daemon=True).start()
    threading.Thread(target=JINGLES.run, daemon=True).start()
    httpd = ThreadingHTTPServer((a.host, a.port), Handler)
    httpd.daemon_threads = True
    httpd.interface = "user"
    admin_httpd = ThreadingHTTPServer((a.host, a.admin_port), Handler)
    admin_httpd.daemon_threads = True
    admin_httpd.interface = "admin"
    url = f"http://localhost:{a.port}/"
    admin_url = f"http://localhost:{a.admin_port}/radio.html"
    print(f"Interface auditeur : {url} (écoute sur {a.host})")
    print(f"Interface admin : {admin_url} (locale uniquement)")
    if STATE.cred.get("default"):
        print("ATTENTION : mot de passe admin par défaut (admin/admin). Change-le dans la page Gestion WebRadio.")
    if not a.no_browser:
        threading.Timer(1, lambda: webbrowser.open(url)).start()
    threading.Thread(target=admin_httpd.serve_forever, daemon=True).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        httpd.server_close()
    finally:
        admin_httpd.shutdown()
        admin_httpd.server_close()
