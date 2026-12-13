# Ink NFC FMSC by PN532

[中文](README.md) | [English](README.en.md)

[Release Notes](RELEASE_NOTES.en.md)

## Overview

This tool supports **Mo You Yin Li Huawei Nova color-display phone-case NFC driver boards**, as well as other **FMSC passive e-paper NFC driver boards using a compatible protocol**, including those found in iPhone e-paper cases. PN532 or PCR532 UART readers can select panel drivers, process images, upload and refresh, clear to white, and refresh stored images.

It supports Windows, macOS and Linux with Python 3.11 or newer.

## Limitations

**NFC power delivery may be insufficient for higher-resolution panels to complete a refresh.** Reader hardware, antenna alignment, coil matching, stored energy and panel load all affect the result. In most cases, the board can be detected and image transfer completed, but this does not mean power delivery can sustain an e-paper refresh. Longer waits, compression and segmented refresh do not guarantee a solution.

**Earlier PN532 tests with small coils repeatedly lost communication after starting an A0/A1 refresh and did not complete reliably.** A PCR532 has now completed an A1 refresh using a Nova 15 Pro/Ultra case, its original larger camera-frame coil and the stored factory driver. After replacing that driver with this tool's A1 recipe, the board returned `68CA` and did not complete a refresh. This does not validate the custom A1 recipe or establish compatibility with PN532 or other coils. An `RF_TIMEOUT` alone is not proof that the chip lost power.

> [!CAUTION]
> **Changing panels and writing a new driver overwrites factory settings and the refresh sequence, which this tool cannot restore.** Drivers are preserved by default, including with `--screen`. Only explicit `--overwrite-driver` permits DA/DB writes. `--yes` skips confirmation; it never authorizes replacement.

Decoded image storage is also limited. Compression does not increase this capacity. A0/A1 segmented refresh is experimental and does not guarantee that the other half remains unchanged. Panels cannot be identified automatically: verify the controller, resolution, colors and wiring. A catalog entry does not guarantee every reader/board/panel combination.

## Tested Range

Using a **PCR532** reader, the following driver board and tested panel combinations completed refreshes:

| Driver board | Tested working panel range |
|---|---|
| Huawei Nova e-paper phone-case NFC driver board | Tested panels at resolutions up to 400×300 |
| Original Huawei Nova 15 Pro/Ultra case board and camera-frame coil | Original A1 552×768 four-color panel; only the stored factory driver succeeded, while this tool's A1 recipe returned `68CA` |
| FMSC e-paper NFC driver board (iPhone e-paper case) | Tested panels up to 2.13 inches |

![E-paper case driver boards: Huawei Nova 14 Pro on the left, and two iPhone e-paper case driver boards in the center and on the right](assets/hardware/driver-boards-annotated.png)

From left to right: a Huawei Nova 14 Pro e-paper case driver board, followed by two iPhone e-paper case driver boards.

These results apply to the reader, boards, coils and panels tested, not every model of the same size or resolution. The Nova 15 Pro/Ultra factory driver and this tool's A1 recipe behave differently; the cause remains under investigation. This success does not validate the tool's A1 recipe. Panel area, colors, waveforms and power conditions also affect the result.

### Refresh Demo

PCR532 refreshing a Huawei Nova 15 Pro/Ultra e-paper case (A1, 552×768, four colors). The coil is hidden in the camera frame. **The successful refresh in this video uses the stored factory driver, not this tool's A1 recipe; the latter returned `68CA` in this setup.**

