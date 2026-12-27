# Warframe 星际枢纽

一个简洁、双语、可自托管的 Warframe 实用工具站，集中提供待办事项、世界状态与赏金、仲裁时间表、浮印查询、即时通对话查询与模拟、调色盘匹配、掉落表、裂罅截图分析与全服裂罅交易数据。

[![Deploy Pages](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml/badge.svg)](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml)
[![Build Windows desktop](https://github.com/zjm960929/warframe-nexus/actions/workflows/windows-desktop.yml/badge.svg)](https://github.com/zjm960929/warframe-nexus/actions/workflows/windows-desktop.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D22.18-339933)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) | 中文

## 目录

- [功能](#功能)
- [环境要求](#环境要求)
- [安装](#安装)
- [使用](#使用)
- [工作原理](#工作原理)
- [安全与限制](#安全与限制)
- [代码签名政策](#代码签名政策)
- [隐私](#隐私)
- [开发](#开发)
- [发布](#发布)
- [贡献](#贡献)
- [许可证](#许可证)

## 功能

- **极简主页**：居中标题、社交链接与方形工具卡片，点击卡片进入对应页面。
- **待办事项**：集中展示每日、每周与限时任务及刷新倒计时，包括卡图拉斯特商店等每周限购内容；已完成与已隐藏状态保存在本地，新周期会自动恢复，隐藏项目可以随时查看并恢复。完成待办事项时会同时暂时完成对应的世界状态模块，完成世界状态模块也会同步完成对应待办；一个模块对应多个待办时，需要全部完成才会隐藏该模块。
- **世界状态**：世界时间与循环状态、每日与每周刷新倒计时、Darvo 每日特惠、虚空商人、午夜电波、仲裁、警报、入侵、活动、突击、执刑官猎杀、每周氏族奖励（本周与下周的资源加成星球及奖励档位，按周缓存至下次重置并显示更新时间）、无尽回廊（普通战甲与钢铁灵化武器）、钢铁之路每周商店与每日侵袭、深层科研、时光科研、Sentient 异常，以及三个虚空裂缝模块。希图斯、福尔图娜、殁世幽都、扎里曼、解剖圣所、霍瓦尼亚和熔城七个赏金模块，展示本地化目标、敌人派系、任务类型、同伴与刷新倒计时；熔城模块包含终绽休息室、万生巢 90-BF、长者锈园三个据点。活动卡片仅显示活动名称、剩余时间和进度条。信条武器与终幕武器模块显示 Ergo Glast 与 Eleanor 当前出售的武器、彩色元素图标、本地化武器与元素名称、附加元素数值，以及按本地时间计算的四天刷新倒计时。API 可用时，`/api/weapon-stores` 优先读取本项目的公开 vendor-rotation 数据集。若轮换数据已过期，服务端会在过期后 1 分钟首次获取，之后每隔 90 秒最多再重试 3 次，仍不可用则回退到 Warframe Wiki 数据源（首选源请求失败会立即回退）。轮换数据过期且仍在重试时，模块会显式标注“数据源已过期”；回退源也无法确认数据已更新时标记继续保留，直到收到有效的新轮换数据才清除。有效响应会在浏览器中缓存到最早一个商店的轮换重置时间，因此刷新页面、切换路由或轮询世界状态时会复用未变化的商店数据，不再重复请求；已过期或无效的响应不会写入缓存。内置快照是最终回退。
- **国际服与国服**：世界状态标题旁的胶囊开关可切换国际服官方数据与国服腾讯数据，选择会保存在本地。
- **仲裁时间表**：当前与下一场仲裁、本地时区的按日分组表、1/3/7/30/90 天范围、任务类型与敌人派系筛选，以及行内任务类型/派系胶囊。
- **裂罅计算器**：按武器类型、裂罅 MOD 等级和属性数量查看普通与熔接属性的正面、负面区间，裂罅倾向固定为 1.20x；分析结果按实际选择的正面/负面属性计算。支持上传或粘贴游戏内裂罅 Mod 截图，通过浏览器本地 Tesseract OCR 识别武器、属性和数值，识别后可继续手动修改；OCR 需要 HTTP 页面以加载 Worker/WASM 资源，请使用 `npm start` 或部署后的站点。数据分析下方会同步显示当前设置对应的数值表；独立的 **查询属性数值** 模块可以检查任意等级和属性组合，不影响当前分析。新增 **裂罅交易数据** 视图，读取 DE 每周裂罅市场数据，支持搜索、武器类型、同伴武器归类、洗练状态与排序筛选，并显示样本热度及平均、中位、最低、最高白金价格。没有搜索或筛选时按预排编号请求服务端预排的前 100 条；启用搜索或武器类型/循环状态筛选后只加载一次完整数据并在本地重排，后续操作复用该副本。API 不可用时回退到官方每周数据文件。
- **浮印大全**：收录 1,724 枚官方浮印，支持按名称、兑换码或获取渠道搜索，按价格类型与渠道筛选，查看详情并复制兑换码；图片来自 Warframe 官方 Public Export 与游戏缓存。
- **即时通（KIM）**：内置 14 位联系人、498 段对话的 KIM 对话数据，可按中文或英文原文搜索，并按对话归组显示说话者与匹配消息。对话模拟器按原始选项与条件分支推进，在对应消息旁显示好感度变化并统计本次累计值，可重新开始或切换联系人与对话。流程图在浏览器中根据内置节点、连线与坐标即时生成，使用同一份官方本地化文本，支持鼠标与触屏拖拽平移、滑块缩放和左右箭头步进缩放；不保存静态 SVG 文件。对话文本从 Warframe 官方本地化 TSV 构建，并与对话图一起内置。
- **调色盘**：收录 89 个 Warframe 官方调色盘（含 16 个旧版变体），共 7,961 个色块，显示官方中英文名称以及通过 ee-assets-export 从游戏缓存提取的官方图标。可输入或选择目标颜色，比较每个色块的相似度，查看当前调色盘最接近的颜色与跨调色盘的相似色排行榜；点击任意色块可把它设为新的目标颜色。调色盘数据和颜色相似度公式来自 browse.wf 的公开导出，均内置在项目中。
- **掉落表**：收录 2,900 个物品，支持按中文或英文物品名搜索，查看所有已知来源、真实掉落率、稀有度以及 MOD / 资源掉落率；输入地点后会切换为以该地点为标题的掉落表，列出全部匹配物品、来源、掉落概率和中文稀有度；同时匹配到物品名和地点时可通过结果类型切换选择。悬停真实掉落率可分别查看来源掉落率和物品掉落率。数据来自 DE 官方掉落表页面，名称使用游戏官方本地化表。
- **清晰的裂缝顺序**：普通裂缝、钢铁裂缝和虚空风暴都按古纪、前纪、中纪、后纪、安魂、全能排序。
- **双语界面**：中文与 English，语言偏好保存在本地；支持浅色、深色和跟随系统主题。
- **自定义布局**：在布局编辑器中拖动模块，或开启编辑后直接拖动页面中的真实模块；拖动时实时预览新位置，其它模块会动画让位。支持永久隐藏模块、逐模块显隐、已完成临时隐藏、内容刷新后自动恢复，以及取消隐藏已完成/取消隐藏所有/恢复默认按钮；顺序、宽度和隐藏状态都会保存在浏览器。每个模块支持自动、1/3、1/2、2/3、全宽，排列方式可切换紧凑或对齐。
- **响应式排列**：默认使用紧凑砌体布局自动补位，也可切换为按行对齐；平板最多两列。
- **可安装 PWA 与版本化数据缓存**：IndexedDB 保存术语表、仲裁时间表、掉落表、即时通对话、调色盘和钢铁之路侵袭表的版本化副本。有缓存时页面立即显示，并在后台检查精简的 `versions.json` 清单；版本变化后在后台下载到 IndexedDB，并在保留滚动位置、筛选条件和焦点的情况下静默应用。Service Worker 缓存应用外壳和世界状态快照，并主动绕过版本化数据文件。检测到新 Service Worker 时显示常驻更新提示，可选择“立即更新”或“稍后”，不会突然刷新页面。

## 环境要求

- **Node.js 22.18 或更高版本**：用于本地服务器、构建和测试。
- 支持 ES Modules、`localStorage`、IndexedDB 与 Service Worker 的现代浏览器。
- 不需要 Warframe 账号、API 密钥或第三方世界状态服务。

## 安装

### 在线站点

打开 <https://zjm960929.github.io/warframe-nexus/>。

线上站点可以通过可用的 Render API 获取官方实时数据。首次进入世界状态或待办页面时，如果最新静态快照不超过五分钟，会先显示该快照，再在后台刷新实时 API。实时 API 请求使用 8 秒超时，静态数据请求仍保留 25 秒超时；API 不可用时继续显示通过时效校验的静态快照，过期的快照会被丢弃，页面改为显示加载中或不可用状态。

### Windows 桌面版

从 [GitHub Releases](https://github.com/zjm960929/warframe-nexus/releases) 下载 Windows x64 安装包。安装包面向 Windows 10 与 Windows 11 x64。

### 本地 Node 服务器

```bash
npm ci
npm start
```

打开 <http://127.0.0.1:4173>。服务器按需读取 Digital Extremes 官方 feed，并缓存解析结果 30 秒。

可用环境变量：

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `PORT` | `4173` | HTTP 端口 |
| `HOST` | `127.0.0.1` | 监听地址；托管服务使用 `0.0.0.0` |
| `HTTPS_PROXY` / `HTTP_PROXY` | 空 | 请求官方 feed 时使用的代理 |
| `NODE_USE_ENV_PROXY` | 空 | 设为 `1` 时让 Node 使用上述代理变量 |
| `WF_FRESH_MIN_INTERVAL_MS` | `5000` | 手动 `fresh=1` 刷新的最小间隔 |
| `WF_ALLOWED_ORIGINS` | Pages、Render 和本地来源 | 逗号分隔的 CORS 白名单 |
| `WF_NEXUS_STATS_TOKEN` | 空 | `/api/stats` 的 Bearer 令牌；为空时统计接口关闭 |
| `WF_NEXUS_STATS_FILE` | `.data/request-stats.json` | 请求统计快照路径；设为 `off` 可关闭持久化 |
| `WF_NEXUS_STATS_RETENTION_DAYS` | `30` | 聚合请求统计保留的 UTC 天数 |
| `WF_NEXUS_STATS_FLUSH_MS` | `5000` | 写入统计快照前的防抖间隔 |

服务器按 UTC 日期聚合请求的来源 IP、请求目标与页面／应用版本。对于 API 请求，版本来自 `v` 查询参数；静态数据文件的 `v` 是内容哈希，不会被当作应用版本。使用 `Authorization: Bearer <WF_NEXUS_STATS_TOKEN>` 请求 `GET /api/stats`，可获得 JSON 汇总（`byDate`、`byApi`、`byVersion`、`byIp`）以及每个组合的 `count`／`lastSeenAt`。`apiRequests` 与 `byApi` 只统计 `/api/*`；`byResource` 还会把静态应用流量（`web:*`）和 Render 内部健康检查（`system:health`）分桶，便于与 Render 的请求图对照。可选过滤参数为 `date=YYYY-MM-DD`、`api=/api/worldstate`（也接受 `api=web:js` 这样的资源桶）、`version=1.3.5`、`ip=...` 与 `limit=1..5000`。统计接口自身的请求不计入统计。未发送版本的客户端记为 `unknown`。快照保存在服务器文件系统；Render 默认文件系统是临时的，重新部署可能重置统计。

示例：

```powershell
$headers = @{ Authorization = "Bearer $env:WF_NEXUS_STATS_TOKEN" }
Invoke-RestMethod -Uri 'http://127.0.0.1:4173/api/stats?date=2026-12-27' -Headers $headers
```

使用本地代理的示例：

```powershell
$env:HTTPS_PROXY = 'http://127.0.0.1:7897'
$env:NODE_USE_ENV_PROXY = '1'
npm start
```

开发模式：

```bash
npm run dev
```

### Render

仓库包含 [`render.yaml`](render.yaml)，可把现有 Node 服务器部署为 Render Web Service。当前线上使用的是手动创建的 Singapore 服务：`https://warframe-nexus-zjm.onrender.com`。

1. 注册 Render 并连接本仓库。
2. 手动创建 Web Service：
   - Region：Singapore
   - Build Command：`npm ci`
   - Start Command：`npm start`
   - Health Check Path：`/api/health`
   - 环境变量：`HOST=0.0.0.0`
   - 环境变量：`NODE_VERSION=22`
   - 环境变量：`WF_NEXUS_STATS_TOKEN=<设置一个足够长的随机密钥>`（读取 `/api/stats` 时必需）
3. 部署后测试 `/api/health` 与 `/api/worldstate?lang=zh`。

Render 免费 Web Service 闲置约 15 分钟后休眠，再次启动可能需要约一分钟。常开计算方案为 `0.5c-512mb`（旧称 `starter`），约为 **$7/月**。可选的 Blueprint 配置位于 `render.yaml`，使用 Singapore 区域和该方案 ID。

如果希望 GitHub Pages 使用 Render，请把仓库变量 `WF_NEXUS_API_BASE` 设置为 Render 服务根地址，然后重新运行 Pages 工作流。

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

`build:drops` 刷新官方掉落表索引，`build:kim` 从缓存的 browse.wf 对话图导出与官方本地化 TSV 重建紧凑的 KIM 对话数据表、写入内容版本并更新 `versions.json`，`build:palette` 从缓存的 browse.wf ExportFlavour 导出与官方本地化 TSV 重建调色盘数据表，`build:pages` 生成 `docs/` 静态站点、打包并压缩 `app.js`、将生成的调色盘图标缩放并转换为 128px WebP、压缩生成的 CSS/JSON 输出并写入静态世界状态快照，`build:standalone` 生成根目录的自包含 `test.html`。

如果 Pages 构建时官方 feed 不可用，构建脚本会复用仓库中已有的 `worldstate.json` 快照并继续。

可选仓库变量 `WF_NEXUS_API_BASE` 用于配置线上前端的外部 API。变量值应为服务根地址，不要带 `/api/worldstate`；未设置时 Pages 只使用静态快照。

### Electron 桌面版

```bash
npm ci
npm run build:pages
npm run desktop:start   # 可选：本地调试启动
npm run desktop:pack    # 仅发布准备：生成 dist-electron 下的未打包目录
npm run desktop:build   # 仅发布准备：生成 Windows x64 NSIS 安装包
```

日常开发与测试以网页版为准：运行 `npm test`、`npm run build:pages` 和 `npm run build:standalone`，然后在浏览器中验证 `test.html` 或 `docs/`。日常不需要构建 Electron 测试安装包；仅在用户准备发布新版本时，才构建 Electron 版安装包用于发布。

`desktop:pack` 和 `desktop:build` 会先执行 `desktop:prepare`，把构建好的站点复制到 `.cache/electron-docs`，并在打包前移除桌面端不需要的浏览器端产物，再以 `docs/` 路径放进 `app.asar`。精简副本不包含未使用的 JS 源模块、构建输入数据表、Web 清单和 Service Worker，但保留运行时数据与 OCR 资源。同一步还会生成 `warframe-worldstate-data` 的仅英文副本，从该副本移除 13 个非英语语言目录，不会修改仓库中的包或原始 `node_modules`。桌面包只保留 `zh-CN` 和 `en-US` 两个 Electron 语言包；`tesseract.js` 是开发依赖，因此其 npm 依赖树不会进入安装包，渲染端使用 `docs/assets/ocr/` 中预构建的 OCR 资源。`desktop:pack` 和 `desktop:build` 最后会运行 `desktop:verify` 检查产物中裁掉的条目确实不存在。`desktop:start` 仍使用本地 `docs/` 目录进行调试。

Electron 版本通过本地 `wfnexus://app/` 协议加载随包附带的 `docs/` 站点。术语表、掉落表、浮印与图片、KIM 对话数据、调色盘数据、钢铁之路侵袭、仲裁时间表、静态世界状态快照和本地 OCR 资源都保存在安装包内。渲染进程的 HTTP(S) 请求会被拦截；`http`、`https` 和 `mailto` 外部链接会通过 `shell.openExternal` 交给系统默认浏览器或邮件客户端打开。

世界状态由 Electron 主进程先请求 Render；Render 失败、超时或返回无效数据时，主进程直接请求 DE 或腾讯官方源并在本地解析。两条路都失败时，只有仍在五分钟时效窗口内的内置静态快照会继续显示，否则页面显示加载中或不可用状态。Render 请求默认超时为 8 秒，可通过 `WF_NEXUS_DESKTOP_RENDER_TIMEOUT_MS` 调整。实时请求尚未完成时，渲染进程可以先显示仍在有效期内的内置静态快照。

信条/终幕武器商店数据同样先请求 Render；请求失败、超时或返回无效数据时，主进程回退到服务端同款的本地 vendor-rotation/Warframe Wiki 解析逻辑，最后再回退到内置快照。裂罅交易的预排页由主进程按预排编号向 Render 请求；Render 不可用时，渲染进程回退到主进程通过 IPC 读取的官方每周裂罅完整数据并在本地排序；该文件不打进安装包。

打包版使用 `electron-updater` 的 GitHub Releases 更新源。应用启动一小段时间后检查更新，之后每六小时检查一次；有更新时在后台下载，下载完成后弹出原生重启提示。选择“稍后”时，更新会在退出应用时安装。已发现更新但下载失败时，会弹出单独的提示，建议加入 QQ 群 `1140291527` 下载更新包，并提供一键复制群号按钮。离线或没有更新时检查保持静默。

发布 Electron 更新时，需要创建一个已发布的（非草稿）GitHub Release，tag 的语义版本必须高于已安装版本，并同时上传三个附件：`Warframe-Nexus-<version>-x64.exe` 安装包、对应的 `.blockmap` 和 `latest.yml`。`npm run desktop:build` 使用 `--publish never`，本地构建不会创建 GitHub Release。构建产物中的 `resources/app-update.yml` 指向 `zjm960929/warframe-nexus`。

[Windows 桌面工作流](.github/workflows/windows-desktop.yml) 会构建未签名安装包、`.blockmap` 和 `latest.yml`，并作为 GitHub Actions artifact 上传。该工作流在 GitHub-hosted Windows runner 上运行，可由手动触发或 `v*` tag 触发。SignPath Foundation 申请获批后，签名步骤会加入这个工作流。

在 Windows 上，如果 OneDrive 目录中的二进制或安装包无法启动，请给 `electron-builder` 传入 `--config.directories.output=<不在 OneDrive 的目录>`。

## 使用

- 使用顶栏的 **主页**、**待办事项**、**世界状态**、**仲裁时间表**、**裂罅计算器**、**掉落表**、**浮印大全**、**调色盘** 和 **即时通** 切换页面。
- 顶栏的语言和主题切换会保存在本地。
- 在 **裂罅计算器** 上传、拖入或粘贴截图，本地 OCR 会填入武器、属性和数值；分析按实际选择的正面/负面属性计算，独立属性表可查看其它等级与属性组合，不改变当前分析。切换到 **裂罅交易数据** 可查看每周全服市场快照。
- 在 **世界状态** 页点击 **自定义布局**，拖动列表或页面中的真实模块调整顺序，包括七个赏金模块；按住拖动时会实时预览新位置，其它模块会动画让位。每个模块可用宽度菜单调整宽度；拖动到屏幕上边缘或下边缘时会缓慢自动滚动。聚焦后可按 Alt + ↑/↓。倒计时每分钟更新，数据每 5 分钟自动刷新，点击 **刷新数据** 请求最新数据。
- 无尽回廊显示本周 3 个普通战甲和 5 把钢铁灵化武器，可打开完整轮换；钢铁之路显示 8 件每周商店轮换和每日 7 个侵袭任务。
- 虚空裂缝模块先按纪年排序，同纪年内再按剩余时间排序。
- 在 **仲裁时间表** 页切换日期范围，并按任务类型或敌人派系筛选；任务类型和派系胶囊与任务地点保持同一行。
- 在 **浮印大全** 中按名称、兑换码或渠道搜索，筛选后打开浮印详情，查看获取渠道并复制兑换码。
- 在 **调色盘** 中输入 HEX 颜色、使用浏览器拾色器或点击色块来设定目标颜色；调色盘列表会按最高相似度重新排序，当前调色盘高亮最接近的色块，并显示跨调色盘的前 8 个相似色。可按中文或英文名称搜索，并开关旧版变体。
- 在 **即时通** 中可按中文或英文消息原文搜索，再选择 **查看流程图** 打开本地即时生成的交互式流程图（支持鼠标与触屏拖拽平移、滑块缩放和左右箭头步进缩放），或选择 **对话模拟** 重放该对话。模拟器可选择联系人与对话，以聊天气泡展示回复和好感度变化，并通过分支按钮继续，直到抵达结局。
- 在 **掉落表** 中按中文或英文物品名搜索会显示来源卡片；输入地点后会切换为以该地点为标题的掉落表，列出全部匹配物品、来源、掉落概率和中文稀有度。悬停概率可分别查看来源掉落率与物品掉落率。

## 工作原理

```text
api.warframe.com/cdn/worldState.php
              │
              ├── 本地 Node 服务器 ──► /api/worldstate ──► 浏览器
              │
              └── Render Web Service ──► /api/worldstate ──► GitHub Pages
```

- 官方 feed 使用 [`warframe-worldstate-parser`](https://github.com/WFCD/warframe-worldstate-parser) 解析。解析期间，`src/official.mjs` 会拦截所有非官方请求，因此不会使用社区赏金掉落表。
- 世界状态接口不返回 CORS 响应头，所以浏览器不直接请求官方世界状态 API。
- GitHub Pages 是静态托管，默认读取 `docs/data/worldstate.json`；配置外部 API 后优先请求外部 API。
- 仲裁时间表来自内置的每小时轮换 CSV 和生成的显示元数据，不请求第三方 API。
- `/api/worldstate` 使用可配置的 CORS 白名单；`fresh=1` 手动刷新带最小间隔、共享 in-flight 请求，并在上游失败时进入冷却。
- 信条/终幕武器模块使用 `/api/weapon-stores`。服务端优先使用公开的 vendor-rotation 数据集，按过期重试计划刷新，并回退到 Warframe Wiki 的 `Tenet_Weapons` 和 `Coda_Weapons` 页面；仍无法确认更新时会标注数据源过期。客户端把有效响应保存在本地存储中直到最早的轮换时间，只在没有有效缓存时才重新请求该接口。
- 裂罅交易数据使用 `/api/riven-trade`。服务端把解析后的每周数据缓存六小时，预计算所有排序方案，并按 `preset=<编号>&lang=<zh|en>&offset=<n>` 最多返回 100 条；没有搜索或筛选时客户端请求这些预排页，启用搜索或武器类型/循环状态筛选后只执行一次 `full=1` 完整请求，再在本地排序和复用。Electron 主进程向 Render 请求同样的预排页，失败时通过 IPC 回退到官方完整文件。
- `region=global` 读取 DE 官方源，`region=cn` 读取腾讯国服源；Pages 构建会在上游可用时同时生成 `worldstate.json` 与 `worldstate-cn.json`。

## 安全与限制

- **只使用官方数据**：世界状态来自 Digital Extremes 的公开 feed，不使用第三方世界状态 API。
- **不访问账号**：项目不会索取 Warframe 账号、密码、令牌或游戏安装目录。
- **云厂商出口可能被拒绝**：GitHub Actions 和部分云平台会被官方端点返回 HTTP 403；部署后必须先测试 `/api/worldstate`。
- **Render 免费实例会休眠**：闲置后的首次请求可能较慢；首次会先显示仍在有效期内的静态快照，如果 8 秒内实时 API 请求失败，则继续显示该快照并在刷新按钮旁提示服务器正在启动。
- **静态快照会过期**：自包含文件和 Pages 回退数据都是构建时快照，不是实时数据；超过五分钟的快照会被丢弃，不会作为当前世界状态显示。
- **仲裁数据是静态的**：内置的每小时轮换表在官方调整轮换时可能过期。
- **钢铁之路侵袭为内置静态数据**：每日 6 个侵袭任务来自本地生成的规划表，不请求第三方 API。
- **无担保**：这是非官方粉丝项目，与 Digital Extremes 无隶属关系。

## 代码签名政策

Windows 版本由 SignPath.io 提供免费代码签名，证书由 SignPath Foundation 提供。

- 提交者与审核者：[@zjm960929](https://github.com/zjm960929)
- 批准者：[@zjm960929](https://github.com/zjm960929)
- 签名范围：由本仓库构建的官方 Windows x64 桌面安装包和可执行文件。
- 构建与审批：Windows 桌面版本由 GitHub-hosted runner 上的 GitHub Actions 构建。每次发布在提交签名请求前都需要人工批准。只有本仓库构建的产物才会被签名。
- 当前状态：Warframe Nexus 正在向 SignPath Foundation 提交申请；申请获批前，Windows 版本仍未签名。

## 隐私

Warframe Nexus 不需要账号，也不包含广告。托管在 Render 的 API 会记录基础请求统计，以便运营者监控服务负载：来源 IP 地址、请求的 API 路径或静态资源类别、随请求发送的页面／应用版本、时间和计数。不记录请求正文、搜索文本或 Warframe 账号数据。这些记录只能使用另行配置的管理员 Bearer 令牌读取，默认在服务器上保留最多 30 天（可配置）；由于 Render 默认文件系统是临时的，重新部署后统计可能被重置。未发送版本的客户端记为 `unknown`。这些数据仅用于运行监控和故障排查，不用于广告。

根据所使用的版本，应用会为了实现功能联系以下公共服务：

- Render API：获取世界状态数据和裂罅交易预排页；不可用时直接回退到 Digital Extremes/腾讯官方世界状态源和官方每周裂罅文件
- GitHub Releases：检查自动更新

本地 OCR 在用户电脑上运行，不会上传截图。外部链接只有在用户点击后才会通过系统浏览器或邮件客户端打开。项目不会主动收集 Warframe 账号信息或截图。与其他任何互联网请求一样，第三方服务提供商可能收到 IP 地址等标准请求元数据。

网页版会把语言、主题、布局、待办状态和数据缓存保存在浏览器本地；桌面版把偏好和缓存保存在 Electron 用户数据目录。

## 开发

### 仓库结构

```text
warframe-nexus/
  server.mjs                 静态服务器 + 世界状态/武器商店代理
  render.yaml                Render Web Service 蓝图
  src/official.mjs           官方数据获取、解析和请求拦截
  src/weekly-vault.mjs       公开 WeeklyVaultBonusRewards 解析器
  src/vendor-rotation.mjs    优先的 vendor-rotation 数据集获取与校验
  src/wiki-weapon-stores.mjs Warframe Wiki 原始武器商店源
  src/weapon-store-service.mjs  武器商店过期重试、回退与过期状态
  public/
    index.html
    manifest.json            可安装 Web App 清单
    sw.js                    Shell/数据 Service Worker
    assets/css/styles.css
    assets/icons/            PWA 图标
    js/
      app.js                 启动、路由、主题、语言、刷新
      normalize.js           世界状态纯函数归一化
      clan-weekly-cache.js   每周氏族奖励缓存与更新时间
      localize.js            官方术语本地化
      i18n.js                界面文案与日期/倒计时格式
      riven-weapons.js       裂罅武器官方索引
      steel-path-incursions.js  内置钢铁之路侵袭规划表
      kim.js                 KIM 搜索、对话遍历与模拟器
      palette.js             调色盘解析、相似度计算与颜色辅助函数
      pages/                 主页、世界状态、仲裁、裂罅、浮印、调色盘、即时通、掉落表、占位页
    locales/                 en.json 与 zh-CN.json
    data/                    术语表、仲裁数据、浮印索引、即时通对话数据、调色盘数据与掉落表索引
  scripts/
    build-pages.mjs          Pages 静态构建
    build-standalone.mjs     自包含单文件构建
    build-drops.mjs          官方掉落表索引构建
    build-kim.mjs            紧凑 KIM 对话数据表构建
    build-palette.mjs        调色盘与本地化名称数据表构建
    build-arbitration-nodes.mjs
    build-terms.mjs
  docs/                      GitHub Pages 构建产物
  test/                      Node 测试
```

### 检查与测试

```bash
npm ci
npm test
```

测试覆盖归一化、赏金确定性生成、仲裁选择、本地化、双语文案一致性、术语映射、虚空裂缝排序、裂罅截图识别、裂罅数值计算、裂罅交易解析、浮印数据完整性、全部内置 KIM 对话的搜索与模拟、调色盘相似度与数据覆盖，以及掉落表数据/本地化完整性。

### 本地构建冒烟测试

```bash
npm run build:pages
```

然后通过静态服务器打开 `docs/index.html`，并验证主要路由。

## 发布

当前版本为 **v1.3.5**。

1. 运行 `npm test`。
2. 运行 `npm run build:pages`（数据有变化时先运行 `npm run build:data` 或对应构建脚本）。
3. 提交源码和构建产物。
4. 创建与 `package.json` 一致的注释标签。
5. 推送 `main` 与标签。
6. 确认 GitHub Pages 工作流成功完成。
7. 确认 Windows 桌面工作流已生成安装包产物。发布 Electron 更新时，把安装包、`.blockmap` 和 `latest.yml` 一起附加到已发布的 GitHub Release。

## 贡献

欢迎提交 Issue 和 Pull Request。请保持改动聚焦，行为改动附带测试，并把用户可见文案同时写入 `public/locales/en.json` 与 `public/locales/zh-CN.json`。

- 项目主页：<https://github.com/zjm960929/warframe-nexus>
- 邮箱：<zjm960929@outlook.com>

## 许可证

项目代码采用 [MIT License](LICENSE)。第三方依赖见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。Warframe 的名称、数据和资产归 Digital Extremes 所有。
