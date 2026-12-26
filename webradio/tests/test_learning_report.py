import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import learning_report  # noqa: E402


def test_rapport(tmp_path):
    out = tmp_path / "playlists" / "tests-ace" / "outputs"
    out.mkdir(parents=True)
    (tmp_path / "learning").mkdir()
    gens = [{"name": f"v{i}", "prompt": prompt, "output_file": f"playlists/tests-ace/outputs/v{i}.wav",
             "reference": "TEXTES/a/truc.md"}
            for i, prompt in enumerate(["soul, strings, 100 BPM"] * 3 + ["funk"] * 3)]
    (out / "playlist_results.json").write_text(json.dumps({"generations": gens}), encoding="utf-8")
    votes = {f"playlists/tests-ace/outputs/v{i}.mp3": "up" if i < 3 else "down" for i in range(6)}
    (tmp_path / "tests_state.json").write_text(json.dumps({"votes": votes}), encoding="utf-8")
    (tmp_path / "learning" / "morceaux_rejetes.jsonl").write_text(
        json.dumps({"language": "en", "prompt": "rock"}) + "\n", encoding="utf-8")

    text = learning_report.report(tmp_path)

    keep, avoid = text.split("### À éviter")
    assert "- soul (3 pour, 0 contre)" in keep and "100 bpm (" not in keep
    assert "- funk (0 pour, 3 contre)" in avoid
    assert "| truc | 3 | 3 |" in text and "en (1)" in text


def test_sans_donnees(tmp_path):
    assert "(aucun)" in learning_report.report(tmp_path)
