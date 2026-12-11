"""Selecting an image format must never implicitly authorize DA/DB writes."""
from unittest.mock import patch

import pytest

from ink_nfc_fmsc import cli
from ink_nfc_fmsc.catalog import select_screen, stored_candidates, stored_layout_compatible
from ink_nfc_fmsc.protocol import D1
from test_confirmation import stored_device
from test_stored_driver import simulated_device


@pytest.mark.parametrize("operation", ["clear", "send-test", "send-color", "send", "refresh"])
def test_yes_and_screen_alone_never_authorize_a_mismatched_driver(tmp_path, monkeypatch, operation):
    devices = simulated_device(monkeypatch, "huawei-a0", mismatch="geometry")
    args = [operation, *(["not-opened.png"] if operation == "send" else ["red"] if operation == "send-color" else []),
            "--screen", "huawei-a0", "--port", "SIM", "--yes", "--log-dir", str(tmp_path)]
    with patch("ink_nfc_fmsc.cli.confirm_operation") as confirm, patch("ink_nfc_fmsc.cli.prepare") as image:
        assert cli.main(args) == 1
        confirm.assert_not_called()
        image.assert_not_called()
    assert devices[0].session.sent == [D1]
    assert "--overwrite-driver" in devices[0].log.text_path.read_text(encoding="utf-8")


def test_explicit_matching_screen_defaults_to_preserving_driver(tmp_path, monkeypatch):
    devices = simulated_device(monkeypatch, "huawei-a0")
    assert cli.main(["clear", "--screen", "huawei-a0", "--port", "SIM", "--yes", "--log-dir", str(tmp_path)]) == 0
    assert not any(p[1] in (0xDA, 0xDB) for p in devices[0].session.sent)


@pytest.mark.parametrize("yes", [False, True])
def test_overwrite_requires_an_explicit_target_even_with_yes(yes):
    with patch("ink_nfc_fmsc.cli.Device") as hardware:
        assert cli.main(["clear", "--overwrite-driver", "--port", "SIM", *(["--yes"] if yes else [])]) == 1
        hardware.assert_not_called()


@pytest.mark.parametrize("yes", [False, True])
def test_explicit_overwrite_does_not_turn_yes_into_an_implicit_permission(tmp_path, yes):
    factory, devices = stored_device(tmp_path, "SSD1683-400x300-BWR")
    args = ["clear", "--screen", "huawei-a0", "--overwrite-driver", "--port", "SIM", "--log-dir", str(tmp_path)]
    if yes:
        args.append("--yes")
    with patch("ink_nfc_fmsc.cli.Device", factory), patch("sys.stdin.isatty", return_value=True), \
         patch("builtins.input", return_value="n") as prompt:
        assert cli.main(args) == 0
    if yes:
        prompt.assert_not_called()
        assert any(p[1] == 0xDB for p in devices[0].session.sent)
        assert any(p[1] == 0xD4 for p in devices[0].session.sent)
    else:
        prompt.assert_called_once()
        assert devices[0].session.sent == [D1]
    assert devices[0].reader.closed


def test_driver_policies_are_mutually_exclusive():
    with pytest.raises(SystemExit):
        cli.parse_args(["clear", "--screen", "huawei-a0", "--overwrite-driver", "--use-stored-driver"])
    with pytest.raises(SystemExit):
        cli.parse_args(["refresh", "--overwrite-driver"])


def test_d1_unique_ambiguous_unknown_and_missing_slot_cases():
    screen = select_screen("SSD1675-152x152-BW")
    fields = {0xA0: bytes.fromhex(screen.value["expected_d1_a0"]),
              0xA1: bytes.fromhex(screen.value["expected_d1_a1"]), 0xB1: b"\x01"}
    assert [s.name for s in stored_candidates(fields)] == [screen.name]
    assert not stored_candidates({**fields, 0xB1: b"\x00"})
    assert not stored_candidates({**fields, 0xA0: b"\x00" * 7})
    screen = select_screen("huawei-a1")
    fields = {0xA0: bytes.fromhex(screen.value["expected_d1_a0"]),
              0xA1: bytes.fromhex("00120030FFFFFF"), 0xB1: b"\x02", 0xC0: bytes.fromhex("201EA001")}
    assert {s.id for s in stored_candidates(fields)} == {"huawei_a0_jd79665", "huawei_a1_jd79665"}
    assert not stored_layout_compatible(select_screen("huawei-a1.1"), fields)


def test_probe_reports_candidates_without_pin_or_writes(tmp_path, monkeypatch, capsys):
    devices = simulated_device(monkeypatch, "huawei-a0")
    assert cli.main(["probe", "--port", "SIM", "--json", "--log-dir", str(tmp_path)]) == 0
    import json
    value = json.loads(capsys.readouterr().out)
    assert len(value["screen_candidates"]) == 2
    assert not value["physical_screen_identified"]
    assert all(p[1] in (0xD1, 0xD8) for p in devices[0].session.sent)
