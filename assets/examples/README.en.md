# Example Images

[中文](README.md) | [English](README.en.md)

## Native-Palette Samples

`samples/` contains 18 PNGs: BWR, BWRY and E6 at each of 400x300, 768x552, 250x128, 240x240, 400x400 and 720x480. Files are named `palette-widthxheight.png`. Every image contains all colors of its native palette. Portrait panel formats are represented by landscape images and rotated during preparation.

BWR uses Mountain and Sea, BWRY uses the new Autumn Path illustration, and E6 uses Light and Distance. The WebUI selects a built-in sample by panel palette and size, including a preview for ambiguous D1 candidates that share these properties. Ambiguity still requires confirmation before upload. Uploaded pictures and drawings are never replaced automatically.

Run `python tools/build_sample_images.py`, then `python tools/build_webui.py` to rebuild assets and the offline HTML. These files contain images only, not panel drivers or physical-panel identification.

The browser sample gallery includes `mountain-sea.png` (Mountain and Sea: a small voyage across a vast world) and `light-and-distance.png` (Light and Distance: books, lamplight and distant mountains). These original sample illustrations were generated with the built-in image tool; they are not color calibration targets. Rendering depends on the panel palette and dithering. Prompts and provenance are in [artwork.json](artwork.json). The files can also be sent using the CLI. Selecting an image format does not overwrite the driver by default.

`mountain-journey-400x300.png` is a 400×300 black/white/red example for checking layout, orientation and colors. Its original pixels are unchanged and it contains no driver code.

`COMxx` in the command is a Windows serial-port placeholder. Replace it with the actual port reported by `python -m ink_nfc_fmsc ports`; use the corresponding device path on macOS or Linux.

```sh
python -m ink_nfc_fmsc send assets/examples/mountain-journey-400x300.png --screen SSD1683-400x300-BWR --port COMxx
```
