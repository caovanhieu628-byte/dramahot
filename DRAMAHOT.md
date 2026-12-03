# DramaHOT — 短剧行业热点站

基于 **[AIHOT](https://github.com/KKKKhazix/AIHOT)** 开源框架改造的短剧行业热点站：自己找热点、自己写日报，把信源与精选标准全部换成短剧行业的内容。

覆盖短剧行业**全链条**读者：

| 角色 | 关心什么 | 站上对应栏目 |
|---|---|---|
| 平台 / 出品方 / 投资人 | 分账规则、投流、融资、出海、榜单 | 行业热点 |
| 制片 / 预算 / 选型 | 模型降价、会员档位、API 与积分单价、算力成本 | 平台与成本 |
| 导演 / 技术 / 工具党 | 视频 / 图像 / 音频 / 数字人模型更新 | 视频与生成模型 |
| 编剧 / 策划 / 内容 | 爆款成绩、题材迁移、榜单数据 | 爆款与拆解 |
| 编剧 / 策划（方法） | 剧本结构、钩子、节拍、人设、卡点 | 爆款与拆解 |
| 制作 / 后期 / 剪辑 | 分镜、一致性、口型配音、工作流、投放素材 | 制作与技巧 |

从**选题**（爆款拆解、题材趋势）→ **制作**（模型选型、降价、提示词、工作流）→ **分发**（平台政策、投流、出海），一站覆盖。

---

## 一、改造了什么（对照 AIHOT 开源框架）

按 `docs/customize.md` 的顺序，只改了 `site/` 与 `industry/` 两个文件夹，**引擎代码 `apps/`、`packages/` 未改**。

### `site/`（站点自己的东西）

| 文件 | 改动 |
|---|---|
| `site/site.ts` | 站名 `DramaHOT`、行业词“短剧”、首页标题与介绍、导航、日报/周报/月报文案、分享图文案、SEO 标题、反馈/关于页文案、MCP 前缀 `dramahot`、抓取标识 `DramaHOTBot/1.0` |
| `site/brand/Logo.tsx` | 字标换成“竖屏 + 播放键”的短剧图标 + 站名 |
| `site/changelog.json` | 上线公告 |
| `site/public/openapi-v1.json` | 接口说明里的行业定位改成短剧 |
| `site/models.ts`、`site/pages/*`、`site/public/robots.txt`、`manifest.webmanifest` | 沿用框架默认（`site.ts` 的占位符会替换进去） |

### `industry/`（行业知识）

| 文件 | 改动 |
|---|---|
| `industry/taxonomy.ts` | 6 个类别、标签词表、平台/出品方/模型方名录、身份词典全部重写 |
| `industry/topics.json` | 主题目录：平台与出品方、题材与品类、内容与制作三组 |
| `industry/sources.json` | 示范信源换成短剧相关的公开源 |
| `industry/selection.ts` | 入选门槛按短剧行业重设 |
| `industry/english.ts` | 所有类别、标签、主题的英文名 |
| `industry/wording.ts` | 读者文字里不用的词（夸张说法、夸大收益、排他性表述） |
| `industry/prompts/*` | 预筛、评分、写作、结构化、归组、翻译等提示词全部按短剧重写 |

---

## 二、六个类别

| key（网址用，上线后不改） | 名称 | 收什么 |
|---|---|---|
| `industry` | 行业 | 平台规则与分账、投流买量、融资并购、人事、诉讼、监管、出海、市场数据 |
| `platform` | 平台与成本 | 定价、会员档位、免费额度、API/积分单价、算力价、平台补贴与保底分成 |
| `models` | 模型 | 视频/图像/音频/数字人/漫剧管线模型的版本、能力、时长、分辨率、一致性、控镜 |
| `hits` | 爆款 | 作品成绩：播放、分账、榜单、下载、收入、回本 |
| `breakdown` | 拆解 | 剧本结构、节拍、钩子、人设、情绪曲线、付费卡点、题材与 IP 判断 |
| `craft` | 制作 | 提示词、运镜、角色一致性、分镜、口型配音、后期、工作流、成本实测 |

日报分节：**行业热点 / 平台与成本 / 视频与生成模型 / 爆款与拆解 / 制作与技巧**；「爆款」与「拆解」共用一节。

---

## 三、精选阈值（`industry/selection.ts`）

两次独立评分之和 ≥ 2×门槛才入选。

| 信源分级 | 门槛 | 说明 |
|---|---|---|
| T1（官方一手） | 60 | 平台/模型官方公告 |
| T1_5（官方账号、准官方创作者） | 66 | 头部制作方、官方人 |
| T2（媒体与个人） | 78 | 比 AI 行业更高，压住投流软文与营销号 |

信源类别可再抬高：`model_vendor`（模型/工具厂商）≥70、`platform`（平台官方）≥68。

> 这是**初始值**，请用你自己标注的 100–200 条样本跑 `node --env-file=.env scripts/eval-selection.ts --gold .data/gold.jsonl` 重新校准（见 `docs/selection.md`）。

---

## 四、示范信源（`industry/sources.json`）

首次启动时导入，均为**无需付费 key** 的公开 RSS：

- 中文科技/行业：36氪、钛媒体、雷峰网、IT之家
- 海外短视频/影视：Tubefilter、Variety、Deadline、The Verge · AI

**短剧行业的垂直一手信息**（红果/抖音/快手的政策公告、DataEye/新腕儿/骨朵/艺恩的榜单与数据、短剧自习室等公众号）大多在微信公众号或需登录的平台，需要你在后台自行接入：

- 公众号 → `mp_account`（需**极致了** key，按请求计费，有预算熔断）
- 没有 RSS 的网页列表 → `web_list`（配 CSS 选择器）
- 自己的抓取脚本 → `external` 推送（`POST /api/ingest/items`，需 `INGEST_TOKEN`）

---

## 五、分类与主题

- **24 个主题**（`/topics`）：12 个平台/出品方/模型方（红果、抖音、快手、字节/番茄、腾讯、ReelShort、DramaBox、阅文、可灵、即梦、海螺、Vidu）+ 7 个题材（霸总、复仇重生、家庭现实、古装玄幻、漫剧、女频银发、出海）+ 6 个内容/制作类型（爆款、拆解、模型发布、降价成本、制作技巧、政策监管、行业动态）。
- **标签词表**：15 个分类标签 + 23 个主题标签（题材/制作方向）+ 22 个实体标签。

---

## 六、你需要自己决定 / 补充的事

1. **信源清单**：接哪些公众号（需极致了 key）、哪些平台公告页、哪些投流/榜单数据方。
2. **精选标准校准**：拿 100–200 条你标过的资料跑 `eval-selection`，再调 `selection.ts` 门槛与 `prompts/selection-score.md`。
3. **条款与隐私说明**：`site/pages/terms.md`、`site/pages/privacy.md` 还是**模板**，上线前必须按你的运营主体改写，必要时请专业人士审阅。
4. **品牌**：`site/brand/` 里的图标（favicon、icon.png、apple-icon.png、logo.svg）仍是框架默认，建议换成自己的；报头字 `nameplates/` 可用 `node scripts/nameplates.ts` 重新生成。
5. **备案信息**：`site/site.ts` 的 `SITE.icp`、`SITE.psb` 填自己的备案号。
6. **域名**：部署时用环境变量 `SITE_URL` 设置（不在 `site.ts` 里）。

---

## 七、跑起来

### 方式 A：本机便携运行（无需 Docker，已在本机验证通过）

本机没有 Docker / Node 24 / PostgreSQL，也没有 WSL2，所以搭了一套**免安装便携环境**，全部放在工作区的 `.runtimes/` 里：

| 组件 | 位置 | 说明 |
|---|---|---|
| Node 24.23.0 | `.runtimes/node-v24.23.0-win-x64/` | 引擎要求 ≥24.22.1，系统的 Node 22 不够 |
| PostgreSQL 17.12 | `.runtimes/pg-extract/package/native/bin/` | 来自 npm 包 `@embedded-postgres/windows-x64`，解压即用 |
| 数据目录 | `.runtimes/pgdata/` | `initdb` 初始化，本地 trust 认证 |

**启动顺序**（三个进程要一直开着）：

```bash
# 0) 把便携 Node 放进 PATH（新开终端每次都要）
export PATH="/绝对路径/.runtimes/node-v24.23.0-win-x64:$PATH"

# 1) 数据库（前台常驻；关掉这个终端数据库就停）
.runtimes/pg-extract/package/native/bin/postgres.exe -D .runtimes/pgdata -p 5432 -h 127.0.0.1

# 2) 接口 3001
NODE_ENV=production node --env-file=.env apps/api/src/main.ts

# 3) 后台任务（采集、评分、归组、出刊）
NODE_ENV=production node --env-file=.env apps/worker/src/main.ts

# 4) 网页 3000（在 apps/web 目录下）
cd apps/web && NODE_ENV=production node --env-file=../../.env server.ts
```

`.env` 里本地非 Docker 需要这两行（`init-env.ts` 默认没写）：

```bash
DATABASE_URL=postgres://postgres@127.0.0.1:5432/dramahot
API_BASE_URL=http://127.0.0.1:3001
```

首次要跑：`node --env-file=.env scripts/migrate.ts`（107 个迁移）→ `node --env-file=.env scripts/seed.ts`（导入信源）。

> ⚠️ 这份精简版 PostgreSQL **只带服务端**（`postgres.exe`/`initdb`/`pg_ctl`），没有 `psql` 等客户端工具。引擎用 JS 的 `pg` 驱动连库，不受影响；但想手动查库得用 Node 或自己补客户端。
>
> ⚠️ 便携 PostgreSQL 启动后如果**随终端退出被杀**，说明进程被挂在了命令生命周期上——要让 `postgres.exe` 一直前台常驻（别用 `pg_ctl start` 让它转后台），或用 systemd/pm2 守护。

### 方式 B：Docker（上服务器推荐）

需要 Docker、Node.js 24、一个 OpenAI 兼容的模型 API Key。

```bash
node scripts/init-env.ts --llm-key <你的模型 API Key>
docker compose up -d --build
```

- 站点：http://localhost:3000 ｜ 后台：`/admin`（密码在 `.env` 的 `ADMIN_PASSWORD`）
- 详见仓库根目录 `README.md` 与 `docs/deploy.md`。

### 改完自查

```bash
npm run typecheck
DATABASE_URL=postgres://…/dramahot_test npm test     # 库名须以 _test 或 _ci 结尾
npm run build -w @aihot/web && npm run test:web
node scripts/smoke.ts --base http://localhost:3000
```

---

## 八、本次改造的验证情况

### 本机实际跑通（便携环境）

| 项目 | 结果 |
|---|---|
| `scripts/migrate.ts` | **107 个迁移全部成功** |
| `scripts/seed.ts` | 信源导入成功 |
| `scripts/build -w @aihot/web` | **构建成功** |
| API `GET /api/health` | `{"ok":true,"db":"ok"}` |
| Web 首页 | **200**，标题 `DramaHOT — 短剧行业热点 · 每日精选与日报` |
| 页面通检 | `/ /all /topics /about /hot /daily /agent /changelog /admin/login` **全部 200** |
| 主题目录 | **26 个**，三组（平台与出品方 / 题材与品类 / 内容与制作）全部就位 |
| 采集 | **143 篇文章**入库（7 个可用信源） |

### 采集时发现并修掉的真问题

跑一次采集就暴露了信源清单里的几个坏源，已处理：

- **36氪 `/feed` 已不再返回 RSS**（变成网页）→ 换成极客公园、爱范儿、量子位三个可达源。
- **Variety / Deadline / The Verge 在本机被拒**（`Blocked private address`）——本机网络把这三个域名解析到 `198.19.x.x` 保留地址（境外站点访问受限），引擎正确地把它们判为内网地址拦下。这**不是配置错误**：服务器部署时若在境外或配了 `EGRESS_PROXY_URL` 就能抓；本机已先禁用，避免持续失败。
- 结论：**短剧垂直内容几乎只在公众号里**（需极致了 key），综合科技媒体只能提供泛资讯。要内容贴合短剧，务必优先接公众号或 `web_list` 的平台公告页。

### 自动化测试

- `npm run typecheck`：**通过**（0 错误）
- `npm run test:standalone`：**313 通过 / 0 失败**（3 项 skip 是框架自带）
- `npm run test:web`：Playwright **浏览器级**测试，本机未安装浏览器，未跑完
- 需要 PostgreSQL 的 `npm test`：本机已有 Postgres，可跑；建议上线前补跑一次（会自建 `_test` 库）

### 测试样例的同步

`docs/customize.md` 要求：改了 `industry/taxonomy.ts` 后，把 `tests/` 里用示例行业分类、标签、公司（`ai-models`、“模型发布”、`Anthropic` 等）的地方换成新行业的对应项，测的规则本身不用改。本次已同步：

- **分类 key**：`ai-models→models`、`ai-products→platform`、`paper→breakdown`、`tip/opinion→craft`
- **分节名**：“模型发布/更新→视频与生成模型”、“产品发布/更新→平台与成本”
- **标签**：“评测/基准→榜单/数据”、“开源/仓库→工具/产品”、“产品更新→平台政策” 等
- **主体与主题**：`openai→hongguo`、`anthropic→kling`、`qwen→douyin`、`minimax→hailuo`、`meta→bytedance`、`nvidia→tencent` 等
- **`topics.test.ts`**：按新分类规则重写（公司主题靠 `entity:*` 与标题实体名、题材主题靠标签）
- **英文分节**：`english.test.ts` 的期望值改成 `Video & generation models` / `Platform & pricing`

仍保留框架示例词的地方（`mentions.standalone.test.ts` 的实体链接样例、`malformed-public-paths` 的任意路径样例、`zhipu`/`deepseek` 等 LLM 服务名）属于**通用机制测试**，与分类规则无关，保持不变。

⚠️ 另有一处**环境适配**：本机的 `npm` 会把 `zod@4.6.7` 提升到仓库根，而 `packages/backend`、`apps/api` 声明 `4.6.6`，造成两份 zod 的类型不兼容（`toJSONSchema` 签名冲突）。已在根 `package.json` 的 `overrides` 里统一到 `4.6.6`。若你在别的环境安装，能正常 `npm run typecheck` 也可以去掉这条 override。

---

*本站由 AIHOT 开源框架驱动；请勿使用 AIHOT 的名字与 Logo。*
