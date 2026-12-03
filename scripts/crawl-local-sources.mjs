/**
 * 把「没有免费 RSS / 内容藏在 JS 渲染页」的短剧信源抓下来，推进 DramaHOT 的 external 通道。
 *
 * 为什么需要它：短剧行业的一手信息几乎都不在公开 RSS 里——
 *   - 垂直媒体（短剧自习室、DataEye、艺恩…）的站点是 JS 渲染，静态 HTML 里没有正文；
 *   - 广电总局、巨潮公告的列表由接口异步加载；
 *   - 新腕儿、娱乐资本论这类公众号型媒体，连 RSS 都关掉了。
 * 它们的数据本身是公开的，只是不在 HTML / RSS 里。所以用这个脚本取数据，
 * 再调站点自己的 /api/ingest/items 推入（引擎完全不用改，上游框架更新可直接同步）。
 *
 * 三类抓法：
 *   1. bing       —— Bing 新闻 RSS 关键词聚合。免 key、覆盖面广，能把「短剧」这个词
 *                    在腾讯网 / 搜狐 / 36氪 / 一点资讯等全网媒体的报道收进来。
 *   2. jina       —— Jina Reader（r.jina.ai）匿名渲染 JS 站点，取渲染后的 Markdown，
 *                    再用正则从列表页里抽文章。用于短剧自习室这类站点。
 *   3. json/html  —— 站点自己的接口或静态列表（广电总局、巨潮）。
 *
 * 用法（在 dramahot 目录下，用便携 Node 24）：
 *   node --env-file=.env scripts/crawl-local-sources.mjs            # 抓取并推送
 *   node --env-file=.env scripts/crawl-local-sources.mjs --dry      # 只看抓到什么
 *   node --env-file=.env scripts/crawl-local-sources.mjs --only=bing
 *
 * 需要 .env 里的 INGEST_TOKEN；站点 API 默认 http://127.0.0.1:3001（API_BASE_URL）。
 * 每个源每次最多推 50 条（引擎限制），按发布时间倒序。
 *
 * 建议配一个定时任务（Windows 任务计划或 cron）每 1—2 小时跑一次。
 */

const API = process.env.API_BASE_URL ?? "http://127.0.0.1:3001";
const TOKEN = process.env.INGEST_TOKEN;
const DRY = process.argv.includes("--dry");
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) ?? "").slice(7);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_ITEMS = 50;
const DEFAULT_AGE_DAYS = 7;

if (!TOKEN && !DRY) {
  console.error("缺少 INGEST_TOKEN（在 .env 里设置）");
  process.exit(1);
}

const stripTags = (s) => String(s ?? "")
  .replace(/<[^>]*>/g, "")
  .replace(/&nbsp;/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/\s+/g, " ")
  .trim();

const within = (iso, days) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) && t >= Date.now() - days * 86400_000 && t <= Date.now() + 86400_000;
};

// ─────────────────────────────────────────────────────────────
// 1. Bing 新闻 RSS 关键词聚合
// ─────────────────────────────────────────────────────────────

/**
 * Bing 的 RSS 链接是 apiclick 跳转，真实地址在 url= 参数里。
 * 不解出来有两个后果：同一篇文章在多个关键词里身份不同（重复入库），
 * 以及正文抓取要去过一遍跳转。所以这里直接还原真实 URL。
 */
function unwrapBingLink(link) {
  const m = String(link ?? "").match(/[?&]url=([^&]+)/);
  if (!m) return null;
  try {
    const real = decodeURIComponent(m[1]);
    return /^https?:\/\//i.test(real) ? real : null;
  } catch {
    return null;
  }
}

