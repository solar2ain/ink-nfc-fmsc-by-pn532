"""Build native-palette, landscape sample PNGs without touching a reader."""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from ink_nfc_fmsc.image_processing import ImageProcessOptions, compose_image, process_frame
from ink_nfc_fmsc.images import BLACK, WHITE, RED, YELLOW, GREEN, BLUE

SIZES = [(400, 300), (768, 552), (250, 128), (240, 240), (400, 400), (720, 480)]
SOURCES = [
    ("bwr", 2, "山海相逢", "黑白红", "mountain-sea.png", [BLACK, WHITE, RED]),
    ("bwry", 3, "秋日山径", "黑白黄红", "autumn-path.png", [BLACK, WHITE, YELLOW, RED]),
    ("e6", 10, "灯下远方", "六色", "light-and-distance.png", [BLACK, WHITE, RED, YELLOW, GREEN, BLUE]),
]


def build():
    directory = ROOT / "assets/examples"
    output = directory / "samples"
    output.mkdir(exist_ok=True)
    rows = []
    for color, code, name, label, source, colors in SOURCES:
        lookup = Image.new("P", (1, 1))
        lookup.putpalette([v for rgb in colors + [BLACK] * (256 - len(colors)) for v in rgb])
        for width, height in SIZES:
            composed = compose_image(directory / source, width, height, rotation="0")
            frame = process_frame(composed.frame, code, ImageProcessOptions(algorithm="none"), coverage=composed.coverage)
            image = Image.frombytes("RGBA", (width, height), frame.data).convert("RGB")
            image = image.quantize(palette=lookup, dither=Image.Dither.NONE).convert("RGB")
            used = {rgb for _, rgb in image.getcolors(width * height)}
            if used != set(colors):
                raise ValueError(f"Missing or unexpected native colors: {color} {width}x{height}: {used}")
            filename = f"{color}-{width}x{height}.png"
            image.save(output / filename, optimize=True)
            rows.append({"id": f"{color}-{width}x{height}", "name": name, "color": color,
                         "width": width, "height": height, "native": True, "file": filename,
                         "description": f"{label} · {width}×{height}"})
    (output / "manifest.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Built {len(rows)} native-color examples in {output}")


if __name__ == "__main__":
    build()
