import json
import subprocess
import sys
from pathlib import Path

import pytest

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB))
import storage  # noqa: E402


def entry(case, stamp, status="generated"):
    return {"test_case_id": case, "output_file": f"out/{case}_{stamp}.wav", "status": status}


def test_entree_supprimee_non_ressuscitee():
    mine = [entry("1", "a"), entry("2", "b", "running")]
    merged = storage.merge_generations(mine, [entry("2", "b")], {"out/1_a", "out/2_b"})
    assert merged == [mine[1]]


def test_premiere_ecriture_remplace_l_ancienne_version():
    mine = [entry("1", "neuf", "pending")]
    assert storage.merge_generations(mine, [entry("1", "vieux")], {"out/1_vieux"}) == mine


def test_entree_ajoutee_par_un_autre_gardee():
    mine = [entry("1", "a")]
    other = entry("9", "z")
    assert storage.merge_generations(mine, [entry("1", "a"), other], {"out/1_a"}) == [mine[0], other]


def test_verrou_entre_processus(tmp_path):
    path = tmp_path / "playlist_results.json"
    code = ("import sys; sys.path.insert(0, sys.argv[1]); import storage\n"
            "try:\n    with storage.process_lock(sys.argv[2], timeout=0.3): print('pris')\n"
            "except storage.WriteFailed: print('refuse')")

    def other():
        return subprocess.run([sys.executable, "-c", code, str(WEB), str(path)],
                              capture_output=True, text=True, timeout=30).stdout.strip()

    with storage.process_lock(path):
        assert other() == "refuse"
    assert other() == "pris"


def test_worker_garde_la_suppression(tmp_path, monkeypatch):
    config = tmp_path / "config.json"
    config.write_text(json.dumps({"output_dir": str(tmp_path / "outputs"), "test_cases": []}), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["ace_worker.py", "--config", str(config)])
    head = (WEB / "ace_worker.py").read_text(encoding="utf-8").partition("\nprevious = {}\n")[0]
    ns = {"__file__": str(WEB / "ace_worker.py"), "__name__": "ace_worker_under_test"}
    exec(compile(head, "ace_worker.py", "exec"), ns)
    results = Path(ns["results_path"])
    ns["results"]["generations"] = [entry("1", "a"), entry("2", "b", "running")]
    ns["save"]()
    data = json.loads(results.read_text(encoding="utf-8"))
    data["generations"] = data["generations"][1:]
    results.write_text(json.dumps(data), encoding="utf-8")
    ns["save"]()
    ns["save"]()
    saved = json.loads(results.read_text(encoding="utf-8"))["generations"]
    assert [g["test_case_id"] for g in saved] == ["2"]


def test_dossier_par_texte_source():
    import server
    g = {"folder": "Funky Yogi", "reference": "TEXTES/artistes/funky-yogi/textes/dans-la-figure.md"}
    assert server.tests_folder("tests-ace", g, "ACE") == ("tests-ace/funky-yogi-dans-la-figure", "Funky Yogi · Dans la figure")
    assert server.tests_folder("tests-ace", {"folder": "Funky Yogi"}, "ACE")[1] == "Funky Yogi"
