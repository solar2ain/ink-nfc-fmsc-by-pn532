import json
from pathlib import Path
import shutil
import subprocess

import pytest

from ink_nfc_fmsc.cli import main, native_screen, parse_args
from ink_nfc_fmsc.images import pack_indices
from test_stored_driver import simulated_device


def test_a0x_swaps_logical_columns_before_interleave():
    ordinary = native_screen(parse_args(["clear", "--screen", "huawei-a0"]))
    variant = native_screen(parse_args(["clear", "--screen", "huawei-a0", "--data-format", "a0.1"]))
    source = (bytes([0]) * 276 + bytes([3]) * 276) * 768
    swapped = (bytes([3]) * 276 + bytes([0]) * 276) * 768
    expected, = pack_indices(swapped, ordinary)
    actual, = pack_indices(source, variant)
    assert actual == expected
    assert actual != pack_indices(source, ordinary)[0]
    assert actual[0] == 0 and actual[192] == 255
    node = shutil.which("node")
    if node:
        script = """
const C = require('./web/core.js'), p = JSON.parse(process.argv[1]);
const indices = Uint8Array.from({length:552*768}, (_,i)=>i%552<276?0:3);
process.stdout.write(Buffer.from(C.pack(indices,p)[0]));
"""
        profile = {**variant.value, "color_name": "bwry"}
        result = subprocess.run([node, "-e", script, json.dumps(profile)],
                                cwd=Path(__file__).resolve().parents[1], capture_output=True, check=True, timeout=10)
        assert result.stdout == expected


def test_a0x_never_overwrites_and_can_upload(tmp_path, monkeypatch):
    devices = simulated_device(monkeypatch, "huawei-a0")
    args = ["send-test", "--screen", "huawei-a0", "--data-format", "a0.1",
            "--yes", "--port", "SIM", "--log-dir", str(tmp_path)]
    assert main([*args, "--overwrite-driver"]) == 1
    assert not devices
    assert main(args) == 0
    sent = devices[0].session.sent
    assert any(command[1] == 0xD4 for command in sent)
    assert not any(command[1] in (0xDA, 0xDB) for command in sent)


def test_a0x_does_not_apply_to_a1():
    with pytest.raises(ValueError, match="only applies to Huawei A0"):
        native_screen(parse_args(["clear", "--screen", "huawei-a1", "--data-format", "a0.1"]))
