import base64
import hashlib
import json
import shutil
import subprocess
from pathlib import Path

import lzokay
import pytest

from ink_nfc_fmsc.catalog import asset_json, screens, stored_candidates
from ink_nfc_fmsc.images import pack_indices, palette
from ink_nfc_fmsc.plans import jobs_for

ROOT = Path(__file__).resolve().parents[1]


def test_browser_packers_compression_and_split_recipes_match_python():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js is required only for the optional WebUI parity test")
    profiles = [s for s in screens() if s.supported]
    request = {"profiles": [{**s.value, "color_name": s.color} for s in profiles],
               "twoPass": asset_json("two-pass.json")}
    fields = [{0xA0: bytes.fromhex(s.value["expected_d1_a0"]),
               0xA1: bytes.fromhex(s.value["expected_d1_a1"]), 0xB1: bytes([s.value["planes"]])} for s in profiles]
    fields += [{0xA0: bytes.fromhex("F0C72006000228"), 0xA1: bytes.fromhex("00120030FFFFFF"),
                0xB1: b"\x02", 0xC0: bytes.fromhex("201EA001")}, {0xA0: b"\x00" * 7}]
    request["matchFields"] = [{str(tag): value.hex() for tag, value in f.items()} for f in fields]
    result = subprocess.run([node, str(ROOT / "web/tests/golden.cjs")], input=json.dumps(request),
                            capture_output=True, text=True, check=True, timeout=120)
    output = json.loads(result.stdout)
    assert output["matches"] == [[s.id for s in stored_candidates(f)] for f in fields]
    for screen, actual in zip(profiles, output["result"], strict=True):
        width, height = screen.value["width"], screen.value["height"]
        count = len(palette(screen))
        indices = bytes((i // width + i % width) % count for i in range(width * height))
        planes = pack_indices(indices, screen)
        assert actual["id"] == screen.id
        assert actual["sha256"] == [hashlib.sha256(v).hexdigest() for v in planes]
        blocks, restored = {}, {}
        for encoded in actual["packets"]:
            packet = base64.b64decode(encoded)
            assert packet[4] == len(packet) - 5 and packet[1] == 0xD3
            slot, block, sub = packet[2], packet[5], packet[6]
            stream = blocks.setdefault((slot, block), bytearray())
            assert len(stream) == sub * 250
            stream.extend(packet[7:])
            if packet[3]:
                part = lzokay.decompress(bytes(stream), min(2000, len(planes[slot]) - block * 2000))
                restored.setdefault(slot, bytearray()).extend(part)
        assert tuple(bytes(restored[i]) for i in sorted(restored)) == planes
    for row in output["splits"]:
        screen = next(s for s in profiles if s.id == row["id"])
        w, h = screen.value["width"], screen.value["height"]
        planes = pack_indices(bytes((i // w + i % w) % 4 for i in range(w * h)), screen)
        expected = jobs_for(screen, planes, capacity=80000)
        for job, actual in zip(expected, row["jobs"], strict=True):
            assert actual == {"geometry": job.geometry.hex().upper(), "scan": job.scan.hex().upper(),
                              "config": [v.hex().upper() for v in job.config], "sha256": job.sha256}


def test_standalone_html_is_current_and_has_no_runtime_network_dependencies():
    subprocess.run([__import__("sys").executable, str(ROOT / "tools/build_webui.py")], check=True, timeout=30)
    html = ROOT.joinpath("web/index.html").read_text(encoding="utf-8")
    assert "__BUNDLE_JSON__" not in html and "/*__APP__*/" not in html
    assert '<script src=' not in html and '<link ' not in html
    assert "connect-src 'none'" in html and 'new Worker' in html
    assert 'default_a1_power' not in html and '--gate-voltage' not in html
    assert 'requestPort()' in html and '保留板内驱动' in html
