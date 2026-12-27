import hmac
import json
import os
import queue
import secrets
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

WEB = Path(__file__).resolve().parent
TOKEN_FILE = WEB / "annonce_token.key"
MUSIC = WEB / "playlists" / "instrumental" / "outputs" / "05_05_-_Piano_solo_voyage.mp3"
PYTHON = os.environ.get("CREAZIK_KOKORO_PYTHON", r"D:\ServOMorph\TTS_Local\kokoro\.venv\Scripts\python.exe")
PORT = 5011
MAX_TEXT = 200
MAX_READ = 1024 * 1024
MAX_PER_HOUR = 6
PHONETIC = (("CréaZik", "Créa Zique"), ("WebRadio", "Ouèbe Radio"))

JOBS = queue.Queue()
SENT = []
LOCK = threading.Lock()


def load_token():
    if not TOKEN_FILE.exists():
        TOKEN_FILE.write_text(secrets.token_urlsafe(32), encoding="ascii")
    return TOKEN_FILE.read_text(encoding="ascii").strip()


def allow(now):
    with LOCK:
        SENT[:] = [t for t in SENT if now - t < 3600]
        if len(SENT) >= MAX_PER_HOUR:
            return False
        SENT.append(now)
        return True


def build_command(text):
    spoken = text
    for old, new in PHONETIC:
        spoken = spoken.replace(old, new)
    return [PYTHON, str(WEB / "tools" / "annonce.py"), spoken, "--affiche", text, "--moteur", "kokoro",
            "--habillage", str(MUSIC), "--json"]


def worker():
    while True:
        text = JOBS.get()
        env = dict(os.environ, CUDA_VISIBLE_DEVICES="", PYTHONUTF8="1")
        r = subprocess.run(build_command(text), cwd=WEB, env=env, capture_output=True, text=True,
                           encoding="utf-8", errors="replace")
        tail = (r.stdout if r.returncode == 0 else r.stderr).strip().splitlines()
        print(f"annonce {'prête' if r.returncode == 0 else 'en échec'} : {tail[-1] if tail else r.returncode}", flush=True)


class Handler(BaseHTTPRequestHandler):
    token = ""

    def _reply(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        self.connection.settimeout(30)
        body = self.rfile.read(min(size, MAX_READ)) if size > 0 else b""
        self.connection.settimeout(None)
        if self.path != "/api/annonce":
            return self._reply(404, {"error": "inconnu"})
        sent = self.headers.get("Authorization", "").encode("latin-1", "replace")
        if not hmac.compare_digest(sent, f"Bearer {self.token}".encode()):
            return self._reply(401, {"error": "jeton refusé"})
        try:
            if not 0 < size <= 4096:
                raise ValueError
            text = json.loads(body.decode("utf-8"))["text"]
            text = " ".join(text.split())
            if not 0 < len(text) <= MAX_TEXT or text.startswith("-"):
                raise ValueError
        except (ValueError, KeyError, TypeError, AttributeError):
            return self._reply(400, {"error": f"JSON attendu : text de 1 à {MAX_TEXT} caractères"})
        if not allow(time.time()):
            return self._reply(429, {"error": f"{MAX_PER_HOUR} annonces par heure au plus"})
        JOBS.put(text)
        self._reply(202, {"status": "queued"})

    def log_message(self, fmt, *args):
        print(fmt % args, flush=True)


def main():
    Handler.token = load_token()
    log = WEB / "logs"
    log.mkdir(exist_ok=True)
    if sys.stdout is None or not sys.stdout.isatty():
        sys.stdout = sys.stderr = open(log / "annonce_api.log", "a", encoding="utf-8", buffering=1)
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=worker, daemon=True).start()
    server.serve_forever()


if __name__ == "__main__":
    main()
