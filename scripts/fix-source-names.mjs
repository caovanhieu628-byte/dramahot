/**
 * 把信源的展示名（sources.name）从内部 ID 改成规范中文名。
 *
 * 为什么需要：ingest 接口创建信源时，如果没传 sourceName，name 会退化成 sourceId
 * （如 "bing-duanju"）。而前端有十几处直接渲染 source.name，于是页面上就出现了
 * "bing-duanju-policy" 这类内部标识。
 *
 * 命名原则：
 *   1. 说清「这是哪家媒体的内容」，而不是「我们怎么抓的」。用户不需要知道采集方式。
 *      所以 bing-*（扫描全网媒体报道）统一标成「全网媒体」，kr36-* 标成「36氪」，
 *      jina-* 标成站名本身。
 *   2. 有明确出处的，直接写媒体名（DataEye 研究院、云合数据、短剧自习室）。
 *   3. 保留必要的区分后缀，让人一眼看出这个源收的是哪一类内容（如「短剧政策」）。
 *
 * 只改 name，不动 id、kind、config 或任何逻辑——id 是采集与去重的键，改了会断链。
 * 用法：node --env-file=.env scripts/fix-source-names.mjs [--dry]
 */
import { Client } from "pg";

const DRY = process.argv.includes("--dry");

/** id → 规范展示名。按类别分组，便于复核。 */
const NAMES = {
  // ── 全网媒体扫描（同一套采集，按主题分开，让读者知道这条为什么被收进来）──
  "bing-duanju": "全网媒体 · 短剧",
  "bing-ai-duanju": "全网媒体 · AI 短剧",
  "bing-video-model": "全网媒体 · 视频大模型",
  "bing-duanju-policy": "全网媒体 · 短剧政策与监管",
  "bing-duanju-overseas": "全网媒体 · 短剧出海",
  "bing-duanju-platform": "全网媒体 · 平台与红果",
  "bing-duanju-cost": "全网媒体 · 成本与投流",
  "bing-duanju-actor": "全网媒体 · 从业者生态",

  // ── 垂直媒体的同步稿（官网抓不到，媒体名保留）──
  "bing-xinwaner": "新腕儿",
  "bing-yuleziben": "娱乐资本论",
  "bing-guduo": "骨朵网络影视",
  "bing-bianjubang": "编剧帮",
  "bing-dataeye-rank": "DataEye 榜单（媒体转载）",
  "bing-endata": "艺恩数据（媒体转载）",

  // ── 36氪（站内检索，按主题分开）──
  "kr36-duanju": "36氪 · 短剧",
  "kr36-ai-duanju": "36氪 · AI 短剧",
  "kr36-manju": "36氪 · 漫剧",
  "kr36-dataeye": "36氪 · DataEye 榜单",
  "kr36-yunhe": "36氪 · 云合数据",
  "kr36-overseas": "36氪 · 短剧出海",
  "kr36-endata": "36氪 · 艺恩数据",

  // ── 垂直内容站 ──
  "jina-duanju007": "短剧自习室",
  "jina-duanju007-policy": "短剧自习室 · 政策库",

  // ── 数据机构 ──
  "dataeye-reports": "DataEye 研究院 · 数据报告",
  "enlightent-reports": "云合数据 · 报告洞察",

  // ── 官方一手（原本已有规范名，这里列出以便统一复核）──
  "ext-nrta": "国家广播电视总局",
  "ext-cninfo-duanju": "巨潮资讯 · 上市公司公告",
};

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const { rows } = await client.query("SELECT id, name FROM sources ORDER BY id");
let changed = 0;
let skipped = 0;

console.log(DRY ? "=== 试运行（不写入）===" : "=== 更新信源展示名 ===");
for (const row of rows) {
  const next = NAMES[row.id];
  if (!next) {
    // 没在表里的源（如 RSS 那批）原本就是规范名，跳过
    console.log(`  跳过 ${row.id}（未在对照表内，保持 "${row.name}"）`);
    skipped += 1;
    continue;
  }
  if (next === row.name) {
    console.log(`  不变 ${row.id} → ${next}`);
    continue;
  }
  console.log(`  ${row.id}\n    "${row.name}" → "${next}"`);
  if (!DRY) await client.query("UPDATE sources SET name = $1 WHERE id = $2", [next, row.id]);
  changed += 1;
}

// 兜底：清理仍等于 id 的（对照表漏掉的）
const { rows: left } = await client.query("SELECT id FROM sources WHERE name = id");
if (left.length) {
  console.log(`\n⚠️ 仍有 ${left.length} 个源的名称等于内部 ID（对照表需补充）：`);
  left.forEach((r) => console.log(`   ${r.id}`));
}

console.log(`\n${DRY ? "将更新" : "已更新"} ${changed} 个，跳过 ${skipped} 个`);
await client.end();
