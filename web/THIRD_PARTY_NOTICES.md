# Third-Party Notices

The WebUI's application and protocol code is GPL-3.0-or-later, matching the root [LICENSE](../LICENSE). The HTML includes that licence and the following notices in its Licence dialog.

- **epdoptimize**: existing bundled image engine, Apache-2.0. Source and licence: `src/ink_nfc_fmsc/_assets/epdoptimize.cjs` and `EPDOPTIMIZE_LICENSE.txt`.
- **legacyDithering.js**: existing bundled image-processing source, retained unchanged under the project's existing licence and notices.
- **lzo1x 1.0.1**: MIT, [mbtech-nl/lzo1x](https://github.com/mbtech-nl/lzo1x). Unmodified CommonJS distribution in `vendor/lzo1x.cjs`; licence in [vendor/LZO1X-LICENSE.txt](vendor/LZO1X-LICENSE.txt). npm tarball SHA-1: `5b091267c1a990a8c0d844550af091251bbbba21`.
- **Lucide 1.34.0**: ISC. The selected, generated SVG icons are bundled in `vendor/icons.json`; original notice in [vendor/Lucide-LICENSE.txt](vendor/Lucide-LICENSE.txt). React is not required or bundled at runtime.

The default example is the repository's `assets/examples/mountain-journey-400x300.png`. Images loaded by users remain local and retain their owners' rights.
