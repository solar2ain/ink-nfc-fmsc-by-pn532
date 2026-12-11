# Example Images

[中文](README.md) | [English](README.en.md)

The browser sample gallery includes `mountain-sea.png` (Mountain and Sea: a small voyage across a vast world) and `light-and-distance.png` (Light and Distance: books, lamplight and distant mountains). These original sample illustrations were generated with the built-in image tool; they are not color calibration targets. Rendering depends on the panel palette and dithering. Prompts and provenance are in [artwork.json](artwork.json). The files can also be sent using the CLI. Selecting an image format does not overwrite the driver by default.

`mountain-journey-400x300.png` is a 400×300 black/white/red example for checking layout, orientation and colors. Its original pixels are unchanged and it contains no driver code.

`COMxx` in the command is a Windows serial-port placeholder. Replace it with the actual port reported by `python -m ink_nfc_fmsc ports`; use the corresponding device path on macOS or Linux.

```sh
python -m ink_nfc_fmsc send assets/examples/mountain-journey-400x300.png --screen SSD1683-400x300-BWR --port COMxx
```
