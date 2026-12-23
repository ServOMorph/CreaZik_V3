import json
import os
import sys
import threading
from pathlib import Path

from radio_engine import Catalog, read_json

TAXONOMY_FILE = "taxonomy.json"
CLASSEMENT_FILE = "catalog_classement.json"
CATALOG_FILE = "catalog.json"
_LOCK = threading.Lock()


def _write_json(path, data):
    tmp = Path(str(path) + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, path)


def _valid_pairs(taxonomy):
    return {(c["id"], s["id"]) for c in taxonomy.get("categories", []) for s in c["subcategories"]}


def _tempo_tag(bpm):
    if not bpm:
        return None
    if bpm < 95:
        return "tempo-lent"
    return "tempo-modere" if bpm < 125 else "tempo-rapide"


def build(root, tracks):
    root = Path(root)
    taxonomy = read_json(root / TAXONOMY_FILE, {})
    manual = read_json(root / CLASSEMENT_FILE, {})
    pairs = _valid_pairs(taxonomy)
    by_playlist = taxonomy.get("playlists", {})
    configs, results = {}, {}
    entries = []
    for key, tr in sorted(tracks.items()):
        if tr["jingle"]:
            continue
        pid, case_id = tr["playlist"], key.split(":", 1)[1]
        outputs = Path(tr["file"]).parent
        if pid not in configs:
            cfg = read_json(root / outputs.parent / "config.json", {})
            data = read_json(root / outputs / "playlist_results.json", {})
            configs[pid] = {str(c.get("id")): c for c in cfg.get("test_cases", [])}
            results[pid] = {str(g.get("test_case_id")): g for g in data.get("generations", [])}
        case = configs[pid].get(case_id, {})
        gen = results[pid].get(case_id, {})
        pair = tuple(manual.get(key) or ())
        is_manual = pair in pairs
        if not is_manual:
            pair = tuple(by_playlist.get(pid) or ())
        category, subcategory = pair if pair in pairs else ("", "")
        language = case.get("language")
        vocal = bool(language or case.get("lyrics_file") or str(case.get("type") or tr["type"]).startswith("vocal"))
        tags = [t for t in (language if vocal else None, _tempo_tag(tr.get("bpm") or case.get("bpm"))) if t]
        entries.append({
            "id": key, "title": tr["name"], "playlist": tr["playlist_label"], "playlist_id": pid,
            "file": str(Path(tr["file"]).with_suffix(".mp3").as_posix()), "duration": round(tr["duration"], 1),
            "category": category, "subcategory": subcategory, "manual": is_manual, "tags": tags,
            "vocal": "vocal" if vocal else "instrumental", "language": language if vocal else None,
            "provider": "ace-step", "model": tr["model"], "generated_at": tr["generated_at"],
            "prompt": case.get("prompt") or tr["prompt"], "lyrics_file": case.get("lyrics_file"),
            "energy_wh": tr["energy_wh_est"], "elapsed_s": gen.get("elapsed_s"), "status": "generated",
        })
    return {"categories": taxonomy.get("categories", []), "tracks": entries,
            "unclassified": sum(1 for e in entries if not e["category"])}


def rebuild(root, tracks):
    with _LOCK:
        data = build(root, tracks)
        _write_json(Path(root) / CATALOG_FILE, data)
        return data


def set_classement(root, tracks, key, category, subcategory):
    root = Path(root)
    if key not in tracks or tracks[key]["jingle"]:
        return False
    if category or subcategory:
        if (category, subcategory) not in _valid_pairs(read_json(root / TAXONOMY_FILE, {})):
            return False
    with _LOCK:
        manual = read_json(root / CLASSEMENT_FILE, {})
        if category:
            manual[key] = [category, subcategory]
        else:
            manual.pop(key, None)
        _write_json(root / CLASSEMENT_FILE, manual)
    return True


if __name__ == "__main__":
    here = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent
    cat = Catalog(here)
    cat.refresh()
    out = rebuild(here, cat.tracks)
    print(f"{len(out['tracks'])} morceaux, {out['unclassified']} non classés")
