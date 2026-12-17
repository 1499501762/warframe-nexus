# Warframe 星际枢纽

一个简洁、双语、可自托管的 Warframe 实用工具站，集中提供待办事项、世界状态与赏金、仲裁时间表、浮印查询、掉落表、裂罅截图分析与全服裂罅交易数据。

[![Deploy Pages](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml/badge.svg)](https://github.com/zjm960929/warframe-nexus/actions/workflows/pages.yml)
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
- [开发](#开发)
- [发布](#发布)
- [贡献](#贡献)
- [许可证](#许可证)

## 功能

- **极简主页**：居中标题、社交链接与方形工具卡片，点击卡片进入对应页面。
- **待办事项**：集中展示每日、每周与限时任务及刷新倒计时，包括卡图拉斯特商店等每周限购内容；已完成与已隐藏状态保存在本地，新周期会自动恢复，隐藏项目可以随时查看并恢复。
- **世界状态**：世界时间与循环状态、每日与每周刷新倒计时、Darvo 每日特惠、虚空商人、午夜电波、仲裁、警报、入侵、活动、突击、执刑官猎杀、无尽回廊（普通战甲与钢铁灵化武器）、钢铁之路每周商店与每日侵袭、深层科研、时光科研、Sentient 异常，以及三个虚空裂缝模块。希图斯、福尔图娜、殁世幽都、扎里曼、解剖圣所、霍瓦尼亚和熔城七个赏金模块，展示本地化目标、敌人派系、任务类型、同伴与刷新倒计时；熔城模块包含终绽休息室、万生巢 90-BF、长者锈园三个据点。活动卡片仅显示活动名称、剩余时间和进度条。
- **国际服与国服**：世界状态标题旁的胶囊开关可切换国际服官方数据与国服腾讯数据，选择会保存在本地。
- **仲裁时间表**：当前与下一场仲裁、本地时区的按日分组表、1/3/7/30/90 天范围、任务类型与敌人派系筛选，以及行内任务类型/派系胶囊。
- **裂罅计算器**：按武器类型、裂罅 MOD 等级和属性数量查看普通与熔接属性的正面、负面区间，裂罅倾向固定为 1.20x；分析结果按实际选择的正面/负面属性计算。支持上传或粘贴游戏内裂罅 Mod 截图，通过浏览器本地 Tesseract OCR 识别武器、属性和数值，识别后可继续手动修改；OCR 需要 HTTP 页面以加载 Worker/WASM 资源，请使用 `npm start` 或部署后的站点。数据分析下方会同步显示当前设置对应的数值表；独立的 **查询属性数值** 模块可以检查任意等级和属性组合，不影响当前分析。新增 **裂罅交易数据** 视图，读取 DE 每周裂罅市场数据，支持搜索、武器类型、同伴武器归类、洗练状态与排序筛选，并显示样本热度及平均、中位、最低、最高白金价格。
- **浮印大全**：收录 1,724 枚官方浮印，支持按名称、兑换码或获取渠道搜索，按价格类型与渠道筛选，查看详情并复制兑换码；图片来自 Warframe 官方 Public Export 与游戏缓存。
- **掉落表**：收录 2,900 个物品，支持按中文或英文物品名搜索，查看所有已知来源、真实掉落率、稀有度以及 MOD / 资源掉落率；输入地点后会切换为以该地点为标题的掉落表，列出全部匹配物品、来源、掉落概率和中文稀有度。悬停真实掉落率可分别查看来源掉落率和物品掉落率。数据来自 DE 官方掉落表页面，名称使用游戏官方本地化表。
- **清晰的裂缝顺序**：普通裂缝、钢铁裂缝和虚空风暴都按古纪、前纪、中纪、后纪、安魂、全能排序。
- **双语界面**：中文与 English，语言偏好保存在本地；支持浅色、深色和跟随系统主题。
- **自定义布局**：在布局编辑器中拖动模块，或开启编辑后直接拖动页面中的真实模块；拖动时实时预览新位置，其它模块会动画让位。支持永久隐藏模块、逐模块显隐、已完成临时隐藏、内容刷新后自动恢复，以及取消隐藏已完成/取消隐藏所有/恢复默认按钮；顺序、宽度和隐藏状态都会保存在浏览器。每个模块支持自动、1/3、1/2、2/3、全宽，排列方式可切换紧凑或对齐。
- **响应式排列**：默认使用紧凑砌体布局自动补位，也可切换为按行对齐；平板最多两列。
- **可安装 PWA 与版本化数据缓存**：IndexedDB 保存术语表、仲裁时间表、掉落表和钢铁之路侵袭表的版本化副本。有缓存时页面立即显示，并在后台检查精简的 `versions.json` 清单；版本变化后在后台下载到 IndexedDB，并在保留滚动位置、筛选条件和焦点的情况下静默应用。Service Worker 缓存应用外壳和世界状态快照，并主动绕过版本化数据文件。检测到新 Service Worker 时显示常驻更新提示，可选择“立即更新”或“稍后”，不会突然刷新页面。

## 环境要求

- **Node.js 22.18 或更高版本**：用于本地服务器、构建和测试。
- 支持 ES Modules、`localStorage`、IndexedDB 与 Service Worker 的现代浏览器。
- 不需要 Warframe 账号、API 密钥或第三方世界状态服务。

## 安装

### 在线站点

打开 <https://zjm960929.github.io/warframe-nexus/>。

线上站点可以通过可用的 Render API 获取官方实时数据；API 不可用时，会回退到 Pages 构建时生成的静态快照。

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
3. 部署后测试 `/api/health` 与 `/api/worldstate?lang=zh`。

Render 免费 Web Service 闲置约 15 分钟后休眠，再次启动可能需要约一分钟。常开计算方案为 `0.5c-512mb`（旧称 `starter`），约为 **$7/月**。可选的 Blueprint 配置位于 `render.yaml`，使用 Singapore 区域和该方案 ID。

如果希望 GitHub Pages 使用 Render，请把仓库变量 `WF_NEXUS_API_BASE` 设置为 Render 服务根地址，然后重新运行 Pages 工作流。

### GitHub Pages

```bash
npm ci
npm test
npm run build:drops
npm run build:pages
npm run build:standalone
```

`build:drops` 刷新官方掉落表索引，`build:pages` 生成 `docs/` 静态站点，`build:standalone` 生成根目录的自包含 `test.html`。

如果 Pages 构建时官方 feed 不可用，构建脚本会复用仓库中已有的 `worldstate.json` 快照并继续。

可选仓库变量 `WF_NEXUS_API_BASE` 用于配置线上前端的外部 API。变量值应为服务根地址，不要带 `/api/worldstate`；未设置时 Pages 只使用静态快照。

## 使用

- 使用顶栏的 **主页**、**待办事项**、**世界状态**、**仲裁时间表**、**裂罅计算器**、**浮印大全** 和 **掉落表** 切换页面。
- 顶栏的语言和主题切换会保存在本地。
- 在 **裂罅计算器** 上传、拖入或粘贴截图，本地 OCR 会填入武器、属性和数值；分析按实际选择的正面/负面属性计算，独立属性表可查看其它等级与属性组合，不改变当前分析。切换到 **裂罅交易数据** 可查看每周全服市场快照。
- 在 **世界状态** 页点击 **自定义布局**，拖动列表或页面中的真实模块调整顺序，包括七个赏金模块；按住拖动时会实时预览新位置，其它模块会动画让位。每个模块可用宽度菜单调整宽度；拖动到屏幕上边缘或下边缘时会缓慢自动滚动。聚焦后可按 Alt + ↑/↓。倒计时每分钟更新，数据每 5 分钟自动刷新，点击 **刷新数据** 请求最新数据。
- 无尽回廊显示本周 3 个普通战甲和 5 把钢铁灵化武器，可打开完整轮换；钢铁之路显示 8 件每周商店轮换和每日 7 个侵袭任务。
- 虚空裂缝模块先按纪年排序，同纪年内再按剩余时间排序。
- 在 **仲裁时间表** 页切换日期范围，并按任务类型或敌人派系筛选；任务类型和派系胶囊与任务地点保持同一行。
- 在 **浮印大全** 中按名称、兑换码或渠道搜索，筛选后打开浮印详情，查看获取渠道并复制兑换码。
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
- 官方端点不返回 CORS 响应头，所以浏览器不直接请求官方 API。
- GitHub Pages 是静态托管，默认读取 `docs/data/worldstate.json`；配置外部 API 后优先请求外部 API。
- 仲裁时间表来自内置的每小时轮换 CSV 和生成的显示元数据，不请求第三方 API。
- `/api/worldstate` 使用可配置的 CORS 白名单；`fresh=1` 手动刷新带最小间隔、共享 in-flight 请求，并在上游失败时进入冷却。
- `region=global` 读取 DE 官方源，`region=cn` 读取腾讯国服源；Pages 构建会在上游可用时同时生成 `worldstate.json` 与 `worldstate-cn.json`。

## 安全与限制

- **只使用官方数据**：世界状态来自 Digital Extremes 的公开 feed，不使用第三方世界状态 API。
- **不访问账号**：项目不会索取 Warframe 账号、密码、令牌或游戏安装目录。
- **云厂商出口可能被拒绝**：GitHub Actions 和部分云平台会被官方端点返回 HTTP 403；部署后必须先测试 `/api/worldstate`。
- **Render 免费实例会休眠**：闲置后的首次请求可能较慢；前端在超时后会回退到静态快照，并在刷新按钮旁提示服务器正在启动。
- **静态快照会过期**：自包含文件和 Pages 回退数据都是构建时快照，不是实时数据。
- **仲裁数据是静态的**：内置的每小时轮换表在官方调整轮换时可能过期。
- **钢铁之路侵袭为内置静态数据**：每日 6 个侵袭任务来自本地生成的规划表，不请求第三方 API。
- **无担保**：这是非官方粉丝项目，与 Digital Extremes 无隶属关系。

## 开发

### 仓库结构

```text
warframe-nexus/
  server.mjs                 静态服务器 + 官方世界状态代理
  render.yaml                Render Web Service 蓝图
  src/official.mjs           官方数据获取、解析和请求拦截
  public/
    index.html
    manifest.json            可安装 Web App 清单
    sw.js                    Shell/数据 Service Worker
    assets/css/styles.css
    assets/icons/            PWA 图标
    js/
      app.js                 启动、路由、主题、语言、刷新
      normalize.js           世界状态纯函数归一化
      localize.js            官方术语本地化
      i18n.js                界面文案与日期/倒计时格式
      riven-weapons.js       裂罅武器官方索引
      steel-path-incursions.js  内置钢铁之路侵袭规划表
      pages/                 主页、世界状态、仲裁、裂罅、浮印、掉落表、占位页
    locales/                 en.json 与 zh-CN.json
    data/                    术语表、仲裁数据、浮印索引与掉落表索引
  scripts/
    build-pages.mjs          Pages 静态构建
    build-standalone.mjs     自包含单文件构建
    build-drops.mjs          官方掉落表索引构建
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

测试覆盖归一化、赏金确定性生成、仲裁选择、本地化、双语文案一致性、术语映射、虚空裂缝排序、裂罅截图识别、裂罅数值计算、裂罅交易解析、浮印数据完整性和掉落表数据/本地化完整性。

### 本地构建冒烟测试

```bash
npm run build:pages
```

然后通过静态服务器打开 `docs/index.html`，并验证主要路由。

## 发布

当前版本为 **v1.1.9**。

1. 运行 `npm test`。
2. 运行 `npm run build:pages`（数据有变化时先运行 `npm run build:data` 或对应构建脚本）。
3. 提交源码和构建产物。
4. 创建与 `package.json` 一致的注释标签。
5. 推送 `main` 与标签。
6. 确认 GitHub Pages 工作流成功完成。

## 贡献

欢迎提交 Issue 和 Pull Request。请保持改动聚焦，行为改动附带测试，并把用户可见文案同时写入 `public/locales/en.json` 与 `public/locales/zh-CN.json`。

- 项目主页：<https://github.com/zjm960929/warframe-nexus>
- 邮箱：<zjm960929@outlook.com>

## 许可证

项目代码采用 [MIT License](LICENSE)。第三方依赖见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。Warframe 的名称、数据和资产归 Digital Extremes 所有。
