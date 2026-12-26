import json
import random
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from radio_engine import RadioEngine  # noqa: E402
from test_radio_engine import Clock, build, preset, run  # noqa: E402

PLAYLISTS = {"a": (4, 20, False), "b": (4, 20, False)}


def start(root, playlists=PLAYLISTS, settings=None, persist=False, fresh=True):
    if fresh:
        build(root, playlists, dict({"jingles_enabled": False, "transitions": preset()}, **(settings or {})))
    clock = Clock()
    return RadioEngine(root, time_fn=clock, rng=random.Random(1), persist=persist), clock


@pytest.mark.parametrize("content", ['[{"id": "a"', "", "[]", None])
def test_registre_illisible_la_radio_continue(tmp_path, content):
    eng, clock = start(tmp_path)
    run(eng, clock, 5)
    eng.action("next", {"key": "b:4"})
    asked, reg = list(eng.explicit), tmp_path / "playlists.json"
    good = reg.read_text(encoding="utf-8")
    reg.unlink() if content is None else reg.write_text(content, encoding="utf-8")
    run(eng, clock, 7)
    assert eng.explicit == asked and len(eng.cat.tracks) == 8
    assert any("playlists.json" in a for a in eng.snapshot(admin=True)["alerts"]) and "alerts" not in eng.snapshot()
    rev = eng.rev
    eng.tick()
    clock.t += 6
    eng.tick()
    assert eng.rev == rev
    assert len(run(eng, clock, 100)) >= 4
    reg.write_text(good, encoding="utf-8")
    run(eng, clock, 7)
    assert eng.snapshot(admin=True)["alerts"] == []


def test_registre_illisible_au_demarrage(tmp_path):
    eng, clock = start(tmp_path, persist=True)
    run(eng, clock, 5)
    (tmp_path / "playlists.json").write_text('[{"id": "a"', encoding="utf-8")
    again, clock = start(tmp_path, persist=True, fresh=False)
    assert len(run(again, clock, 100)) >= 4


def test_resultats_d_une_playlist_illisibles(tmp_path):
    eng, clock = start(tmp_path)
    run(eng, clock, 5)
    (tmp_path / "playlists/a/outputs/playlist_results.json").write_text('{"generations": [', encoding="utf-8")
    run(eng, clock, 7)
    assert len(eng.cat.tracks) == 8


@pytest.mark.parametrize("bad", [{"name": "sans numéro", "status": "generated", "output_file": "playlists/a/outputs/01.wav"}, "texte", None])
def test_entree_fautive_ignoree_seule(tmp_path, bad):
    build(tmp_path, PLAYLISTS, {"jingles_enabled": False, "transitions": preset()})
    path = tmp_path / "playlists/a/outputs/playlist_results.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    d["generations"].insert(1, bad)
    path.write_text(json.dumps(d), encoding="utf-8")
    eng, clock = start(tmp_path, fresh=False)
    eng.cat.refresh()
    assert len(eng.cat.tracks) == 8 and len(run(eng, clock, 100)) >= 4


@pytest.mark.parametrize("favs", [None, [], ["zz:9"]])
def test_favoris_uniquement_sans_favori(tmp_path, favs):
    if favs is not None:
        (tmp_path / "favorites.json").write_text(json.dumps(favs), encoding="utf-8")
    eng, clock = start(tmp_path, settings={"favorites_only": True})
    assert len(run(eng, clock, 100)) >= 4
    assert eng.snapshot(admin=True)["favorites_ignored"] is True


def test_favoris_uniquement_respectes(tmp_path):
    (tmp_path / "favorites.json").write_text('["a:1", "b:2"]', encoding="utf-8")
    eng, clock = start(tmp_path, settings={"favorites_only": True})
    assert {k for _, k, _ in run(eng, clock, 200)} == {"a:1", "b:2"}
    assert eng.snapshot(admin=True)["favorites_ignored"] is False


def announced(eng, clock, stall):
    """Heure annoncée du morceau qui suit un jingle, puis heure retenue par un serveur en retard."""
    while True:
        eng.tick()
        up = eng.snapshot()["upcoming"]
        if len(up) > 1 and up[0]["jingle"] and up[0]["start"] - clock.t < 0.3:
            break
        clock.t += 0.25
    clock.t = up[0]["start"]
    eng.tick()
    assert eng.current["jingle"]
    planned = eng.snapshot()["upcoming"][0]
    clock.t += stall
    eng.tick()
    assert eng.current["key"] == planned["key"]
    return planned["start"], eng.current["start"], clock.t


@pytest.mark.parametrize("stall", [0.25, 2.5, 8.4])
def test_apres_un_jingle_l_heure_annoncee_est_tenue(tmp_path, stall):
    eng, clock = start(tmp_path, {"a": (4, 60, False), "j": (2, 12, True)}, {"jingles_enabled": True, "jingle_every": 2})
    planned, kept, _ = announced(eng, clock, stall)
    assert kept == planned


def test_apres_une_longue_absence_heure_courante(tmp_path):
    eng, clock = start(tmp_path, {"a": (4, 60, False), "j": (2, 12, True)}, {"jingles_enabled": True, "jingle_every": 2})
    _, kept, now = announced(eng, clock, 11)
    assert kept == now


def test_votes_et_reglages_illisibles_gardes_en_memoire(tmp_path):
    (tmp_path / "votes.json").write_text(json.dumps({"tracks": {"a:1": {"up": 0, "down": 3}}}), encoding="utf-8")
    eng, clock = start(tmp_path, settings={"excluded": ["b:1"]})
    run(eng, clock, 5)
    (tmp_path / "votes.json").write_text('{"tracks"', encoding="utf-8")
    (tmp_path / "radio_settings.json").write_text('{"excluded"', encoding="utf-8")
    played = {k for _, k, _ in run(eng, clock, 400)}
    assert "a:1" not in played and "b:1" not in played


def test_action_sur_le_morceau_affiche(tmp_path):
    eng, clock = start(tmp_path)
    run(eng, clock, 5)
    keys = [e["key"] for e in eng.upcoming]
    wanted = keys[2]
    eng.action("skip", {})
    now = [e["key"] for e in eng.upcoming]
    assert now[2] != wanted
    assert eng.action("remove", {"index": 2, "key": wanted})
    after = [e["key"] for e in eng.upcoming]
    assert after[0] == now[0] and after[1] != wanted
    assert not eng.action("remove", {"index": 0, "key": "zz:9"})
