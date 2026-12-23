import check_lyrics


def run(tmp_path, text):
    path = tmp_path / "t.md"
    path.write_bytes(text.encode("utf-8"))
    findings, _ = check_lyrics.check(path, "", 0, 10, 12)
    return [msg for level, _, msg in findings if level == "INFO"]


def test_poor_rhyme_repetition_and_cliche(tmp_path):
    msgs = run(tmp_path, "[verse]\nJe marche avec toi\nTu chantes pour moi\nAu fond de mon cœur\nLe matin revient\n\n"
                         "[verse]\nJe marche avec toi\nLa porte reste ouverte\n")
    assert any(m.startswith("rime pauvre") and "toi" in m for m in msgs)
    assert any(m.startswith("cliché") for m in msgs)
    assert any(m.startswith("répétition d'une ligne") for m in msgs)


def test_rich_rhyme_and_chorus_are_quiet(tmp_path):
    msgs = run(tmp_path, "[chorus]\nOn garde la lumière\nAu bord de la rivière\n\n[chorus]\nOn garde la lumière\nAu bord de la rivière\n")
    assert msgs == []


def test_same_end_word(tmp_path):
    msgs = run(tmp_path, "[verse]\nJe cherche la maison\nElle quitte la maison\n")
    assert msgs == ["répétition : même mot à la rime « maison »"]
