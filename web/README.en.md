# Browser App

[中文](README.md) | [English](README.en.md)

## Open and Connect

Use the [online WebUI](https://solar2ain.github.io/ink-nfc-fmsc-by-pn532/) with a **computer and a PN532 / PCR532 connected over USB**. Phone browsers and built-in phone NFC cannot refresh panels. Image processing remains local.

Download `index.html` and open it in desktop Chrome or Edge. This one file includes the page, panel recipes, image processing and compression. It requires no Python, server, additional files or online dependencies.

Use the language selector in the header to switch between 中文 and English without clearing the canvas or disconnecting the reader. The default is Chinese for a Chinese browser language and English otherwise. Manual selection is saved locally; select **Follow system** to restore automatic selection.

The sidebar offers Light, Dark, and Auto appearance. Auto follows the system appearance; the theme does not affect the uploaded image. Leave the DE timeout blank to use the panel default: 40 seconds for the three Osptek E6 profiles and 5 seconds for other panels.

Connect a PN532 / PCR532 UART reader using the connect button. Connection first reads D1 to match the image format, without PIN authentication, configuration writes or refresh. The operating system must recognize the port. Close Python, terminals or other apps holding it. PC/SC and direct SPI/I2C readers are not supported.

After swapping boards, use the read-screen-info button next to the screen heading to match the image format again.

The page checks Web Serial and secure-context availability. Localhost and HTTPS hosting are also possible; ordinary remote HTTP is not. Mobile hardware connection is disabled. Safari and policy-restricted browsers may lack serial access; local image editing remains available.

## Images and Panels

D1 describes the stored layout, not the physical display's controller or colors. The WebUI preselects a matching format for standard displays; change it if another candidate matches the actual display. When D1 cannot distinguish Huawei A0, A0.1, A1, or A1.1, select the variant before uploading. Switch to manual selection if there is no match.

After confirming the image format, open, drop or paste an image, or choose the original Mountain and Sea / Light and Distance illustrations in the sample gallery. The editor supports panning, crop/contain/stretch, zoom, rotation, mirroring, brightness, contrast, dithering and presets. Drawing and erasing retain the current preview and support undo/redo. Export as PNG. Manual selection and image editing also work without hardware.

The native-palette gallery contains 18 samples: BWR, BWRY and E6 at 400x300, 768x552, 250x128, 240x240, 400x400 and 720x480. Four-color panels select Autumn Path; six-color panels select Light and Distance. Automatic replacement affects built-in samples only, never uploaded pictures or drawings.

Strokes appear immediately and are saved in a separate drawing layer before dithering. Processing starts after pen-up and includes the base image and strokes. Drawing remains available while an earlier job is pending; stale results cannot overwrite new strokes, and upload waits for the latest prepared image. Undo and redo operate on the drawing layer.

Canvas orientation follows the image by default and can be fixed to portrait or landscape. This changes only the editor view and pointer coordinates. The transmitted data and downloaded preview PNG remain in the panel's native layout; the rotate tool changes the actual image.

Test patterns use landscape composition and are converted to panel-native pixels. Solid fills use native colors; clearing uploads native white without photographic correction. D3 + LZO is the default. Advanced settings expose D2, packet pacing and refresh timing. The default DE target rate is 9 Hz.

## Preserve the Factory Driver

Overwrite is off by default; DA/DB are not written. Manual selection also determines only the image format. A mismatch stops before authentication and upload, rather than automatically replacing a driver.

For Huawei's 552-row layout, choose the physical variant from the panel list before uploading: A0, A0.1, A1, or factory 552-row A1.1. A0.1 is for A0 panels that display the two halves in the opposite order; it is not mirroring. Factory 552-row A1.1 uses the A1 image format. Neither of these two options can overwrite a driver. The custom 600-row A1.1 format cannot be used with a 552-row layout.

> [!CAUTION]
> Only explicitly enabling driver overwrite and confirming its risk permits DA/DB writes. This replaces factory settings and the refresh sequence, which this tool cannot restore. Confirmation does not validate hardware, wiring or power. Leave overwrite off if factory-data loss is unacceptable.

## Power, Splitting and Errors

Finding a board or completing upload does not prove sufficient sustained power. Keep the coil fixed and check the final image and colors. `68CA` is a board-reported low-voltage warning; `RF_TIMEOUT` alone does not establish power loss.

Compression does not expand image storage. Conservative budgets match the CLI: 80000 bytes for standard-wake boards and 200000 bytes for Huawei private-wake boards, not measured capacities. Preservation mode never rewrites a driver to enable splitting. Only existing experimental A0/A1 split recipes are included; preservation of the other half is not guaranteed. A1.1 has no split recipe.

Verify independent pin-16 wiring and confirm it before using six-color panels. Never assume pins 15 and 16 can both connect to 3.3V.

Cancellation stops the flow and attempts RF-off; previous writes cannot be rolled back. PINs, data writes and D4 are not retried automatically. Logs remain available after closing the operation dialog and can be cleared or exported; PIN values are not exported. Disconnect reader USB if RF-off cannot be confirmed. Closing the browser does not guarantee a complete refresh.

## Rebuild and Test

After installing CLI dependencies, run from the repository root:

```sh
python tools/build_webui.py
node --test web/tests/core.test.cjs
python -m pytest tests/test_webui.py
npm install --prefix web
node web/tests/browser.cjs
```

Browser tests require Node.js, Playwright and an installed Chrome. The generated `index.html` is standalone. See [third-party notices](THIRD_PARTY_NOTICES.md).