[![PCR532 refreshing a Huawei Nova 15 Pro/Ultra A1 case with the complete four-color test pattern](assets/demos/nova15-pro-ultra-a1-pcr532.webp)](https://github.com/solar2ain/ink-nfc-fmsc-by-pn532/raw/refs/heads/main/assets/demos/nova15-pro-ultra-a1-pcr532.mp4)

[Download the full landscape video (MP4, about 2.3 MB)](https://github.com/solar2ain/ink-nfc-fmsc-by-pn532/raw/refs/heads/main/assets/demos/nova15-pro-ultra-a1-pcr532.mp4)

To reproduce the stored factory-driver workflow shown above, replace `COMxx` with the actual serial port:

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a1 --use-stored-driver --port COMxx
```

> [!CAUTION]
> **Do not add `--overwrite-driver` when using the factory driver.** Current versions preserve the stored driver by default. The example keeps the optional `--use-stored-driver` flag for compatibility with older versions. The custom A1 profile returned `68CA` in testing. This option cannot restore factory data that was already overwritten.

Huawei driver board refreshing an Osptek 1.54-inch E6 e-paper display.

https://github.com/user-attachments/assets/fd2017f3-80f8-404b-bc5e-848eb191e1c7

## Browser App

**[Open the WebUI](https://solar2ain.github.io/ink-nfc-fmsc-by-pn532/)**. A computer with a PN532 / PCR532 connected over USB is required. Phone browsers and built-in phone NFC cannot refresh panels.

Download [web/index.html](web/index.html), open it in desktop Chrome or Edge, and select the PN532 / PCR532 serial port using the connect button. **The single HTML works without installing Python, running a server, or fetching online dependencies.** Images and logs are processed locally.

The interface uses Chinese when your browser's preferred language is Chinese and English otherwise. Use the language selector in the header to switch between 中文 and English. The browser remembers your choice; select **Follow system** to restore automatic selection.

On connection, the WebUI reads D1 and preselects an image format. A layout may match different displays or colors; change the selection if needed. If D1 cannot distinguish Huawei A0/A1 variants, select the physical model before uploading. Switch to manual selection if there is no match.

The browser app includes the available panel catalog, image editing, dithering, test patterns, native solid colors, clearing and stored-image refresh. It preserves the stored driver by default. Only explicitly enabling overwrite and confirming the risk installs another configuration. Power, wiring and storage limits still apply; experimental power tuning is not included.

For an A1/A1.1 panel with the factory 552-row slot layout, select the `huawei-a1` image format and preserve the stored driver. `huawei-a1.1` is the tool's custom 600-row recipe and does not convert the factory driver automatically. See the [browser guide](web/README.en.md).

## Installation and Connection

```sh
python -m pip install .
```

A wheel can be installed with `python -m pip install package.whl`. A separate Python virtual environment is recommended. Commands below use `python -m ink_nfc_fmsc`; `ink-nfc-fmsc` and `ink-nfc` are also available after installation.

Connect the reader and panel, then secure the board coil over the reader antenna. Do not move the coil or reconnect the panel during refresh. Only PN532-compatible UART readers are supported, not PC/SC readers or direct SPI/I2C connections.

```sh
python -m ink_nfc_fmsc ports
python -m ink_nfc_fmsc probe --port COMxx
```

Windows serial ports use `COM` followed by a port number, such as `COM3`. `COMxx` in these commands is a placeholder: replace it with the actual port name reported by `ports`. macOS commonly uses `/dev/cu.usbserial-...`; Linux uses `/dev/ttyUSB0` or `/dev/ttyACM0`. Linux users need serial-port permissions.

## Selecting a Panel

```sh
python -m ink_nfc_fmsc screens
python -m ink_nfc_fmsc screens --ic SSD1683
```

Names use **CONTROLLER-WIDTHxHEIGHT-COLOR**, case-insensitively. Huawei A0/A1/A1.1 have variant suffixes. The table includes panel, aliases and status; empty aliases remain blank, and unavailable panels are omitted.

Only `huawei-a0`, `huawei-a1`, `huawei-a1.1`, `osptek-e6-154`, `osptek-e6-169` and `osptek-e6-370` are retained as aliases. Use the full canonical name for other panels.

| Panel | Selection |
|---|---|
| SSD1683 black/white/red | `SSD1683-400x300-BWR` |
| Huawei A0 | `JD79665AA-552x768-BWRY-A0`, alias `huawei-a0` |
| Huawei A0.1 | `--screen huawei-a0 --data-format a0.1` (image layout only) |
| Huawei A1 | `JD79665AA-552x768-BWRY-A1`, alias `huawei-a1` |
| Huawei A1.1 | `JD79665AA-552x768-BWRY-A1.1`, alias `huawei-a1.1` |
| SSD1675 black/white | `SSD1675-152x152-BW` |
| SSD1619 black/white/red | `SSD1619-128x250-BWR` |
| JD79668AA four-color | `JD79668AA-400x300-BWRY` |
| Osptek 1.54 E6 | `IST7513-240x240-E6`, alias `osptek-e6-154` |

Color codes are `BW`, `BWR`, `BWRY`, `GRAY4` and `E6`. Changing dimensions alone does not adapt an unknown panel.

## Upload, Clear and Refresh

### Huawei A0.1

Use A0.1 when the standard A0 format displays the **left and right halves in reverse order**, rather than mirroring the whole image. See [Issue #4](https://github.com/solar2ain/ink-nfc-fmsc-by-pn532/issues/4) for the report and comparison photos. D1 cannot distinguish A0 from A0.1. In the WebUI, choose **A0.1 · Swapped halves (552 rows)**. In the CLI, run:

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a0 --data-format a0.1 --port COMxx
```

A0.1 changes the pixel layout only. It keeps the stored driver and does not write DA/DB. Do not add `--overwrite-driver`.

### Huawei A1.1

Select `--screen huawei-a1.1`. Images use the physical 552x768 panel size and are converted automatically to a 768x600 controller frame with 48 additional white rows. A full frame occupies 115200 bytes; no manual image resizing is needed. A1 and A1.1 are separate selections and cannot be detected automatically.

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a1.1 --port COMxx
python -m ink_nfc_fmsc clear --screen huawei-a1.1 --port COMxx
```

This layout has removed the central residual stripe, but complete refresh is not guaranteed across power and panel combinations. Experimental power tuning is not included. A1.1 supports full frames only; insufficient capacity stops execution. The commands above require an existing matching 600-row configuration; a factory 552-row layout is incompatible. Installing the custom recipe requires explicit `--overwrite-driver`, which replaces factory information. Read the usage limitations first.

### Common Commands

```sh
python -m ink_nfc_fmsc send assets/examples/mountain-sea.png --screen SSD1683-400x300-BWR --port COMxx
python -m ink_nfc_fmsc send-test --screen SSD1683-400x300-BWR --port COMxx
python -m ink_nfc_fmsc send-color red --screen SSD1683-400x300-BWR --port COMxx
python -m ink_nfc_fmsc clear --screen SSD1683-400x300-BWR --port COMxx
python -m ink_nfc_fmsc refresh --screen SSD1683-400x300-BWR --port COMxx
```

`send` uploads and refreshes; `send-test` generates color blocks and a bottom checkerboard for the selected panel's resolution and colors, then uploads and refreshes without an image file; `send-color` fills the panel with a specified solid color without an image file; `clear` uploads a white image and refreshes, not a factory reset; `refresh` uses the stored image without uploading or changing the driver. `send-test` and `send-color` follow the same configuration confirmation, compression and segmented-refresh rules as `send`.

`send-color` color names are case-insensitive and separate from panel filters such as `--color BWR`. Solid fills use native panel codes without dithering or photographic processing; unsupported colors are rejected before writes. `send-color white` produces the same white image data as `clear`.

| Color name | Full-panel color | Supported panel color types |
|---|---|---|
| `black`, `white` | Black, white | All |
| `red` | Red | BWR, BWRY, E6 |
| `yellow` | Yellow | BWRY, E6 |
| `green`, `blue` | Green, blue | E6 |
| `dark-gray`, `light-gray` | Dark gray, light gray | GRAY4 |

Test patterns use a landscape layout by default, including portrait panel models. The pattern is automatically rotated into the native pixel format without changing the resolution in the driver configuration.

### Using the Stored Factory Driver

By default, the CLI reads D1 first and preserves the stored driver. `--screen` selects the image format; `--use-stored-driver` is optional. Use `--uid` only when you want to lock the operation to a specific board. These A1 commands do not write DA/DB: D3 uploads the image and D4 runs the stored sequence. Status polling defaults to 9 Hz:

```sh
python -m ink_nfc_fmsc send-test --screen huawei-a1 --port COMxx
python -m ink_nfc_fmsc send picture.png --screen huawei-a1 --port COMxx
python -m ink_nfc_fmsc clear --screen huawei-a1 --port COMxx
```

In this mode, `--screen` selects only resolution, colors and pixel encoding, without installing that panel's driver recipe. Stored configuration compatibility is still checked. For A0, substitute `huawei-a0`; this is not a claim of tested success. Reader compatibility with PN532/PCR532 is automatic by default.

> [!IMPORTANT]
> **This option preserves the current driver; it neither restores a factory driver nor verifies that the stored driver is original.** The factory workflow requires a board whose driver has not been overwritten. If DA/DB was previously replaced, this option still uses the replacement. Stored-driver mode cannot be combined with segmented refresh; insufficient image capacity stops the operation without automatically rewriting configuration.

> [!CAUTION]
> **Only `--overwrite-driver` authorizes replacement.** A selected format that does not match D1 stops before authentication, image processing or upload, even with `--yes`. To install another driver after checking the panel and wiring:

```sh
python -m ink_nfc_fmsc send-test --screen SSD1683-400x300-BWR --overwrite-driver --port COMxx
```

Commands require manual confirmation by default. Add `--yes` for automation to skip the prompt; it does not reduce the risk and is not a PIN or compression setting.

Omit `--screen` to match the image format using D1. The attached panel must match the stored configuration. Ambiguous formats stop; choose manually with `--screen`, or narrow candidates with `--ic`, `--resolution` and `--color`. None of these selectors authorizes DA/DB writes. D1 cannot distinguish some equal-size models or A0/A1, read the complete stored DB, or identify the physical panel.

```sh
python -m ink_nfc_fmsc send picture.png --port COMxx
python -m ink_nfc_fmsc clear --port COMxx
```

D3 + LZO compression is the default; `--no-compress` selects raw D2 transfer. PN532/PCR532 compatibility is automatic by default.

Board activation is automatic. Huawei Nova e-paper phone-case NFC driver boards use private wake frames and a single known-PIN verification when required. Standard-wake FMSC e-paper NFC driver boards do not receive a PIN. Explicit restrictions are available through `--board huawei` or the compatibility parameter `--board iphone`.

## Image Adjustments and Preview

```sh
python -m ink_nfc_fmsc prepare picture.png --screen SSD1683-400x300-BWR --output output/preview
python -m ink_nfc_fmsc algorithms
```

`prepare` creates a local preview without connecting the reader.

| Option | Effect |
|---|---|
| `--rotation 90` | Clockwise rotation; also 0, 180, 270 |
| `--fit stretch` | Fill by stretching; default is centered crop |
| `--algorithm atkinson` | Select a dithering algorithm |
| `--preset vivid` | Vivid preset; default is balanced |
| `--contrast 1.2` | Adjust contrast |
| `--mirror-x` | Horizontal mirror |

See [advanced use](docs/advanced-use.en.md) and [sample assets](assets/README.en.md).

## Status and Errors

Logs show time, stage and level: blue `INFO`, green `SUCCESS`, yellow `WARN`, red `ERROR`. File logs are plain text. Redirected output and `NO_COLOR=1` disable colors.

| Response | Meaning |
|---|---|
| `SW=9000` | Command accepted |
| `DE=01` / `DE=00` | Board reports busy / idle |
| `68CA` / `698A` | Board reports low voltage |
| `68CB` | Board reports a refresh timeout |
| `RF_TIMEOUT` | No valid response; not proof of a power failure |
| `6985` | Conditions not satisfied; authentication may be required |
| `6451` | Configuration-related error; inspect the recipe and detailed log |

Failures stop the operation without automatic authentication, write or refresh replay. Ctrl+C attempts to switch RF off and release the port. Refresh polling does not intentionally switch RF off.

After observing BUSY, three consecutive `DE=00` responses finish the wait without a fixed minimum duration. If BUSY was never observed, the minimum observation duration remains and the tool reports uncertainty. **An idle response still requires visual confirmation of the complete image.**

Operations create `run.log`, `summary.json`, and `preview.png` for uploads (including `send-test` and `send-color`). Include the log directory and actual panel behavior in a problem report.

For six-color panels, handle pin 16 independently. Do not assume pins 15 and 16 both connect to 3.3 V; add `--confirm-e6-wiring` only after verifying the wiring.

[Troubleshooting](docs/troubleshooting.en.md) · [Protocol and compatibility](docs/protocol.en.md) · [Components and licensing](docs/sources.en.md)


## Disclaimer

This tool is provided "as is", without any guarantee that it is suitable for a particular device or purpose.

> [!CAUTION]
> **Changing panels and writing the corresponding configuration overwrites the board's factory panel settings and refresh sequence. This tool cannot restore them, and the original data may be permanently lost.** Proceed with caution and verify the panel model, wiring and power conditions before operation. Do not proceed if you cannot accept these risks.

Use of this tool and any hardware modifications are at the user's own risk. To the extent permitted by applicable law, the authors and contributors are not liable for data loss, equipment damage, refresh failures or other losses arising from use of this tool.

## Community

[QQ group: 418446983 (click to join)](https://qun.qq.com/universal-share/share?ac=1&busi_data=eyJncm91cENvZGUiOiI0MTg0NDY5ODMiLCJ0b2tlbiI6ImRPVW00UnZxcWNKTU41M1JXZTQrRGpDeDRqTzI5UDkrTkdPb2U0Y1JGbE00MlcreFRuNnpkSU9QWkF3d01lTEEifQ%3D%3D&data=vETdxuw2M9SvyY0uJLAPuFrwhYCMPMCkYfiu-HzwB4-vWHpF2Jo9CtUXgTsNHzOrklunriznP8R1fytCHQWXpQ&svctype=4&tempid=h5_group_info). You can also search for group number **418446983** in QQ and request to join.

## Licence

Code is licensed under [GNU GPLv3 or any later version](LICENSE). Third-party components and test images retain their own license terms.
