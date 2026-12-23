import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))

import catalog_build
from radio_engine import Catalog


def make_root(tmp_path):
    out = tmp_path / "playlists" / "blues" / "outputs"
    out.mkdir(parents=True)
    (tmp_path / "playlists.json").write_text(json.dumps(
        [{"id": "blues", "label": "Blues", "results": "playlists/blues/outputs/playlist_results.json"}]), encoding="utf-8")
    (out / "playlist_results.json").write_text(json.dumps({"generations": [
        {"test_case_id": "1", "name": "Un", "status": "generated", "type": "vocal",
         "output_file": "playlists/blues/outputs/01.wav", "elapsed_s": 12}]}), encoding="utf-8")
    (out / "01.mp3").write_bytes(b"0" * 48000)
    (out.parent / "config.json").write_text(json.dumps(
        {"test_cases": [{"id": "1", "language": "fr", "prompt": "blues"}]}), encoding="utf-8")
    shutil.copy(HERE / "taxonomy.json", tmp_path / "taxonomy.json")
    cat = Catalog(tmp_path)
    cat.refresh()
    return cat


def test_build_and_manual_classement(tmp_path):
    cat = make_root(tmp_path)
    entry = catalog_build.rebuild(tmp_path, cat.tracks)["tracks"][0]
    assert (entry["category"], entry["subcategory"], entry["manual"]) == ("jazz-blues", "blues", False)
    assert entry["vocal"] == "vocal" and entry["tags"] == ["fr"] and entry["elapsed_s"] == 12
    assert entry["file"].endswith("01.mp3")
    assert catalog_build.set_classement(tmp_path, cat.tracks, "blues:1", "pop-rock", "rock")
    entry = catalog_build.build(tmp_path, cat.tracks)["tracks"][0]
    assert (entry["category"], entry["manual"]) == ("pop-rock", True)
    assert catalog_build.set_classement(tmp_path, cat.tracks, "blues:1", "", "")
    assert not catalog_build.build(tmp_path, cat.tracks)["tracks"][0]["manual"]


def test_refuses_unknown(tmp_path):
    cat = make_root(tmp_path)
    assert not catalog_build.set_classement(tmp_path, cat.tracks, "blues:9", "pop-rock", "rock")
    assert not catalog_build.set_classement(tmp_path, cat.tracks, "blues:1", "pop-rock", "nope")
    assert not catalog_build.set_classement(tmp_path, cat.tracks, "blues:1", "", "rock")


def test_real_catalog_integrity():
    cat = Catalog(HERE)
    cat.refresh()
    data = catalog_build.build(HERE, cat.tracks)
    ids = [t["id"] for t in data["tracks"]]
    assert len(ids) == len(set(ids)) == sum(1 for t in cat.tracks.values() if not t["jingle"])
    assert data["unclassified"] == 0
    assert all(t["title"] and t["duration"] > 0 for t in data["tracks"])