async function bingNews(query) {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=RSS`;
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/rss+xml,application/xml" }, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`bing http ${res.status}`);
  const xml = await res.text();
  const out = [];
  // 按 <item> 切块再逐块取字段，比一条大正则稳（<News:Source> 可有可无，大正则容易整条失配）
  for (const block of xml.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
      return m ? m[1].trim() : "";
    };
    const title = stripTags(pick("title"));
    const pubDate = pick("pubDate");
    if (!title || !pubDate) continue;
    // 链接要经过一次反查才能拿到真实地址（Bing 的 apiclick 跳转）
    const real = unwrapBingLink(decodeEntities(pick("link")));
    if (!real) continue;
    const t = Date.parse(pubDate);
    if (!Number.isFinite(t)) continue;
    const iso = new Date(t).toISOString();
    if (!within(iso, DEFAULT_AGE_DAYS)) continue;
    out.push({ title, url: real, publishedAt: iso, author: stripTags(pick("News:Source")) || undefined });
  }
  return out;
}

/** 反查 apiclick 里的 url= 参数，需要先还原 &amp; 才能正确切分参数。 */
function decodeEntities(s) {
  return String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&#38;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

// ─────────────────────────────────────────────────────────────
// 2. Jina Reader 匿名渲染 JS 站点
// ─────────────────────────────────────────────────────────────

/**
 * 读一个 JS 渲染的列表页，拿到 Markdown。
 * 匿名访问即可（不带 authorization）；带无效 key 反而会 401。
 * 注意：Jina 有速率限制，脚本里逐个串行 + 间隔，不要并发。
 */
async function jinaRead(target) {
  const res = await fetch(`https://r.jina.ai/${target}`, {
    headers: { "user-agent": UA, accept: "text/plain" },
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`jina http ${res.status}: ${text.slice(0, 120)}`);
  if (/Target URL returned error [45]\d\d/.test(text)) throw new Error(`jina 目标页报错: ${target}`);
  const at = text.indexOf("Markdown Content:");
  return at < 0 ? text : text.slice(at + "Markdown Content:".length);
}

/**
 * 剥掉 Markdown 里的图片语法，只留文字。
 * 必须做这一步：卡片形如 [![Image](封面) 标题](链接)，不剥图的话 \] 会被图片的闭合括号吃掉，
 * 正则匹配不到链接文字（框架的 fromMarkdown 也是先剥图再解析）。
 */
function withoutImages(md) {
  let text = "", copiedAt = 0;
  for (const m of md.matchAll(/!\[[^\]]*\]\(/g)) {
    if (m.index < copiedAt) continue;
    let depth = 1, end = m.index + m[0].length;
    for (; end < md.length && depth; end++) {
      if (md[end] === "\\") end++;
      else if (md[end] === "(") depth++;
      else if (md[end] === ")") depth--;
    }
    if (depth) continue;
    text += md.slice(copiedAt, m.index);
    copiedAt = end;
  }
  return text + md.slice(copiedAt);
}

