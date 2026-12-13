# Release Notes

[中文](RELEASE_NOTES.md) | [English](RELEASE_NOTES.en.md)

## 0.2.1 · 2026-12-13

- The CLI and WebUI wait up to 40 seconds for each DE reply on the three Osptek E6 profiles. Other profiles keep the 5-second default. The timeout can be overridden; a lost link does not trigger a new refresh.
- The WebUI supports Chinese and English, Light, Dark and Auto appearance, and an independent canvas orientation.
- The WebUI preselects matching formats for standard displays. Ambiguous Huawei A0/A1 variants still require selection. Added an A0.1 image format that swaps the halves without writing the driver.
- Added 18 bundled BWR, BWRY and E6 samples. Brush strokes appear immediately, before dithering finishes.

## 0.2.0 · 2026-12-11

- Added an offline, single-file WebUI: open `web/index.html` and connect PN532 / PCR532 over Web Serial, without Python or a local server.
- Added crop, zoom, rotation, mirroring, brightness, contrast, 16 image algorithms, drawing and PNG export.
- Included the available panel catalog, default LZO transfer, test patterns, solid colors, clearing and stored-image refresh. Existing experimental A0/A1 splitting remains scoped; A1.1 split support is not expanded.
- Preserves stored drivers by default. Configuration writes require risk confirmation. Operations are cancellable, logs remain available after errors, and writes or refreshes are not replayed automatically.
- WebUI connection reads D1 first, automatically selects unique matches, and requires a choice for ambiguous formats. Manual selection and two new sample illustrations are included.
- CLI matches D1 when no screen is specified and preserves drivers even with `--screen`. Replacement requires explicit `--overwrite-driver`; `--yes` only skips confirmation, never layout validation.

Browser operation remains subject to NFC power, wiring and storage limits. Experimental power tuning is not included. Simulated serial tests do not replace real reader and panel verification.

## 0.1.21 · 2026-10-19

- Added Huawei A1.1: `JD79665AA-552x768-BWRY-A1.1`, alias `huawei-a1.1`.
- Added the 768x600 controller layout and full window. Physical 552x768 images are padded automatically with 48 white rows; no manual resizing is required.
- Supports image upload, test patterns, solid colors, clearing and stored-image refresh. A full frame occupies 115200 bytes. Insufficient capacity stops the operation without automatic splitting.

A1 and A1.1 are not interchangeable, including when using a stored driver. Existing panel recipes are unchanged. Experimental power tuning is not included. Complete refresh still depends on power delivery, coupling and panel condition. Installing a panel configuration overwrites factory information that cannot be restored.

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a1.1 --port COMxx
```

`COMxx` is a Windows port placeholder; replace it with the actual port. On macOS and Linux, use the corresponding device path.
