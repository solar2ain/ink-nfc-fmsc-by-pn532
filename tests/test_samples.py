import json
from pathlib import Path

from PIL import Image

from ink_nfc_fmsc.images import BLACK, WHITE, RED, YELLOW, GREEN, BLUE


def test_examples_cover_native_palettes_and_all_requested_resolutions():
    directory = Path(__file__).resolve().parents[1] / "assets/examples/samples"
    samples = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    sizes = {(400, 300), (768, 552), (250, 128), (240, 240), (400, 400), (720, 480)}
    colors = {"bwr": {BLACK, WHITE, RED}, "bwry": {BLACK, WHITE, YELLOW, RED},
              "e6": {BLACK, WHITE, RED, YELLOW, GREEN, BLUE}}
    assert len(samples) == 18
    assert len({s["id"] for s in samples}) == 18
    for color in colors:
        assert {(s["width"], s["height"]) for s in samples if s["color"] == color} == sizes
    for sample in samples:
        assert sample["native"]
        with Image.open(directory / sample["file"]) as image:
            assert image.size == (sample["width"], sample["height"])
            assert {rgb for _, rgb in image.convert("RGB").getcolors(image.width * image.height)} == colors[sample["color"]]
