import json
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent.parent


def test_anim_ad_declared():
    ads = json.loads((HERE / "radio_content.json").read_text(encoding="utf-8"))["anim_ads"]
    assert [a["anim"] for a in ads] == ["robot"]


def test_sheet_is_square_grid_of_three():
    with Image.open(HERE / "pub-robot.jpg") as img:
        assert img.width == img.height
        assert img.width % 3 == 0


def test_sheet_is_served():
    assert '"/pub-robot.jpg"' in (HERE / "server.py").read_text(encoding="utf-8")
