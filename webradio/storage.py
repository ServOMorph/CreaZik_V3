import hashlib
import json
import os
import shutil
import threading
import time
from contextlib import contextmanager
from datetime import date, datetime
from pathlib import Path

READ_ATTEMPTS = 10
REPLACE_ATTEMPTS = 20
RETRY_DELAY_S = 0.05
ABSENT = "absent"

_alerts = {}
_locks = {}
_locks_guard = threading.Lock()


class UnreadableFile(Exception):
    """Fichier présent mais illisible : jamais traité comme vide, jamais réécrit."""


class WriteFailed(OSError):
    pass


def lock(path):
    with _locks_guard:
        return _locks.setdefault(os.path.abspath(path), threading.RLock())


@contextmanager
def process_lock(path, timeout=30):
    """Verrou entre processus (serveur, worker) autour d'une lecture suivie d'une écriture."""
    with lock(path), open(f"{path}.lock", "a+b") as f:
        deadline = time.monotonic() + timeout
        while True:
            try:
                _lock_file(f, True)
                break
            except OSError as e:
                if time.monotonic() > deadline:
                    raise WriteFailed(f"{Path(path).name} est verrouillé par un autre programme.") from e
                time.sleep(RETRY_DELAY_S)
        try:
            yield
        finally:
            _lock_file(f, False)


def _lock_file(f, acquire):
    f.seek(0)
    if os.name == "nt":
        import msvcrt
        msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK if acquire else msvcrt.LK_UNLCK, 1)
    else:
        import fcntl
        fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB if acquire else fcntl.LOCK_UN)


def merge_generations(mine, disk, written):
    """Fusionne la liste en mémoire d'un worker avec celle du disque.

    `written` : clés déjà présentes sur disque. Une clé disparue depuis a été supprimée.
    """
    key = lambda g: os.path.splitext(str(g.get("output_file", "")))[0]
    on_disk = {key(g) for g in disk}
    gone = written - on_disk
    kept = [g for g in mine if key(g) not in gone]
    cases = {str(g.get("test_case_id")) for g in mine}
    return kept + [g for g in disk if str(g.get("test_case_id")) not in cases]


def alert(path, message):
    _alerts[os.path.abspath(path)] = message


def clear_alert(path):
    _alerts.pop(os.path.abspath(path), None)


def alerts(root):
    prefix = os.path.abspath(root) + os.sep
    return [m for p, m in sorted(_alerts.items()) if p.startswith(prefix)]


def backup_path(path):
    path = Path(path)
    return path.with_name(path.name + ".veille")


def _parse(raw, expected):
    data = json.loads(raw.decode("utf-8-sig"))
    if expected is not None and not isinstance(data, expected):
        raise ValueError("contenu inattendu")
    return data


def _load(path, expected, attempts):
    raw, error = None, None
    for n in range(attempts):
        if n:
            time.sleep(RETRY_DELAY_S)
        try:
            raw = Path(path).read_bytes()
            return _parse(raw, expected), raw
        except FileNotFoundError:
            return None, None
        except (OSError, ValueError, RecursionError) as e:
            error = e
            if not isinstance(e, OSError) and n >= 2:
                break
    raise UnreadableFile(raw, error)


def _keep_unreadable(path, raw):
    for old in path.parent.glob(path.name + ".illisible-*"):
        try:
            if old.stat().st_size == len(raw) and old.read_bytes() == raw:
                return old.name
        except OSError:
            continue
    copy = path.with_name(f"{path.name}.illisible-{datetime.now():%Y%m%d-%H%M%S}")
    copy.write_bytes(raw)
    return copy.name


def read_versioned(path, default, expected=None, attempts=READ_ATTEMPTS, copy=True):
    """Seul un fichier absent vaut `default`. Illisible : copie gardée à côté, alerte, exception."""
    path = Path(path)
    try:
        data, raw = _load(path, expected, attempts)
    except UnreadableFile as e:
        raw, error = e.args
        message = f"{path.name} est illisible : rien n'y est enregistré tant qu'il n'est pas réparé."
        if raw is None or isinstance(error, OSError):
            message = f"{path.name} est bloqué par un autre programme : rien n'y est enregistré pour l'instant."
        elif copy:
            try:
                message += f" Copie gardée : {_keep_unreadable(path, raw)}."
            except OSError:
                pass
        if backup_path(path).exists():
            message += f" Dernière copie saine : {backup_path(path).name}."
        alert(path, message)
        raise UnreadableFile(message) from error
    clear_alert(path)
    if raw is None:
        return default, ABSENT
    return data, hashlib.sha256(raw).hexdigest()[:16]


def read(path, default, expected=None, attempts=READ_ATTEMPTS, copy=True):
    return read_versioned(path, default, expected, attempts, copy)[0]


def read_backup(path, default, expected=None):
    try:
        data, raw = _load(backup_path(path), expected, 3)
    except UnreadableFile:
        return default
    return default if raw is None else data


def _replace(tmp, path):
    for n in range(REPLACE_ATTEMPTS):
        try:
            os.replace(tmp, path)
            return
        except PermissionError as e:
            error = e
            time.sleep(RETRY_DELAY_S * min(n + 1, 4))
    raise WriteFailed(f"{Path(path).name} est bloqué par un autre programme : rien n'a été enregistré.") from error


def _tmp(path):
    return path.with_name(f"{path.name}.{os.getpid()}-{threading.get_ident()}.tmp")


def keep_copy(path):
    """Copie de la veille : l'état du fichier avant sa première écriture du jour."""
    path = Path(path)
    copy = backup_path(path)
    try:
        if copy.exists() and date.fromtimestamp(copy.stat().st_mtime) == date.today():
            return
        tmp = _tmp(copy)
        shutil.copyfile(path, tmp)
        _replace(tmp, copy)
    except OSError:
        pass


def write(path, data, indent=2, backup=False):
    path = Path(path)
    if backup and path.exists():
        keep_copy(path)
    tmp = _tmp(path)
    try:
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(json.dumps(data, ensure_ascii=False, indent=indent))
            f.flush()
            os.fsync(f.fileno())
        _replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)
