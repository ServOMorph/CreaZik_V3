import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))

import cover_batch


def test_jobs_use_renamed_titles(tmp_path, monkeypatch):
    def write(name, data):
        (tmp_path / name).write_text(json.dumps(data), encoding="utf-8")

    write("playlists.json", [{"id": "a", "label": "A", "results": "a.json"}])
    write("a.json", {"generations": [
        {"status": "generated", "test_case_id": i, "name": f"0{i} - Titre {i}", "output_file": f"a/0{i}.mp3"}
        for i in (1, 2)]})
    monkeypatch.setattr(cover_batch, "HERE", tmp_path)
    before = {job["key"]: job for job in cover_batch.load_jobs()}
    write("catalog_overrides.json", {"tracks": {"a:1": {"name": "Nouveau titre"}}})
    after = {job["key"]: job for job in cover_batch.load_jobs()}
    assert after["a:1"]["title"] == "Nouveau titre"
    assert after["a:1"]["seed"] == before["a:1"]["seed"]
    assert after["a:2"]["title"] == "Titre 2"
