import json
import sys
from pathlib import Path

import pytest

WORKER = Path(__file__).resolve().parents[1] / "ace_worker.py"


@pytest.fixture
def worker(tmp_path, monkeypatch):
    """Charge les définitions du worker sans exécuter la boucle de génération."""
    config = tmp_path / "config.json"
    config.write_text(json.dumps({"output_dir": str(tmp_path / "outputs"), "test_cases": []}), encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["ace_worker.py", "--config", str(config)])
    source = WORKER.read_text(encoding="utf-8")
    head, marker, _ = source.partition("\nprevious = {}\n")
    assert marker
    ns = {"__file__": str(WORKER), "__name__": "ace_worker_under_test"}
    exec(compile(head, str(WORKER), "exec"), ns)
    converted, uploaded = [], []

    def fake_run(cmd, **kwargs):
        converted.append(cmd)
        Path(cmd[-1]).write_bytes(b"wav")

    monkeypatch.setattr(ns["subprocess"], "run", fake_run)
    ns["upload"] = lambda path: uploaded.append(path) or f"id-{len(uploaded)}"
    return ns, converted, uploaded, tmp_path


CASE = {"type": "vocal", "duration": 30, "lyrics": "[verse]\nbonjour", "prompt": "pop"}


def test_request_without_audio_fields(worker):
    ns, converted, uploaded, _ = worker
    request = ns["build_request"](dict(CASE), 7)
    assert request["seed"] == 7 and request["duree"] == 30
    assert not {"tache", "reference", "source", "force_cover", "force_audio"} & set(request)
    assert converted == [] and uploaded == []


def test_request_with_cover_fields(worker):
    ns, converted, uploaded, tmp = worker
    src = tmp / "source.mp3"
    src.write_bytes(b"mp3")
    case = dict(CASE, task_type="cover", src_audio=str(src), reference_audio=str(src),
                audio_start_s=5, audio_duration_s=20, audio_cover_strength="0.4")
    request = ns["build_request"](case, 7)
    assert request["tache"] == "cover" and request["force_audio"] == 0.4
    assert request["reference"] == "id-1" and request["source"] == "id-2"
    assert len(converted) == 1 and converted[0][converted[0].index("-ss") + 1] == "5"
    assert converted[0][converted[0].index("-t") + 1] == "20"
    assert uploaded[0] == uploaded[1] and uploaded[0].endswith(".wav")


def test_missing_audio_stops(worker):
    ns, _, _, tmp = worker
    with pytest.raises(SystemExit):
        ns["build_request"](dict(CASE, src_audio=str(tmp / "absent.mp3")), 1)
