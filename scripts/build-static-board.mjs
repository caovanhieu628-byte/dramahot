// 静态看板生成器：把站点的榜单 / 热点 / 走势数据导成一个自包含的静态页面。
//
// 为什么需要它：完整站点要 PostgreSQL + api + worker + web 四件套，
// 发布沙箱只给一个端口、没有数据库，挂不上去。静态页只依赖文件，能直接发布成公网链接。
//
// 用法：
//   node --env-file=.env scripts/build-static-board.mjs
// 产出：dramahot-static/（index.html + poster/），整个目录可压缩分享或发布。
import { mkdir, writeFile, copyFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { REPO_ROOT } from "@aihot/backend/config";

const OUT = path.join(REPO_ROOT, "dramahot-static");
const POSTER_SRC = path.join(REPO_ROOT, "apps", "web", "public", "buzz", "poster");
const POSTER_OUT = path.join(OUT, "poster");
const API = process.env.API_BASE_URL || "http://127.0.0.1:3001";

/**
 * 走站点自己的公开接口取数，而不是直接读表：
 * 接口已经把展示逻辑（名次变化、拆解、多信源合并）算好了，
 * 表结构一变，接口层会先跟着改，这里就不用跟着重写。
 */
async function getJson(pathname) {
  const res = await fetch(`${API}${pathname}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${pathname} -> HTTP ${res.status}`);
  return res.json();
}

const BOARDS = [
  { key: "hot", label: "热播榜" },
  { key: "new", label: "新剧榜" },
  { key: "hot-search", label: "热搜榜" },
];
const KINDS = [
  { key: "real", label: "真人剧" },
  { key: "ai", label: "AI 剧" },
  { key: "comic", label: "漫剧" },
];

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(POSTER_OUT, { recursive: true });

  const index = (await getJson("/api/site/drama-buzz")).boards ?? [];
  const boards = [];
  const needed = new Set();

  for (const b of BOARDS) {
    for (const k of KINDS) {
      const has = index.some((x) => x.board === b.key && x.kind === k.key);
      if (!has) continue;
      let view;
      try {
        view = await getJson(`/api/site/drama-buzz?board=${b.key}&kind=${k.key}&limit=20`);
      } catch {
        continue;
      }
      if (!view.entries?.length) continue;
      boards.push({
        board: b.key,
        boardLabel: b.label,
        kind: k.key,
        kindLabel: k.label,
        day: view.day,
        entries: view.entries.map((e) => {
          // posterUrl 可能是 /buzz/poster/<file>，取文件名后在本地 poster/ 下复制一份
          const base = e.posterUrl ? path.basename(e.posterUrl) : null;
          if (base) needed.add(base);
          return {
            rank: e.rank,
            title: e.title,
            heat: e.heat,
            rating: e.rating,
            favorites: e.favorites,
            likes: e.likes,
            category: e.category,
            actors: (e.actors ?? []).slice(0, 2),
            synopsis: e.synopsis,
            poster: base ? `poster/${base}` : null,
            verdict: e.breakdown?.verdict ?? null,
          };
        }),
      });
    }
  }

  // 今日热点：接口给的是「事件 + 报道数」，取前 12 条
  let hotRows = [];
  try {
    const hot = await getJson("/api/site/hot?locale=zh");
    hotRows = (hot.entries ?? []).slice(0, 12).map((e) => ({
      rank: e.rank,
      title: e.story?.title ?? "",
      heat: Number(e.heat ?? 0),
      sources: e.sourceCount ?? 0,
      category: null,
    }));
  } catch {
    hotRows = [];
  }

  // 复制海报
  const available = new Set(await readdir(POSTER_SRC));
  let copied = 0;
  for (const f of needed) {
    if (!available.has(f)) continue;
    await copyFile(path.join(POSTER_SRC, f), path.join(POSTER_OUT, f));
    copied++;
  }

  const data = {
    generatedAt: new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }),
    boards,
    hot: hotRows,
  };

  await writeFile(path.join(OUT, "index.html"), renderHtml(data), "utf8");
  const total = boards.reduce((n, b) => n + b.entries.length, 0);
  console.log(`完成：${boards.length} 个榜单 / ${total} 部剧 / 海报 ${copied} 张 / 热点 ${hotRows.length} 条`);
  console.log(`产出目录：${OUT}`);
}

// ── 页面渲染 ────────────────────────────────────────────────
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
const wan = (v) => (v == null ? "—" : `${v >= 100 ? Math.round(v) : v} 万`);

