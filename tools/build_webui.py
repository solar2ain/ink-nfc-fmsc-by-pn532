"""Build an offline HTML from the same validated recipes and image engine as the CLI."""
import base64
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from ink_nfc_fmsc import __version__
from ink_nfc_fmsc.catalog import ALIASES, asset_json, screens
from ink_nfc_fmsc.image_processing import IMAGE_ALGORITHMS, PROCESSING_PRESETS, _PROCESSOR_JAVASCRIPT
from ink_nfc_fmsc.protocol import STATUS


def build():
    web = ROOT / "web"
    assets = ROOT / "src/ink_nfc_fmsc/_assets"
    epd = assets.joinpath("epdoptimize.cjs").read_text(encoding="utf-8")
    legacy = assets.joinpath("legacyDithering.js").read_text(encoding="utf-8").rsplit("export {", 1)[0]
    processor = ("var exports = {};\n" + epd + "\n;globalThis.__inkNfcEpdExports = exports;\n"
                 + legacy + "\n" + _PROCESSOR_JAVASCRIPT + "\n"
                 + "self.onmessage = async ({data}) => {try {const result=await inkNfcRunImageProcess(data.config);"
                   "self.postMessage({id:data.id,result});} catch(error) {self.postMessage({id:data.id,error:String(error)});}};")
    profiles = [{**s.value, "name": s.name, "color_name": s.color, "visible": list(s.visible),
                 "aliases": [k for k, v in ALIASES.items() if v == s.name]}
                for s in screens() if s.supported]
    notes = (ROOT / "LICENSE").read_text(encoding="utf-8")
    for label, path in [("epdoptimize", assets / "EPDOPTIMIZE_LICENSE.txt"),
                        ("lzo1x 1.0.1", web / "vendor/LZO1X-LICENSE.txt"),
                        ("Lucide", web / "vendor/Lucide-LICENSE.txt")]:
        notes += "\n\n" + label + "\n" + path.read_text(encoding="utf-8")
    data = {"version": __version__, "profiles": profiles, "twoPass": asset_json("two-pass.json"),
            "algorithms": [vars(v) for v in IMAGE_ALGORITHMS], "presets": PROCESSING_PRESETS,
            "statuses": {f"{k:04X}": v for k, v in STATUS.items()}, "processor": processor,
            "icons": json.loads(web.joinpath("vendor/icons.json").read_text(encoding="utf-8"))["icons"],
            "examples": [{"name": name, "description": description,
                          "image": "data:image/png;base64," + base64.b64encode(
                              ROOT.joinpath("assets/examples", filename).read_bytes()).decode()}
                         for name, description, filename in [
                             ("山海相逢", "山海之间，一叶远航。", "mountain-sea.png"),
                             ("灯下远方", "一页书，一盏灯，一片更辽阔的世界。", "light-and-distance.png")]],
            "licences": notes}
    payload = json.dumps(data, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    lzo = web.joinpath("vendor/lzo1x.cjs").read_text(encoding="utf-8")
    lzo = "\n".join(line for line in lzo.splitlines() if not line.startswith("//# sourceMappingURL="))
    javascript = "window.Lzo = (() => {const module={exports:{}};const exports=module.exports;\n" + lzo + "\nreturn module.exports;})();\n"
    javascript += web.joinpath("core.js").read_text(encoding="utf-8") + "\n" + web.joinpath("app.js").read_text(encoding="utf-8")
    html = web.joinpath("index.template.html").read_text(encoding="utf-8")
    css = web.joinpath("style.css").read_text(encoding="utf-8")
    css += "\n" + web.joinpath("layout.css").read_text(encoding="utf-8")
    html = html.replace("/*__STYLE__*/", css)
    html = html.replace("__BUNDLE_JSON__", payload).replace("/*__APP__*/", javascript)
    path = web / "index.html"
    path.write_text(html, encoding="utf-8", newline="\n")
    print(f"Built {path}: {path.stat().st_size:,} bytes, {len(profiles)} screens")
    print("SHA256:", hashlib.sha256(path.read_bytes()).hexdigest())


if __name__ == "__main__":
    build()
