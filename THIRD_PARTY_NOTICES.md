# Third-party notices

The generated `index.html` and the Node server include or depend on the following
open-source packages. Their licenses remain in effect; this project's MIT license
does not replace them.

| Package | License | Use |
| --- | --- | --- |
| [warframe-worldstate-parser](https://github.com/WFCD/warframe-worldstate-parser) | MIT | Parse the official worldstate feed |
| [warframe-worldstate-data](https://github.com/WFCD/warframe-worldstate-data) | MIT | Official game names, nodes, and translations |
| [class-validator](https://github.com/typestack/class-validator) | MIT | Parser model validation |
| [class-transformer](https://github.com/typestack/class-transformer) | MIT | Parser model transformation |
| [reflect-metadata](https://github.com/rbuckton/reflect-metadata) | Apache-2.0 | Decorator metadata for the parser |
| [Rollup](https://github.com/rollup/rollup) | MIT | Build tooling |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache-2.0 | Local browser OCR |
| [tesseract.js-core](https://github.com/naptha/tesseract.js-core) | Apache-2.0 | Tesseract WASM runtime |
| [Tesseract tessdata](https://github.com/tesseract-ocr/tessdata) | Apache-2.0 | Chinese and English OCR language data |
| [Electron](https://github.com/electron/electron) | MIT | Windows desktop runtime; includes Chromium, Node.js, V8, and other third-party components under their respective licenses |
| [electron-builder](https://github.com/electron-userland/electron-builder) | MIT | Windows installer and desktop build tooling |
| [electron-updater](https://github.com/electron-userland/electron-builder) | MIT | GitHub Releases automatic updates |

The screenshot scanner runs OCR locally in the browser and desktop app. The
selected image is not uploaded to an OCR service. The Tesseract runtime and
language data are served from this project, and model files are cached locally
after first use. The Electron distribution includes Electron's and Chromium's
license notices in its packaged runtime.

Warframe game data, names, and assets are property of Digital Extremes. This is
an unofficial fan project and is not affiliated with Digital Extremes.