/** Jina 渲染出来的列表页里，把标签文字清洗成标题。 */
function cleanLabel(label) {
  return label
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/x0dx0a/gi, " ")
    .replace(/[\u2800\u00a0]/g, " ")
    .replace(/查看详情\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 短剧自习室：WordPress 站点，但 RSS 被主动关掉了（/feed 返回 wp_die）。
 * 列表页靠 Jina 渲染后，卡片形如：
 *   [![Image](封面) 标题 ⠀x0dx0a一句话摘要 发布日期：2026年11月30日 查看详情](https://duanju007.com/?post_type=post&p=30199)
 * 标题取日期之前那段，再把摘要（标题后面那截）去掉：摘要在标题之后、之间只隔空格，
 * 而标题本身以标点收尾，所以用「最后一个句末标点」当分界。
 */
async function duanju007Posts() {
  const md = withoutImages(await jinaRead("https://duanju007.com/posts"));
  const out = [];
  const seen = new Set();
  for (const m of md.matchAll(/\[([^\]]{10,600})\]\((https:\/\/duanju007\.com\/\?post_type=post&p=\d+)\)/g)) {
    const label = m[1].replace(/\s+/g, " ").trim();
    const dateMatch = label.match(/发布日期[：:]\s*(\d{4})年(\d{1,2})月(\d{1,2})日/);
    if (!dateMatch) continue;
    const title = headline(cleanLabel(label.slice(0, dateMatch.index)));
    if (!title || title.length < 6) continue;
    const [, y, mo, d] = dateMatch;
    const iso = new Date(`${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}T09:00:00+08:00`).toISOString();
    if (!within(iso, 30)) continue; // 周更站，窗口放宽到 30 天
    if (seen.has(m[2])) continue;
    seen.add(m[2]);
    out.push({ title, url: m[2], publishedAt: iso, author: "短剧自习室" });
  }
  return out;
}

/**
 * 卡片文字是「标题 摘要」连在一起，摘要在标题之后。
 * 标题以 ！？。… 或 「？」等收尾，取最后一个句末标点之前的部分。
 * 找不到句末标点时（少数标题用冒号或长标题被截断）就整段留下。
 */
function headline(text) {
  const m = [...text.matchAll(/[！？。!?…](?=\s)/g)];
  if (!m.length) return text;
  const cut = m[m.length - 1].index + 1;
  const head = text.slice(0, cut).trim();
  return head.length >= 6 ? head : text;
}

/**
 * 短剧自习室的短剧政策库：Jina 渲染后是一张 Markdown 表格，
 *   | 政策 | 省份 | 城市 | 区/县 | 发布日期 | 政策内容 |
 *   | 《松江区促进微短剧产业发展政策清单》 | 上海 | 上海 | 松江 | 2024-06-25 | [查看详情](https://duanju007.com/policy/16451) |
 * 收录 33 条各省市微短剧扶持政策，更新慢但一手、含地域维度。
 */
async function duanju007Policies() {
  const md = await jinaRead("https://duanju007.com/policies");
  const out = [];
  const seen = new Set();
  for (const line of md.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").map((c) => c.trim());
    // 第一段空、最后一段空：| a | b | c | → ["", "a", "b", "c", ""]
    if (cells.length < 8) continue;
    const [policy, province, city, , date, content] = cells.slice(1);
    const link = (content.match(/\]\((https:\/\/duanju007\.com\/policy\/\d+)\)/) ?? [])[1];
    if (!policy || !date || !link || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    // 站点上有几条政策名就是「-」（原文没填），日期是 1970 的占位值，两者都跳过
    if (policy === "-" || policy.length < 4) continue;
    if (date.startsWith("1970")) continue;
    if (seen.has(link)) continue;
    seen.add(link);
    const iso = new Date(`${date}T09:00:00+08:00`).toISOString();
    // 政策原文不过期：收录的都是各省已生效的扶持文件，日期是发文日期。
    // 放宽到 1500 天，旧文按原日期归档，不会挤进日报（日报只取窗口内的）。
    if (!within(iso, 1500)) continue;
    const place = [province, city].filter((x) => x && x !== "不限").join("·");
    out.push({
      title: `${policy}${place ? `（${place}）` : ""}`,
      url: link,
      publishedAt: iso,
      author: "短剧自习室 · 政策库",
    });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// 3. 站点接口 / 静态列表
// ─────────────────────────────────────────────────────────────

/**
 * 36氪站内搜索（未公开的 web 接口，免 key）。
 *
 * 这是整份方案里内容质量最高、最稳定的来源：36氪的短剧报道非常密集
 * （「短剧」命中 7600+ 篇、「AI短剧」1100+ 篇、「漫剧」1200+ 篇），
 * 而且 DataEye、艺恩等行业机构的榜单稿都是先在 36氪 发的。
 *
 * 接口：POST https://gateway.36kr.com/api/mis/nav/search/result
 *   body: { partner_id: "web", param: { searchWord, sortField: "date", sortType: "desc",
 *           pageSize: 20, pageEvent: 0, pageCallback: "", siteId: 1, platformId: 2 } }
 * 返回 data.article.itemList[]，每项含 widgetTitle / widgetContent / publishTime / route。
 * 注意：标题里的 <em> 是搜索高亮标记，要清掉。
 *
 * 文章正文：36氪文章页对直连是反爬壳（只有 56 字），但 Jina 渲染能拿到完整正文
 * （实测 4374 字，含正文与图片）。所以 36krNews 会把正文一起抓下来，走 fillBodies 写入。
 */
async function kr36Search(word) {
  const res = await fetch("https://gateway.36kr.com/api/mis/nav/search/result", {
    method: "POST",
    headers: { "user-agent": UA, "content-type": "application/json" },
    body: JSON.stringify({
      partner_id: "web",
      param: { searchWord: word, sortField: "date", sortType: "desc", pageSize: 20, pageEvent: 0, pageCallback: "", siteId: 1, platformId: 2 },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`36kr http ${res.status}`);
  const json = await res.json();
  const list = json?.data?.article?.itemList;
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const it of list) {
    const title = stripTags(it.widgetTitle ?? "");   // 去掉 <em> 高亮
    const itemId = String(it.route ?? "").match(/itemId=(\d+)/)?.[1];
    if (!title || !itemId) continue;
    const t = Number(it.publishTime);
    if (!Number.isFinite(t)) continue;
    const iso = new Date(t).toISOString();
    if (!within(iso, DEFAULT_AGE_DAYS)) continue;
    out.push({
      title,
      url: `https://36kr.com/p/${itemId}`,
      publishedAt: iso,
      author: "36氪",
      excerpt: stripTags(it.widgetContent ?? "") || undefined,
    });
  }
  return out;
}

/** 36氪文章正文：反爬壳拿不到，用 Jina 匿名渲染取。 */
async function kr36Body(url) {
  try {
    const md = await jinaRead(url);
    const cut = md.search(/<\/?div|更多精彩内容|打开APP|本文来自|36氪经授权/);
    const body = (cut > 200 ? md.slice(0, cut) : md)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")   // 去图片
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // 链接留文字
      .replace(/^#+\s*/gm, "")
      .replace(/\s+/g, " ")
      .trim();
    return body.length >= 200 ? body : null;
  } catch {
    return null;
  }
}

/** 36氪：带正文的一组关键词搜索。正文抓取较慢，限制每轮条数。 */
function kr36News(word, maxBodies = 4) {
  return async () => {
    const items = await kr36Search(word);
    let n = 0;
    for (const it of items) {
      if (n >= maxBodies) break;
      const body = await kr36Body(it.url);
      if (body) { it.bodyText = body; n += 1; }
      await new Promise((r) => setTimeout(r, 1200)); // Jina 有速率限制
    }
    return items;
  };
}

/**
 * DataEye 媒体中心 · 数据报告。
 * 站点首页是 jQuery 渲染的静态 HTML（不是 SPA），报告列表直接写在 HTML 里：
 *   <a href="report.html?key=<报告名>">…</a><h5>报告名</h5><div class="time">发布日期：2026-08-03</div>
 * 报告页正文也直接写在 HTML 里，含核心数据要点（市场规模、用户规模、行业特征）。
 * 短剧行业最有价值的行业数据来源之一，全部免费、无需登录。
 */
async function dataeyeReports() {
  const base = "https://www.dataeye.com";
  const res = await fetch(`${base}/media-center.html`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`dataeye http ${res.status}`);
  const html = await res.text();
  const out = [];
  // 按卡片切块：每个 <div class="col column"> 是一个报告
  for (const block of html.split('<div class="col column">').slice(1)) {
    const key = (block.match(/href="[^"]*report\.html\?key=([^"]+)"/) ?? [])[1];
    if (!key) continue;
    const title = stripTags((block.match(/<h5[^>]*>([\s\S]*?)<\/h5>/) ?? [])[1] ?? "");
    const date = (block.match(/发布日期[：:]\s*(\d{4}-\d{2}-\d{2})/) ?? [])[1];
    if (!title || !date) continue;
    // 只收与短剧/漫剧/AI 剧相关的报告，游戏与手游买量报告不进站
    if (!/短剧|漫剧|AI剧|AI 剧|剧集|微短剧/.test(title)) continue;
    const iso = new Date(`${date}T09:00:00+08:00`).toISOString();
    if (!within(iso, 1500)) continue; // 报告不过期
    const url = `${base}/report.html?key=${encodeURIComponent(key)}`;
    out.push({
      title: title.replace(/\s+/g, " ").trim(),
      url,
      publishedAt: iso,
      author: "DataEye 研究院",
      // 报告页正文只有几百字（标题 + 数据要点），低于引擎 200 字阈值时会被判「抓不到正文」。
      // 这里把正文一起抓下来，入库时直接带上，避免它再去抓一次。
      bodyText: await dataeyeReportBody(url),
    });
  }
  return out;
}

/** 抓 DataEye 报告页里的数据要点，转成一段正文。 */
async function dataeyeReportBody(url) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    const html = await res.text();
    // 报告页的主体是「##### 标题」+ 一串 <li> 数据要点，取页脚之前的部分
    const cut = html.indexOf("微信客服");
    const main = cut > 0 ? html.slice(0, cut) : html;
    const points = [...main.matchAll(/<li[^>]*>([\s\S]{6,300}?)<\/li>/g)]
      .map((m) => stripTags(m[1]))
      .filter((t) => t.length > 6 && !/^(首页|情报|策略|内容|品牌|媒体|关于|联系|加入)/.test(t));
    if (!points.length) return null;
    return points.map((p) => `· ${p}`).join("\n");
  } catch {
    return null;
  }
}

/**
 * 云合数据 · 报告洞察：reports.html 上的报告条目直接链到自己公众号的文章。
 * 公众号文章正文可以匿名直接抓（见 fetchWechatMeta），不需要任何 key。
 * 站点更新很慢（现有三篇是 2021—2023 的年度报告），但它是长视频/剧集领域的权威数据源。
 */
async function enlightentReports() {
  const res = await fetch("https://www.enlightent.cn/reports.html", { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`enlightent http ${res.status}`);
  const html = await res.text();
  const out = [];
  const seen = new Set();
  // 这个源一年出不了几篇，页面上常年挂着 2021—2023 的旧报告。
  // 每篇要串行抓正文并等 1.5 秒，无过滤的话每轮都白抓这几篇、白等十几秒，
  // 引擎那头还会因为去重而全部丢弃。只留近 180 天的，其余直接跳过。
  const FRESH_DAYS = 180;
  const cutoff = Date.now() - FRESH_DAYS * 24 * 3600 * 1000;
  for (const m of html.matchAll(/href="(https?:\/\/mp\.weixin\.qq\.com\/s\/[^"]+)"/g)) {
    const url = m[1];
    if (seen.has(url)) continue;
    seen.add(url);
    const meta = await fetchWechatMeta(url);
    if (!meta) continue;
    const at = meta.publishedAt ? Date.parse(meta.publishedAt) : NaN;
    if (Number.isFinite(at) && at < cutoff) continue; // 旧报告，不再推
    out.push({
      title: meta.title,
      url,
      publishedAt: meta.publishedAt,
      author: meta.account || "云合数据",
      bodyText: meta.bodyText,
    });
    await new Promise((r) => setTimeout(r, 1500)); // 别把公众号打太急
  }
  return out;
}

/**
 * 公众号文章的元数据与正文。
 * 引擎的 extract.ts 里 pageFetchable 明确排除了 mp.weixin.qq.com（它把公众号当作另一类素材），
 * 所以正文抓取会一直卡在 pending。但普通 HTTP 就能拿到完整正文，这里取下来交给脚本写入。
 */
async function fetchWechatMeta(url) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(25_000) });
    if (!res.ok) return null;
    const html = await res.text();
    if (/环境异常|请在微信客户端打开/.test(html)) return null;
    const title = stripTags(
      (html.match(/<meta property="og:title" content="([^"]*)"/) ?? [])[1]
      ?? (html.match(/var msg_title = "([^"]*)"/) ?? [])[1]
      ?? "",
    );
    const ct = (html.match(/var ct = "(\d+)"/) ?? [])[1];
    const account = (html.match(/var nickname = "([^"]*)"/) ?? [])[1] ?? "";
    if (!title || !ct) return null;
    // 正文在 <div id="js_content"> 里
    const body = wechatBody(html);
    return { title, publishedAt: new Date(Number(ct) * 1000).toISOString(), account, bodyText: body };
  } catch {
    return null;
  }
}

/** 从公众号页面里取出正文文字。 */
function wechatBody(html) {
  const at = html.indexOf('id="js_content"');
  if (at < 0) return null;
  // 从 js_content 这个标签的 > 之后开始，才是正文内容（不然后面 replace 会把残留属性当文字留下）
  const tagEnd = html.indexOf(">", at);
  if (tagEnd < 0) return null;
  let seg = html.slice(tagEnd + 1, tagEnd + 400_000);
  const end = seg.search(/<div[^>]*id="js_pc_qr_code"|<div[^>]*class="rich_media_area_extra/);
  if (end > 0) seg = seg.slice(0, end);
  const text = seg
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|section|div|h[1-6]|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length >= 30 ? text : null;
}

/** 广电总局 · 公告公示（col113）：列表由 JPAAS 接口异步返回，接口里是 JSON 包 HTML。 */
async function nrtaAnnouncements() {
  const base = "https://www.nrta.gov.cn";
  const api = `${base}/api-gateway/jpaas-publish-server/front/page/build/unit`;
  const q = new URLSearchParams({
    parseType: "bulidstatic", webId: "1", tplSetId: "kUG4nE27cuIkcmTGVHUdh",
    pageType: "column", tagId: "当前栏目_内容", pageId: "113",
  });
  const res = await fetch(`${api}?${q}`, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(25_000) });
  if (!res.ok) throw new Error(`nrta http ${res.status}`);
  const json = await res.json();
  const html = json?.data?.html ?? "";
  const out = [];
  const re = /<li[^>]*>\s*<a href="([^"]+)"[^>]*?(?:title="([^"]*)")?[^>]*>([\s\S]*?)<\/a>\s*<\/li>/g;
  for (const m of html.matchAll(re)) {
    const href = m[1];
    const title = stripTags(m[2] || m[3]);
    const date = (m[3].match(/(\d{4}-\d{2}-\d{2})/) || [])[1];
    if (!href || !title || !date) continue;
    const iso = `${date}T09:00:00+08:00`;
    if (!within(iso, DEFAULT_AGE_DAYS)) continue;
    out.push({ title, url: href.startsWith("http") ? href : base + href, publishedAt: iso });
  }
  return out;
}

