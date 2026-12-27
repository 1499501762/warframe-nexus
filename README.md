# Warframe Nexus

A bilingual Warframe utility hub for daily and weekly to-do tracking, live worldstate and bounty boards, arbitration schedules, glyph acquisition lookup, KIM dialogue search and simulation, color palette matching, drop tables, local Riven screenshot analysis, and global Riven trade data.

[![Deploy Pages](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml/badge.svg)](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml)
[![Build Windows desktop](https://github.com/zjm960929/warframe-nexus/actions/workflows/windows-desktop.yml/badge.svg)](https://github.com/zjm960929/warframe-nexus/actions/workflows/windows-desktop.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22.18-339933)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

English | [中文](README.zh.md)

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Security and limitations](#security-and-limitations)
- [Code signing policy](#code-signing-policy)
- [Privacy](#privacy)
- [Development](#development)
- [Release](#release)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Minimal home page**: centered title, social links, and square tool cards linking to every available page.
- **To-do list**: daily, weekly, and limited tasks with reset countdowns, including Catulast's weekly shop and other limited vendors; completed and hidden items persist locally, new task cycles restore automatically, and hidden items can be reviewed and restored. Completing a task also temporarily completes its matching Worldstate module, and completing a module marks its matching tasks done; modules mapped to multiple tasks are hidden only once all of them are complete.
- **Worldstate**: world cycle timers, daily and weekly reset countdowns, Darvo's Deal, Void Trader, Nightwave, arbitration, alerts, invasions, current events, Sortie, Archon Hunt, Weekly Clan Rewards (this and next week's bonus region and reward tiers, cached until the next weekly reset with an update time), The Circuit (normal Warframes and Steel Path Incarnon weapons), the Steel Path weekly shop and daily incursions, Deep and Temporal Archimedea, Sentient Anomalies, and three fissure modules. Seven bounty modules cover Cetus, Fortuna, the Necralisk, Zariman, Sanctum Anatomica, Höllvania, and Fornax with localized objectives, enemy factions, mission types, allies, and refresh countdowns. Event cards show the event name, remaining time, and progress bar. Tenet Weapons and Coda Weapons modules show the current Ergo Glast and Eleanor offers with colored element icons, localized weapon and element names, valence percentages, and locally calculated four-day refresh countdowns. When the API is reachable, `/api/weapon-stores` prefers the project's public vendor-rotation dataset. If a rotation expiry has passed, the server tries again after one minute, then every 90 seconds up to three more times, before falling back to the Warframe Wiki source (a failed preferred-source request falls back immediately). The module is explicitly labeled as expired while its rotation data is expired and refresh attempts are still running, and remains labeled if the fallback cannot confirm newer data; the label clears once a valid refreshed rotation is received. A valid response is cached in the browser until the earliest advertised rotation reset, so reloads, route changes, and worldstate polling reuse unchanged store data instead of requesting it again; expired or invalid responses are not cached. The bundled snapshot is the final fallback.
- **Global and China servers**: a capsule switch beside the Worldstate title loads the international feed or the China Tencent feed; the choice is saved locally.
- **Arbitration schedule**: current and next arbitration, a local-time grouped schedule, 1/3/7/30/90-day views, mission-type and enemy-faction filters, and inline type/faction badges.
- **Riven calculator**: normal and spliced stat ranges by weapon type, Riven Mod rank, and stat count, with the fixed 1.20x disposition; the analysis follows the actual selected positive and negative stats. Upload or paste a Riven screenshot for local Tesseract OCR, then edit the detected weapon, attributes, and values before analysis. OCR needs an HTTP-served page because Tesseract uses Worker/WASM assets; use `npm start` or the deployed site. The analysis mode also shows the matching stat tables below, while the separate **Query attribute values** view can inspect any rank and attribute setup without changing the analysis. The **Riven trade data** view reads DE's weekly Riven market dataset and provides search, weapon-type, companion-weapon grouping, reroll-state, sorting, sample heat, and average/median/min/max platinum prices. With no search or filter active it requests a server-presorted top-100 page by preset id; when search, weapon type, or reroll state is used it loads the complete dataset once, sorts locally, and reuses that copy for later changes. If the API is unavailable, the client falls back to the official weekly file.
- **Glyph Archive**: browse 1,724 official glyphs, search by name, promo code, or channel, filter by price type and channel, then open a detail view with channel and copyable codes. Images are served from Warframe Public Export and the game cache.
- **KIM messenger**: search the bundled 14-contact, 498-conversation KIM dialogue corpus by Chinese or English text and open grouped matches with speaker names. The simulator follows the original choice and condition branches, shows Chemistry deltas on the relevant messages, tracks the total for the run, and supports restarting and switching contacts or conversations. Flowcharts are generated in the browser from the bundled node graph and its positions using the same official-localization text, with mouse/touch drag panning, a zoom slider, and step zoom buttons; no static SVG files are stored. Dialogue text is built from Warframe's official localization TSV and bundled with the graph.
- **Palette**: browse 89 official Warframe palettes (including 16 legacy variants) with localized names, official game-cache icons extracted via ee-assets-export, and 7,961 color swatches. Enter or pick a target color, compare every swatch, see the closest color in each palette and the top cross-palette matches, and click any swatch to set it as the new target. Palette data and the color-similarity formula come from browse.wf's public exports and are bundled locally.
- **Drop Table**: search 2,900 items by Chinese or English name and see every known source, real drop rate, rarity, and mod/resource drop chance. Search by location to switch to a location-titled drop table listing every matching item, source, drop rate, and localized rarity; when a query matches both item names and locations, a result-type switch lets you choose. Hover a rate to see the source chance and item chance separately. Data comes from DE's official drop-table page and names are localized with the game localization table.
- **Readable fissures**: normal fissures, Steel Path fissures, and Void Storms are sorted by era: Lith, Meso, Neo, Axi, Requiem, Omnia.
- **Bilingual UI**: Chinese and English with saved language preference; light, dark, and system themes.
- **Custom layout**: drag modules in the layout editor or directly on the page while editing, with live placement previews and animated reflow; mouse drags use native drag and touch drags use Pointer Events. Hidden-module actions, per-module visibility, completed-module temporary hiding, automatic restoration after content refresh, and unhide-completed/unhide-all/reset controls are saved in the browser. Each module also has a width menu (auto, 1/3, 1/2, 2/3, or full), and the arrangement switch offers compact masonry or row-aligned grids.
- **Responsive arrangement**: compact masonry fills gaps under short modules by default, or row alignment keeps each row at its tallest module; tablets use at most two columns.
- **Installable PWA and versioned data cache**: IndexedDB stores versioned copies of the terminology, arbitration, drop-table, KIM dialogue, palette, and Steel Path incursion data. Cached pages render immediately while a small `versions.json` manifest is checked in the background; changed data is downloaded into IndexedDB and applied silently while preserving scroll, filters, and focus. The service worker caches the app shell and worldstate snapshots and deliberately bypasses versioned data files. When a new worker is waiting, a persistent update banner offers **Update now** or **Later** instead of reloading unexpectedly.

## Requirements

- **Node.js 22.18 or newer** for the local server, builds, and tests.
- A modern browser with ES modules, `localStorage`, IndexedDB, and Service Worker support.
- No Warframe account, API key, or third-party worldstate service is required.

## Installation

### Live site

Open <https://zjm960929.github.io/warframe-nexus/>.

The hosted site can use a permitted Render API for live official data. The first live or to-do load renders the latest static snapshot if it is no more than five minutes old, then refreshes from the live API in the background. Live API requests use an 8-second timeout while static data requests keep the 25-second timeout. If the API is unavailable, the age-checked static snapshot remains on screen; an expired snapshot is discarded and the page shows its loading or unavailable state instead.

### Windows desktop app

Download the Windows x64 installer from [GitHub Releases](https://github.com/zjm960929/warframe-nexus/releases). The installer targets Windows 10 and Windows 11 on x64.

### Local Node server

```bash
npm ci
npm start
```

Open <http://127.0.0.1:4173>. The server reads the official Digital Extremes feed on demand and caches parsed data for 30 seconds.

Useful environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | HTTP port |
| `HOST` | `127.0.0.1` | Listen address; use `0.0.0.0` for a hosted service |
| `HTTPS_PROXY` / `HTTP_PROXY` | empty | Proxy for the official feed request |
| `NODE_USE_ENV_PROXY` | empty | Set to `1` to let Node use the proxy variables |
| `WF_FRESH_MIN_INTERVAL_MS` | `5000` | Minimum interval for manual `fresh=1` refreshes |
| `WF_ALLOWED_ORIGINS` | Pages, Render, and local origin | Comma-separated CORS allowlist |
| `WF_NEXUS_STATS_TOKEN` | empty | Bearer token for `/api/stats`; the statistics endpoint is disabled when empty |
| `WF_NEXUS_STATS_FILE` | `.data/request-stats.json` | Request-statistics snapshot path; set to `off` to disable persistence |
| `WF_NEXUS_STATS_RETENTION_DAYS` | `30` | Number of UTC days of aggregated request statistics to retain |
| `WF_NEXUS_STATS_FLUSH_MS` | `5000` | Debounce interval before writing the statistics snapshot |

The server aggregates requests by source IP address, request target, and page/app version per UTC day. For API requests, the version comes from the `v` query parameter; static data-file `v` values are content hashes and are not treated as app versions. Query `GET /api/stats` with `Authorization: Bearer <WF_NEXUS_STATS_TOKEN>` to receive JSON summaries (`byDate`, `byApi`, `byVersion`, `byIp`) and per-combination `count`/`lastSeenAt` values. `apiRequests` and `byApi` cover only `/api/*`; `byResource` also buckets static app traffic (`web:*`) and Render internal health checks (`system:health`) so the total can be compared with Render's request graph. Optional query filters are `date=YYYY-MM-DD`, `api=/api/worldstate` (also accepts a resource bucket such as `api=web:js`), `version=1.3.5`, `ip=...`, and `limit=1..5000`. Statistics requests themselves are not counted. Clients that do not send a version are recorded as `unknown`. The snapshot lives on the server filesystem and Render's default filesystem is temporary, so redeploys can reset it.

Example:

```powershell
$headers = @{ Authorization = "Bearer $env:WF_NEXUS_STATS_TOKEN" }
Invoke-RestMethod -Uri 'http://127.0.0.1:4173/api/stats?date=2026-12-27' -Headers $headers
```

Example with a local proxy:

```powershell
$env:HTTPS_PROXY = 'http://127.0.0.1:7897'
$env:NODE_USE_ENV_PROXY = '1'
npm start
```

Development mode:

```bash
npm run dev
```

### Render

The repository includes [`render.yaml`](render.yaml) for a Render Web Service that runs the existing Node server. The current deployment is the manually created Singapore service at `https://warframe-nexus-zjm.onrender.com`.

1. Create a Render account and connect the repository.
2. Create a Web Service manually with:
   - Region: Singapore
   - Build command: `npm ci`
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Environment variable: `HOST=0.0.0.0`
   - Environment variable: `NODE_VERSION=22`
   - Environment variable: `WF_NEXUS_STATS_TOKEN=<choose a long random secret>` (required to read `/api/stats`)
3. Deploy and test `/api/health` and `/api/worldstate?lang=zh`.

Render's free Web Service sleeps after about 15 minutes of inactivity and may take about a minute to start again. The paid always-on compute plan is `0.5c-512mb` (formerly called `starter`), approximately $7/month. The optional Blueprint in `render.yaml` uses the Singapore region and that plan ID.

To let GitHub Pages use the Render service, set the repository variable `WF_NEXUS_API_BASE` to the Render service root URL and rerun the Pages workflow.

### GitHub Pages

```bash
npm ci
npm test
npm run build:drops
npm run build:kim
npm run build:palette
npm run build:pages
npm run build:standalone
```

`build:drops` refreshes the official drop-table index. `build:kim` rebuilds the compact KIM dialogue dataset from the cached browse.wf graph exports plus the official localization TSV, stamps its content version, and updates `versions.json`. `build:palette` rebuilds the palette dataset from browse.wf's cached ExportFlavour export and the official localization TSV. `build:pages` writes the static site to `docs/`, bundles and minifies `app.js`, converts the generated palette icons to 128px WebP, minifies the generated CSS/JSON output, and writes the static worldstate snapshots. `build:standalone` writes the self-contained `test.html`.

If the official feed is unavailable during a Pages build, the build reuses the committed `worldstate.json` snapshot and continues.

The optional repository variable `WF_NEXUS_API_BASE` configures the external API used by the hosted frontend. The variable should be the service root URL, without `/api/worldstate`. When it is absent, Pages uses static snapshots only.

### Electron desktop app

```bash
npm ci
npm run build:pages
npm run desktop:start   # optional local desktop launch for debugging
npm run desktop:pack    # release preparation only: unpacked build in dist-electron
npm run desktop:build   # release preparation only: Windows x64 NSIS installer
```

Daily development and testing use the web version: run `npm test`, `npm run build:pages`, and `npm run build:standalone`, then verify `test.html` or `docs/` in a browser. Do not build an Electron test installer for routine changes. Build the Electron installer only when the user is preparing to publish a new version.

`desktop:pack` and `desktop:build` first run `desktop:prepare`, which copies the built site to `.cache/electron-docs` and removes browser-only output from that staged copy before packaging it as `docs/` inside `app.asar`. The staged renderer omits unused source modules, build-input tables, the web manifest, and the service worker while keeping runtime data and OCR assets. The same preparation step stages an English-only copy of `warframe-worldstate-data` with its 13 non-English locale directories removed from the copy; the installed package and original `node_modules` stay untouched. Desktop packages keep only the `zh-CN` and `en-US` Electron locale packs; `tesseract.js` is a development dependency, so its npm tree is not packaged, and the renderer uses the prebuilt OCR files in `docs/assets/ocr/`. `desktop:pack` and `desktop:build` finish by running `desktop:verify`, which checks the produced app for the expected trimmed files. `desktop:start` continues to use the local `docs/` tree for debugging.

The Electron build loads the bundled `docs/` site from a local `wfnexus://app/` protocol. Static databases — localization terms, drop tables, glyphs and images, KIM dialogue data, palette data, Steel Path incursions, arbitration schedules, static worldstate snapshots, and local OCR assets — are inside the app package. Renderer HTTP(S) requests are blocked. External `http`, `https`, and `mailto` links are handed to the system default browser or mail client with `shell.openExternal`.

Worldstate data is requested by the Electron main process from Render first. If Render fails, times out, or returns malformed data, the main process requests the official DE or Tencent feed directly and parses it locally. If both sources fail, the UI continues with the bundled static snapshot only while it is within the five-minute freshness window; otherwise it shows a loading or unavailable state. The Render attempt uses an 8-second default timeout, configurable with `WF_NEXUS_DESKTOP_RENDER_TIMEOUT_MS`. The renderer can display a fresh bundled snapshot while that live request is still in flight.

Tenet/Coda weapon-store data is also requested from Render first. If that request fails, times out, or returns malformed data, the main process falls back to the local vendor-rotation/Warframe Wiki resolver used by the server, and finally to the bundled snapshot. Riven trade presorted pages are requested by the main process from Render using their preset ids. If Render is unavailable, the renderer falls back to the complete official weekly Riven file fetched by the main process over IPC and sorts locally; the file is not bundled.

Packaged builds use `electron-updater` with the GitHub Releases provider. The app checks for updates after a short startup delay and every six hours, downloads an available update in the background, and shows a native restart prompt once it is downloaded. Choosing Later installs the downloaded update when the app quits. If an available update fails to download, a separate prompt suggests joining QQ group `1140291527` and offers a one-click copy button for the group number. Update checks are silent when offline or when no update exists.

To publish an Electron update, create a published (not draft) GitHub Release whose tag has a higher semver than the installed version. Attach all three assets: the `Warframe-Nexus-<version>-x64.exe` installer, its `.blockmap`, and `latest.yml`. `npm run desktop:build` uses `--publish never`, so building locally does not create a GitHub Release. The generated `resources/app-update.yml` points to `zjm960929/warframe-nexus`.

The [Windows desktop workflow](.github/workflows/windows-desktop.yml) builds and uploads the unsigned installer, `.blockmap`, and `latest.yml` as a GitHub Actions artifact. It runs on GitHub-hosted Windows runners for manual dispatches and `v*` tags. Signing will be added to this workflow after the SignPath Foundation application is approved.

On Windows, pass `--config.directories.output=<a non-OneDrive directory>` to `electron-builder` if binaries or installers under a OneDrive folder fail to launch in your environment.

## Usage

- Use the top navigation for **Home**, **To-do List**, **Worldstate**, **Arbitration Schedule**, **Riven Calculator**, **Drop Table**, **Glyph Archive**, **Palette**, and **KIM Messenger**.
- Use the language and theme switches in the header. Preferences are stored locally.
- On the **Riven Calculator**, upload, drop, or paste a screenshot; local OCR fills the weapon, stats, and values. The analysis uses the actual selected positive and negative stats, and the separate **Query attribute values** view can inspect other rank/stat combinations without changing the analysis. Switch to **Riven trade data** for the weekly global market snapshot.
- On **Worldstate**, use **Customize layout** to drag modules into a new order, including the seven bounty boards. Other modules animate out of the way while you hold the drag; modules on the page can be dragged directly while the editor is open. Use the width menu to resize each module, or press Alt + ↑/↓ with focus. Dragging near the top or bottom edge scrolls the page gradually. Countdowns update each minute, data refreshes every five minutes, and **Refresh data** requests a fresh response.
- The Circuit shows this week's three normal Warframes and five Steel Path Incarnon weapons, with full rotation dialogs; the Steel Path module shows the eight-item weekly shop rotation and seven daily incursions.
- Fissure modules are ordered by era, then by remaining time within the same era.
- On **Arbitration Schedule**, change the date range and filter by mission type or enemy faction; mission type and faction badges stay inline with the node.
- On **Glyph Archive**, search by name, promo code, or channel, filter the results, and open a glyph for its acquisition details and copyable redemption code.
- On **Palette**, enter a HEX color or use the browser picker (or click a swatch) to set the target. The palette list re-ranks by peak similarity, the selected palette highlights its closest swatch, and the top eight cross-palette matches are shown. Filter by localized or English palette name and toggle legacy variants.
- On **KIM Messenger**, search Chinese or English message text and choose **View flowchart** for an interactive local diagram (drag to pan with mouse or touch, zoom with the slider or step buttons) or **Open simulator** to replay that conversation. The simulator selects the contact and conversation, displays replies as chat bubbles with Chemistry changes, and presents branch controls until an ending is reached.
- On **Drop Table**, search an item by Chinese or English name for source cards, or enter a location to switch to a location-titled table with every matching item, source, drop rate, and localized rarity. Hover a rate to see the original source and item chances.

## How it works

```text
api.warframe.com/cdn/worldState.php
              │
              ├── local Node server ──► /api/worldstate ──► browser
              │
              └── Render Web Service ──► /api/worldstate ──► GitHub Pages
```

- The official feed is parsed with [`warframe-worldstate-parser`](https://github.com/WFCD/warframe-worldstate-parser). During parsing, `src/official.mjs` blocks every non-official request, so optional community bounty enrichment is never used.
- For worldstate, the browser does not call the official endpoint directly because it does not send CORS headers.
- GitHub Pages is static, so it reads `docs/data/worldstate.json` unless an external API is configured.
- The arbitration timetable is a bundled hourly CSV plus generated display metadata; it is not a third-party API.
- The `/api/worldstate` endpoint uses a configurable CORS allowlist. `fresh=1` is rate-limited, shares the in-flight request, and enters a failure cooldown when the upstream is unavailable.
- The Tenet/Coda weapon modules use `/api/weapon-stores`. The server prefers the public vendor-rotation dataset, applies the expiry retry schedule, and falls back to the Warframe Wiki's `Tenet_Weapons` and `Coda_Weapons` pages; unresolved stale data is labeled expired. The client keeps a valid response in local storage until the earliest rotation time and only requests the endpoint again when no valid cached data is available.
- Riven trade data uses `/api/riven-trade`. The server caches the parsed weekly file for six hours, precomputes every sort preset, and returns at most 100 rows for `preset=<id>&lang=<zh|en>&offset=<n>`. The client requests those preset pages while no search or filter is active; a search or type/reroll filter switches to one complete `full=1` fetch that is sorted locally and reused. The Electron main process requests the same preset pages from Render and falls back to the official file through IPC.
- `region=global` reads the DE feed; `region=cn` reads the Tencent feed. Pages builds both `worldstate.json` and `worldstate-cn.json` when the upstreams are reachable.

## Security and limitations

- **Official data only**: the worldstate comes from Digital Extremes' public feed. No third-party worldstate API is used.
- **No account access**: the project does not ask for a Warframe account, password, token, or game installation.
- **Cloud egress may be blocked**: GitHub-hosted runners and some cloud providers receive HTTP 403 from the official endpoint. A deployment must test `/api/worldstate` before it is used by Pages.
- **Render free tier sleeps**: the first request after inactivity can be slow; the first render shows a fresh static snapshot, and if the 8-second live API request fails the snapshot remains with a “server is starting” hint next to Refresh data.
- **Static snapshots age**: the self-contained file and Pages fallback are build-time snapshots, not live data. Snapshots older than five minutes are discarded instead of being displayed as current worldstate.
- **Arbitration data is static**: the hourly rotation table is bundled and can become outdated if the schedule changes.
- **Steel Path incursions are bundled static data**: the six daily missions come from a generated local schedule, not a third-party API.
- **No warranty**: this is an unofficial fan project and is not affiliated with Digital Extremes.

## Code signing policy

Free code signing provided by SignPath.io, certificate by SignPath Foundation.

- Committers and reviewers: [@zjm960929](https://github.com/zjm960929)
- Approvers: [@zjm960929](https://github.com/zjm960929)
- Signing scope: official Windows x64 desktop installers and executables built from this repository.
- Build and approval: Windows desktop builds are produced by GitHub Actions on GitHub-hosted runners. Every release requires manual approval before its signing request is submitted. Only artifacts built from this repository are signed.
- Current status: Warframe Nexus is applying to SignPath Foundation. Windows releases remain unsigned until the application is approved.

## Privacy

Warframe Nexus does not require an account and does not include advertising. The hosted Render API records basic request statistics so the operator can monitor service load: source IP address, requested API path or static resource category, page/app version supplied with the request, timestamp, and count. It does not record request bodies, search text, or Warframe account data. These records are available only with the separately configured administrator bearer token, are kept on the server for up to 30 days by default (configurable), and may be reset when the service is redeployed because Render's default filesystem is temporary. Clients that do not send a version are counted as `unknown`. The data is used for operational monitoring and troubleshooting, not advertising.

Depending on the version used, the application contacts these public services to provide functionality:

- Render API for worldstate data and presorted Riven trade pages, with direct fallback to the official Digital Extremes/Tencent worldstate feeds and the official weekly Riven file
- GitHub Releases for automatic update checks

The local OCR implementation runs on the user's computer and does not upload screenshots. External links are opened in the system browser or mail client only after the user clicks them. No Warframe account information or screenshots are intentionally collected. As with any internet request, third-party service providers may receive standard request metadata such as IP addresses.

The web version stores language, theme, layout, to-do state, and data caches locally in the browser. The desktop version stores its preferences and caches in the Electron user-data directory.

## Development

### Repository structure

```text
warframe-nexus/
  server.mjs                 Static server + worldstate/weapon-store proxy
  render.yaml                Render Web Service blueprint
  src/official.mjs           Official fetch, parse, and request guard
  src/weekly-vault.mjs       Public WeeklyVaultBonusRewards parser
  src/vendor-rotation.mjs    Preferred vendor-rotation dataset fetch and validation
  src/wiki-weapon-stores.mjs Fallback Warframe Wiki weapon-store source
  src/weapon-store-service.mjs  Weapon-store expiry retries, fallback, and stale state
  public/
    index.html
    manifest.json            Installable web app manifest
    sw.js                    Shell/data service worker
    assets/css/styles.css
    assets/icons/            PWA icons
    js/
      app.js                 Startup, routing, theme, language, refresh
      normalize.js           Pure worldstate normalization
      clan-weekly-cache.js   Weekly Clan Rewards cache and update metadata
      localize.js            Official term localization
      i18n.js                UI copy and date/countdown formatting
      riven-weapons.js       Official Riven weapon index
      steel-path-incursions.js  Bundled Steel Path incursion schedule
      kim.js                 KIM search, conversation traversal, and simulator
      palette.js             Palette parsing, similarity scoring, and color helpers
      pages/                 Home, worldstate, arbitration, riven, glyphs, palette, KIM, drops, placeholder
    locales/                 en.json and zh-CN.json
    data/                    Terms, arbitration tables, glyph index, KIM dialogues, palettes, and drop index
  scripts/
    build-pages.mjs          Static Pages build
    build-standalone.mjs     Self-contained build
    build-drops.mjs          Official drop-table index build
    build-kim.mjs            Compact KIM dialogue dataset build
    build-palette.mjs        Palette and localized name dataset build
    build-arbitration-nodes.mjs
    build-terms.mjs
  docs/                      GitHub Pages output
  test/                      Node test suite
```

### Checks and tests

```bash
npm ci
npm test
```

The Node test suite covers normalization, deterministic bounty generation, arbitration selection, localization, bilingual copy consistency, term mappings, fissure ordering, Riven scanning, Riven calculations, Riven trade parsing, glyph data integrity, KIM search/simulation across every bundled conversation, palette similarity/data coverage, and drop-table data integrity/localization.

### Local build smoke test

```bash
npm run build:pages
```

Then serve `docs/` through a static server and verify the main routes.

## Release

The current release is **v1.3.5**.

1. Run `npm test`.
2. Run `npm run build:pages` (refresh static data with `npm run build:data` or the relevant build script when data changed).
3. Commit the source and generated artifacts.
4. Create an annotated tag matching `package.json`.
5. Push `main` and the tag.
6. Confirm the GitHub Pages workflow completed successfully.
7. Confirm the Windows desktop workflow produced the installer artifact. Attach the installer, `.blockmap`, and `latest.yml` to the published GitHub Release when shipping an Electron update.

## Contributing

Issues and pull requests are welcome. Keep changes focused, include tests for behavior changes, and keep user-facing strings in both `public/locales/en.json` and `public/locales/zh-CN.json`.

- Project: <https://github.com/zjm960929/warframe-nexus>
- Email: <zjm960929@outlook.com>

## License

Project code is licensed under the [MIT License](LICENSE). Third-party dependencies are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Warframe names, data, and assets belong to Digital Extremes.