function renderHtml(data) {
  const tabs = data.boards
    .map((b, i) => `<button class="tab${i === 0 ? " on" : ""}" data-i="${i}">${escapeHtml(b.boardLabel)} · ${escapeHtml(b.kindLabel)}</button>`)
    .join("");

  const panels = data.boards
    .map((b, i) => `
<section class="panel${i === 0 ? " on" : ""}" data-i="${i}">
  <p class="meta">${escapeHtml(b.day)} · 共 ${b.entries.length} 部</p>
  ${b.entries.map((e) => `
  <article class="row">
    <span class="rk${e.rank <= 3 ? " top" : ""}">${e.rank}</span>
    ${e.poster ? `<img src="${escapeHtml(e.poster)}" alt="" loading="lazy">` : `<div class="ph"></div>`}
    <div class="body">
      <h3>${escapeHtml(e.title)}</h3>
      <p class="nums">
        <b>${wan(e.heat)}</b>
        ${e.rating != null ? `<span>${e.rating} 分</span>` : ""}
        ${e.favorites != null ? `<span>收藏 ${wan(e.favorites)}</span>` : ""}
        ${e.likes != null ? `<span>点赞 ${wan(e.likes)}</span>` : ""}
      </p>
      <p class="tags">${e.category ? `<i>${escapeHtml(e.category)}</i>` : ""}${e.actors.map((a) => `<span>${escapeHtml(a)}</span>`).join("")}</p>
      ${e.verdict ? `<p class="verdict">${escapeHtml(e.verdict)}</p>` : ""}
    </div>
  </article>`).join("")}
</section>`).join("");

  const hot = data.hot.length
    ? data.hot.map((h) => `
  <li><span class="hrk">${h.rank}</span><span class="ht">${escapeHtml(h.title)}</span><span class="hh">${h.heat}</span></li>`).join("")
    : `<li class="empty">暂无热点数据</li>`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DramaHOT 短剧热点速览</title>
<script async src="https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-analytics@latest/lib/analytics.global.js"></script>
<style>
:root{--ink:#141414;--ink-3:#6b6b6b;--ink-4:#9a9a9a;--line:#e8e8e8;--hot:#e0342b;--bg:#fff;--sunk:#f4f4f5}
@media(prefers-color-scheme:dark){:root{--ink:#eee;--ink-3:#a5a5a5;--ink-4:#7a7a7a;--line:#2c2c2e;--bg:#111;--sunk:#1c1c1e}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}
.wrap{max-width:720px;margin:0 auto;padding:22px 16px 60px}
h1{font-size:25px;margin:0 0 6px;letter-spacing:-.01em}
h2{font-size:17px;margin:30px 0 10px}
.lead{color:var(--ink-3);font-size:14px;margin:0 0 6px}
.stamp{color:var(--ink-4);font-size:12.5px;margin:0 0 18px}
.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.tab{border:1px solid var(--line);background:transparent;color:var(--ink-3);padding:6px 11px;border-radius:999px;font-size:13px;cursor:pointer}
.tab.on{background:var(--hot);border-color:var(--hot);color:#fff;font-weight:600}
.panel{display:none}.panel.on{display:block}
.meta{color:var(--ink-4);font-size:12.5px;margin:0 0 8px}
.row{display:flex;gap:11px;padding:12px 0;border-bottom:1px solid var(--line)}
.row:last-child{border:0}
.rk{width:20px;flex:0 0 20px;text-align:center;color:var(--ink-4);font-weight:700;font-size:14px;padding-top:2px}
.rk.top{color:var(--hot)}
.row img,.ph{width:46px;height:69px;flex:0 0 46px;border-radius:6px;object-fit:cover;background:var(--sunk)}
.body{min-width:0;flex:1}
.body h3{margin:0;font-size:15px;font-weight:600;line-height:1.35}
.nums{margin:5px 0 0;font-size:12.5px;color:var(--ink-4);display:flex;flex-wrap:wrap;gap:10px}
.nums b{color:var(--hot);font-size:13.5px}
.tags{margin:5px 0 0;font-size:12.5px;color:var(--ink-3);display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.tags i{font-style:normal;background:var(--sunk);padding:1px 6px;border-radius:5px;color:var(--ink-3)}
.verdict{margin:7px 0 0;padding-left:9px;border-left:2px solid rgba(224,52,43,.35);font-size:13px;color:var(--ink-3);line-height:1.55}
ol.hot{list-style:none;padding:0;margin:0}
ol.hot li{display:flex;gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}
ol.hot li.empty{color:var(--ink-4)}
.hrk{color:var(--hot);font-weight:700;width:20px;flex:0 0 20px}
.ht{flex:1;min-width:0}
.hh{color:var(--ink-4);font-size:12.5px}
footer{margin-top:34px;padding-top:14px;border-top:1px solid var(--line);color:var(--ink-4);font-size:12px;line-height:1.65}
</style>
</head>
<body>
<div class="wrap">
  <h1>短剧热点速览</h1>
  <p class="lead">当前在火的短剧、它们的真实数据，以及为什么火。</p>
  <p class="stamp">数据快照：${escapeHtml(data.generatedAt)} · 来源：红果短剧官网公开榜单</p>

  <h2>短剧榜</h2>
  <div class="tabs">${tabs}</div>
  ${panels}

  <h2>今日热点</h2>
  <ol class="hot">${hot}</ol>

  <footer>
    <p>本页是 ${escapeHtml(data.generatedAt)} 的数据快照，不会自动更新。</p>
    <p>榜单数据来自红果短剧官网公开榜单，热度、评分、收藏、点赞与剧情简介均为红果站方口径，与其它平台的数字不可直接横比。拆解由模型依据真实数据与官方剧情简介生成。</p>
  </footer>
</div>
<script>
var tabs=document.querySelectorAll('.tab'),panels=document.querySelectorAll('.panel');
tabs.forEach(function(t){t.addEventListener('click',function(){
  tabs.forEach(function(x){x.classList.remove('on')});
  panels.forEach(function(x){x.classList.remove('on')});
  t.classList.add('on');
  document.querySelector('.panel[data-i="'+t.dataset.i+'"]').classList.add('on');
});});
</script>
</body>
</html>`;
}

await main();
process.exit(0);
