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
| [lightningcss](https://github.com/parcel-bundler/lightningcss) | MPL-2.0 | Minify generated CSS |
| [sharp](https://github.com/lovell/sharp) | Apache-2.0 | Convert palette icons to WebP in generated Pages output |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | Apache-2.0 | Local browser OCR |
| [tesseract.js-core](https://github.com/naptha/tesseract.js-core) | Apache-2.0 | Tesseract WASM runtime |
| [Tesseract tessdata](https://github.com/tesseract-ocr/tessdata) | Apache-2.0 | Chinese and English OCR language data |
| [Electron](https://github.com/electron/electron) | MIT | Windows desktop runtime; includes Chromium, Node.js, V8, and other third-party components under their respective licenses |
| [electron-builder](https://github.com/electron-userland/electron-builder) | MIT | Windows installer and desktop build tooling |
| [electron-updater](https://github.com/electron-userland/electron-builder) | MIT | GitHub Releases automatic updates |
| [browse.wf](https://github.com/calamity-inc/browse.wf) | MIT | KIM dialogue graph data, simulator logic reference, palette exports, and color-similarity formula |

The screenshot scanner runs OCR locally in the browser and desktop app. The
selected image is not uploaded to an OCR service. The Tesseract runtime and
language data are served from this project, and model files are cached locally
after first use. The Electron distribution includes Electron's and Chromium's
license notices in its packaged runtime.

Weapon-store rotation data for the Tenet and Coda offers is read from the
project-maintained public dataset at
<https://github.com/1499501762/warframe-vendor-rotation-public>. Its expiry
timestamps follow the four-day UTC vendor rotations. When that dataset cannot
confirm a current rotation, the server falls back to the public Warframe Wiki
pages <https://wiki.warframe.com/w/Tenet_Weapons> and
<https://wiki.warframe.com/w/Coda_Weapons>.

Warframe game data, names, and assets are property of Digital Extremes. This is
an unofficial fan project and is not affiliated with Digital Extremes.

## browse.wf

The KIM dialogue graph structure is built from the public exports at
<https://kim.browse.wf>; its dialogue text comes from Warframe's official
localization TSV. The simulator's conversation traversal and the interactive
flowchart renderer borrow from the browse.wf implementation. No flowchart SVG
files are bundled or fetched; the page draws the diagram locally from the
bundled graph.

The palette dataset is built from browse.wf's public `ExportFlavour.json`
export; palette names and descriptions come from Warframe's official
localization TSV. The page's RED-weighted RGB similarity formula follows the
browse.wf color picker implementation. Palette icons and damage-element icons
are read-only extracts from the local Warframe game cache made with
ee-assets-export.

Copyright (c) 2025 Calamity, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