/** 巨潮资讯 · 上市公司公告检索（搜索「短剧」）。参数必须走 query string（放 JSON body 里 searchkey 不生效）。 */
async function cninfoAnnouncements() {
  const url = "http://www.cninfo.com.cn/new/hisAnnouncement/query?" + new URLSearchParams({
    pageNum: "1", pageSize: String(MAX_ITEMS), column: "szse", tabName: "fulltext",
    searchkey: "短剧", isHLtitle: "true",
  });
  const res = await fetch(url, {
    method: "POST",
    headers: { "user-agent": UA, "content-type": "application/json", "x-requested-with": "XMLHttpRequest" },
    body: "{}",
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`cninfo http ${res.status}`);
  const json = await res.json();
  const list = Array.isArray(json?.announcements) ? json.announcements : [];
  return list.flatMap((a) => {
    const title = stripTags(a.announcementTitle);
    if (!title || !a.adjunctUrl) return [];
    const iso = new Date(Number(a.announcementTime)).toISOString();
    if (!within(iso, 400)) return []; // 上市公司涉短剧公告很稀疏
    return [{
      title: `${a.secName}：${title}`,
      url: `http://static.cninfo.com.cn/${a.adjunctUrl}`,
      publishedAt: iso,
      author: a.secName,
    }];
  });
}

// ─────────────────────────────────────────────────────────────
// 源清单
// ─────────────────────────────────────────────────────────────

/**
 * 源清单。按「产出稳定性」排序，不稳定的放后面。
 *
 * 三档：
 *   A 主粮——每轮都有稳定产出，内容质量高
 *   B 补充——有产出但波动大，或更新频率低
 *   C 按需——命中数少或需人工判断，默认留着但不指望它出量
 *
 * 已验证无效、已停用的（不要再加回来）：
 *   - 艺恩（endata.com.cn 与 36氪 检索）：官网已转型卖 AI 训练数据集，原影视数据站下线，
 *     所有内页返回 345 字节空壳；36氪 历史有 375 篇但近 7 天 0 条。用户已决定停掉。
 *   - DataEye 官网政策中心/公告：只有用户协议与隐私政策，不是行业政策。
 *   - RSSHub / 搜狗微信 / 公众号历史页 / Bing site:mp.weixin：全部不可用。
 */
const SOURCES = [
  // ═══ A 主粮 ═══

  // 36氪站内搜索：内容质量最高、最稳定。短剧 7651 / AI短剧 1124 / 漫剧 1296 / DataEye 1703 / 云合 977。
  // 正文要过 Jina（文章页直连是反爬壳），每源限 4 条，所以慢但值得。
  { id: "kr36-duanju", name: "36氪 · 短剧", tier: "T2", run: kr36News("短剧") },
  { id: "kr36-ai-duanju", name: "36氪 · AI 短剧", tier: "T2", run: kr36News("AI短剧") },
  { id: "kr36-manju", name: "36氪 · 漫剧", tier: "T2", run: kr36News("漫剧") },
  { id: "kr36-dataeye", name: "36氪 · DataEye 榜单", tier: "T1_5", run: kr36News("DataEye") },
  { id: "kr36-yunhe", name: "36氪 · 云合数据", tier: "T2", run: kr36News("云合数据") },

  // 垂直媒体自建站：短剧自习室内容最扎实（RSS 被站方关掉，走 Jina 渲染）
  { id: "jina-duanju007", name: "短剧自习室", tier: "T1_5", run: duanju007Posts },
  { id: "jina-duanju007-policy", name: "短剧自习室 · 政策库", tier: "T1", run: duanju007Policies },

  // 行业数据：DataEye 报告页是静态 HTML，正文含市场规模/下载量/内购收入等硬数据
  { id: "dataeye-reports", name: "DataEye 研究院 · 数据报告", tier: "T1", run: dataeyeReports },

  // 官方一手：政策与备案
  { id: "ext-nrta", name: "国家广播电视总局", tier: "T1", run: nrtaAnnouncements },
  { id: "ext-cninfo-duanju", name: "巨潮资讯 · 上市公司公告", tier: "T1", run: cninfoAnnouncements },

  // ═══ B 补充 ═══

  // Bing 主题词：覆盖全网媒体报道，但 Bing 有强时效偏好，同一词不同时间 0—11 条
  { id: "bing-duanju", name: "全网媒体 · 短剧", tier: "T2", run: () => bingNews("短剧") },
  { id: "bing-ai-duanju", name: "全网媒体 · AI 短剧", tier: "T2", run: () => bingNews("AI短剧") },
  { id: "bing-duanju-platform", name: "全网媒体 · 平台与红果", tier: "T2", run: () => bingNews("红果短剧") },
  { id: "bing-duanju-policy", name: "全网媒体 · 短剧政策与监管", tier: "T1_5", run: () => bingNews("短剧备案") },
  { id: "bing-duanju-overseas", name: "全网媒体 · 短剧出海", tier: "T2", run: () => bingNews("短剧出海") },
  { id: "bing-video-model", name: "全网媒体 · 视频大模型", tier: "T2", run: () => bingNews("视频大模型") },

  // 垂直媒体的同步稿：它们的官网直连与 Jina 渲染都超时，只能靠 Bing 搜媒体名捞同步到
  // 36氪/虎嗅/界面/腾讯/网易/新浪 的稿子。波动大，但捞到的是深度报道。
  { id: "bing-yuleziben", name: "娱乐资本论", tier: "T2", run: () => bingNews("娱乐资本论 短剧") },
  { id: "bing-xinwaner", name: "新腕儿", tier: "T2", run: () => bingNews("新腕儿 短剧") },
  { id: "bing-guduo", name: "骨朵网络影视", tier: "T2", run: () => bingNews("骨朵网络影视 短剧") },
  { id: "bing-bianjubang", name: "编剧帮", tier: "T2", run: () => bingNews("编剧帮 短剧") },

  // 行业生态与成本：选题上的两个长期缺口，靠 Bing 按短语补
  { id: "bing-duanju-cost", name: "全网媒体 · 成本与投流", tier: "T2", run: () => bingNews("短剧 投流 成本 分账") },
  { id: "bing-duanju-actor", name: "全网媒体 · 从业者生态", tier: "T2", run: () => bingNews("短剧 演员 编剧 薪酬") },

  // 云合：报告页直接链到自己公众号文章，正文可匿名直抓。
  // 2026-12 实测：该页已停更，最新一篇是 2022 年，且只挂着 3 个链接。
  // 每轮都会串行抓这 3 篇永远会被丢弃的旧正文（约 1.7 秒 + 3 次微信请求），
  // 对小时级定时任务是无谓开销，故停用。它若恢复更新，把下面这行取消注释即可。
  // { id: "enlightent-reports", name: "云合数据 · 报告洞察", tier: "T1_5", run: enlightentReports },

  // ═══ C 按需 ═══

  // 36氪 出海：命中 550 篇但 7 天窗口内常常 0 条
  { id: "kr36-overseas", name: "36氪 · 短剧出海", tier: "T2", run: kr36News("短剧出海") },
];

// ─────────────────────────────────────────────────────────────
// 推送
// ─────────────────────────────────────────────────────────────

/**
 * 推送条目。
 *
 * 必须带 sourceName：ingest 接口在没收到 sourceName 时会把 name 写成 sourceId
 * （见 packages/backend/src/ingest/items.ts 的 INSERT 兜底），而前端有十几处直接渲染
 * source.name，于是页面上会出现 "bing-duanju-policy" 这类内部标识。
 * 这里把 SOURCES 里的中文名一起传过去；已存在的源不会被覆盖（ON CONFLICT 只更新抓取时间）。
 */
async function push(sourceId, sourceName, items) {
  if (!items.length) return { created: 0 };
  const res = await fetch(`${API}/api/ingest/items`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({
      sourceId,
      ...(sourceName ? { sourceName } : {}),
      items: items.slice(0, MAX_ITEMS).map(({ bodyText, ...rest }) => rest),
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`ingest http ${res.status}: ${text.slice(0, 200)}`);
  const out = JSON.parse(text);
  // ingest 接口不收正文，所以带了正文的条目在入库后单独补写。
  // 这一步很重要：DataEye 报告页正文只有几百字，引擎自己的抓取会判成「读不到正文」而卡住。
  const withBody = items.filter((i) => i.bodyText);
  if (withBody.length) await fillBodies(sourceId, withBody);
  return out;
}

/**
 * 给已入库的条目补写正文。
 * 引擎的正文抓取对这两类页面是无解的：
 *   - DataEye 报告页只有标题加几条数据要点，低于 200 字阈值；
 *   - 微信公众号文章被 extract.ts 的 pageFetchable 明确排除。
 * 但我们用普通 HTTP 就能拿到它们的内容，所以由脚本写好，引擎直接当作已有正文继续处理。
 */
async function fillBodies(sourceId, items) {
  const { Client } = await import("pg");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const it of items) {
      const body = String(it.bodyText).trim();
      if (body.length < 30) continue;
      await client.query(
        `UPDATE articles SET body_text = $1, body_status = 'ok'
         WHERE source_id = $2 AND url = $3 AND (body_text IS NULL OR length(body_text) < 30)`,
        [body, sourceId, it.url],
      );
    }
  } finally {
    await client.end();
  }
}

const selected = ONLY ? SOURCES.filter((s) => s.id.includes(ONLY)) : SOURCES;
let failures = 0;
let totalNew = 0;

for (const s of selected) {
  const started = Date.now();
  try {
    const items = await s.run();
    // 同一个源内按 URL 去重（多个关键词可能撞到同一篇）
    const dedup = [];
    const seen = new Set();
    for (const it of items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
      // 只去掉锚点，不要去掉查询串：短剧自习室的文章地址就是 ?post_type=post&p=30199 这种形式，
      // 砍掉查询串会让所有文章塌成同一个地址（去重后只剩 1 条）。
      const k = it.url.replace(/#.*$/, "");
      if (seen.has(k)) continue;
      seen.add(k);
      dedup.push(it);
    }
    if (DRY) {
      console.log(`[dry] ${s.name}: ${dedup.length} 条（${Date.now() - started}ms）`);
      dedup.slice(0, 3).forEach((i) => console.log(`      ${i.publishedAt.slice(0, 10)} ${i.title.slice(0, 44)}`));
      continue;
    }
    const r = await push(s.id, s.name, dedup);
    totalNew += r.created ?? 0;
    console.log(`✓ ${s.name}: 抓到 ${dedup.length} 条，新建 ${r.created ?? "?"} 条（${Date.now() - started}ms）`);
  } catch (e) {
    failures++;
    console.error(`✗ ${s.name}: 失败 — ${e.message}`);
  }
  // Jina 有速率限制，源之间留间隔
  if (s.id.startsWith("jina-")) await new Promise((r) => setTimeout(r, 3000));
}

if (!DRY) console.log(`\n完成：新建 ${totalNew} 条，失败 ${failures} 个源`);
process.exit(failures && !totalNew ? 1 : 0);