// 红果短剧官方榜采集器。
//
// 数据来源：红果短剧官网（hongguoduanju.com）的公开榜单页，红果自己维护、每天更新。
// 这是目前能找到的最权威的一手短剧榜：全平台免费公开，无需登录，服务端渲染。
//
// 每页提供两种数据，互相补足：
//   ① <script type="application/ld+json"> 的 ItemList —— 排名、剧名、series_id、海报（稳定、好解析）
//   ② 页面可见文本 —— 热度、评分、收藏、点赞、题材、演员、剧情简介
//
// 榜单矩阵：5 个榜种 × 4 个分类
//   榜种 hot 热播 / new 新剧 / hot-search 热搜 / must-watch 必看 / followed 收藏
//   分类 real 真人剧 / ai AI剧 / comic 漫剧 / all 全部
// 不是每个组合都存在（漫剧没有「必看/收藏」），枚举时以 404 跳过为准。

import { sql } from "@aihot/backend/db";
import { localizePosters } from "./posters.ts";

const BASE = "https://www.hongguoduanju.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const FETCH_TIMEOUT = 25_000;

/** 榜种。 */
export const BOARDS = {
  hot: "热播榜",
  new: "新剧榜",
  "hot-search": "热搜榜",
  "must-watch": "必看榜",
  followed: "收藏榜",
} as const;
export type BoardKey = keyof typeof BOARDS;

/** 分类。 */
export const KINDS = {
  real: "真人剧",
  ai: "AI剧",
  comic: "漫剧",
  all: "全部",
} as const;
export type KindKey = keyof typeof KINDS;

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 去掉 PostgreSQL 不接受的字节。
 * 实测页面里夹着 NUL（0x00）与其它控制字符，直接入库会报
 * `invalid byte sequence for encoding "UTF8": 0x00`。
 * 同时把代理对不完整的字符去掉，避免踩到同类错误。
 */
function cleanText(s: string | null | undefined): string | null {
  if (!s) return null;
  const cleaned = s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\uFFFD/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || null;
}

async function get(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(FETCH_TIMEOUT) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** 「6420万热度」→ 6420；「90.7万收藏」→ 90.7。 */
function toWan(text: string | undefined | null): number | null {
  if (!text) return null;
  const m = /([\d.]+)\s*万/.exec(text);
  if (m) return Number(m[1]);
  const plain = /([\d.]+)/.exec(text);
  return plain ? Number(plain[1]) : null;
}

/**
 * 热度合理性校验：红果单个剧的热度在数千万以内（「6420万热度」）。
 * 实测解析偶尔出现「35635」这种明显异常（把排序号与热度拼在了一起），
 * 超过 1 亿的一律视为解析错误、不入库——宁可缺一个数，也不写错一个数。
 */
function saneHeat(v: number | null): number | null {
  if (v === null) return null;
  // 实测红果榜最高在 9000 万上下；超过 2 亿的一律视为解析错误（曾出现 35635 这种拼接值）。
  if (v <= 0 || v > 20000) return null;
  return v;
}

/**
 * 题材字段的清洗：红果有时把「AI剧/漫剧」当成题材写进这一栏，
 * 那是分类不是题材（实测出现 category="AI剧"、actors=["家庭",...]）。
 * 这类分类词从题材位剔除，让真正的题材（年代创业/古装…）落到前一位。
 */
const KIND_WORDS = new Set(["AI剧", "漫剧", "真人剧", "短剧", "微短剧", "全部"]);

function num(text: string | undefined | null): number | null {
  if (!text) return null;
  const m = /([\d.]+)/.exec(text);
  return m ? Number(m[1]) : null;
}

export interface BoardItem {
  seriesId: string;
  title: string;
  rank: number;
  posterUrl: string | null;
  heat: number | null;
  heatRaw: string;
  rating: number | null;
  favorites: number | null;
  likes: number | null;
  category: string | null;
  tags: string[];
  actors: string[];
  synopsis: string | null;
  detailUrl: string;
}

/**
 * 解析一个榜单页。
 * 名次与 series_id 来自 ld+json（结构化、可靠）；指标来自可见文本（按名次顺序对齐）。
 */
export function parseBoardPage(html: string): BoardItem[] {
  // ① ld+json 的 ItemList：给出稳定的顺序、剧名、series_id、海报
  const ldBlocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
  let itemList: Array<{ position: number; name: string; url: string; image?: string }> = [];
  for (const b of ldBlocks) {
    try {
      const d = JSON.parse(b) as { "@type"?: string; itemListElement?: Array<{ position?: number; name?: string; url?: string; image?: string }> };
      if (d["@type"] === "ItemList" && Array.isArray(d.itemListElement)) {
        itemList = d.itemListElement
          .filter((x) => x.name && x.url)
          .map((x) => ({ position: x.position ?? 0, name: x.name!, url: x.url!, image: x.image }));
        break;
      }
    } catch {
      // 单个块解析失败不影响其它块
    }
  }
  if (!itemList.length) return [];

  // ② 结构化字段按 HTML 的 class 精确取。
  // 纯文本里「题材 · 演员 · 演员」和剧情简介之间没有任何分隔符（实测「黄云云 · 王凯沐乖乖女温薏连婚姻都被…」），
  // 靠字符位置猜边界会污染字段；页面本身有独立容器：
  //   <p class="pc-categories-…">题材 · 演员 · 演员</p>
  //   <p class="pc-description-…">剧情简介</p>
  //   <a href="/player/<series_id>">  ← 每个条目的边界
  const blocks = splitItemBlocks(html);
  const text = stripTags(html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, ""));
  const anchors: Array<{ idx: number; rank: number; name: string }> = [];
  for (const it of itemList) {
    let idx = text.indexOf(it.name);
    if (idx < 0 && it.name.length > 8) idx = text.indexOf(it.name.slice(0, 8));
    if (idx >= 0) anchors.push({ idx, rank: it.position, name: it.name });
  }
  anchors.sort((a, b) => a.idx - b.idx);

  const out: BoardItem[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i]!;
    const end = i + 1 < anchors.length ? anchors[i + 1]!.idx : Math.min(text.length, a.idx + 1600);
    const seg = text.slice(a.idx, end);
    const meta = itemList.find((x) => x.position === a.rank)!;
    const seriesId = /series_id=(\d+)/.exec(meta.url)?.[1] ?? "";
    const block = blocks.find((b) => b.seriesId === seriesId);
    const catParts = (block?.categories ?? "")
      .split("·")
      .map((s) => cleanText(s))
      .filter((s): s is string => !!s)
      // 红果偶尔把分类词（AI剧/漫剧）写进题材栏，剔除后让真题材上位
      .filter((s) => !KIND_WORDS.has(s));
    const heatRaw = /([\d.]+万热度)/.exec(seg)?.[1] ?? "";
    out.push({
      seriesId,
      title: cleanText(a.name) ?? a.name,
      rank: a.rank,
      posterUrl: meta.image ?? null,
      heat: saneHeat(toWan(heatRaw)),
      heatRaw: cleanText(heatRaw) ?? "",
      rating: num(/([\d.]+)\s*分/.exec(seg)?.[1]),
      favorites: toWan(/([\d.]+万?)收藏/.exec(seg)?.[1]),
      likes: toWan(/([\d.]+万?)点赞/.exec(seg)?.[1]),
      category: cleanText(catParts[0]),
      tags: catParts.length > 1 ? [cleanText(catParts[0]) ?? ""].filter(Boolean) : [],
      actors: catParts.slice(1).map((s) => cleanText(s)).filter((s): s is string => !!s),
      synopsis: (() => {
        const d = cleanText(block?.description);
        return d && d.length >= 30 ? d.slice(0, 600) : null;
      })(),
      detailUrl: meta.url,
    });
  }
  return out.filter((x) => x.seriesId);
}

/**
 * 按条目拆块，取每块的题材行与简介行。
 * 边界用「pc-categories」出现的位置——每个条目恰好一次，而 /player/ 会出现两次
 * （播放按钮 + 选集链接），拿它当边界会把块切碎（实测 20 条被切成 40 块）。
 * series_id 从紧邻的播放链接里取。
 */
function splitItemBlocks(html: string): Array<{ seriesId: string; categories: string; description: string }> {
  const out: Array<{ seriesId: string; categories: string; description: string }> = [];
  const marks = [...html.matchAll(/class="[^"]*pc-categories[^"]*"/g)];
  for (const [i, m] of marks.entries()) {
    const start = m.index!;
    // 块范围延伸过下一个条目的起点：播放链接紧跟在简介之后，属于当前条目，
    // 若严格切到下一块起点会把它漏掉（下一块的标题先于它出现）。
    const nextStart = i + 1 < marks.length ? marks[i + 1]!.index! : html.length;
    const end = Math.min(html.length, nextStart + 1500);
    const seg = html.slice(start, end);
    const ids = [...seg.matchAll(/href="\/player\/(\d+)"/g)];
    const seriesId = ids.length ? ids[0]![1]! : "";
    const categories = /pc-categories[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(seg)?.[1] ?? "";
    const description = /pc-description[^"]*"[^>]*>([\s\S]*?)<\/p>/.exec(seg)?.[1] ?? "";
    if (seriesId) out.push({ seriesId, categories: stripTags(categories), description: stripTags(description) });
  }
  return out;
}

/** 一个组合的页面地址。 */
function urlOf(board: BoardKey, kind: KindKey): string {
  const suffix = kind === "all" ? "drama" : `${kind}-drama`;
  return `${BASE}/rank/${board}-${suffix}`;
}

/**
 * 抓一个榜单页并入库。
 * 剧目按 series_id upsert；快照同一天覆盖。名次升降与上一份快照比较。
 */
export async function collectBoard(board: BoardKey, kind: KindKey): Promise<{ board: BoardKey; kind: KindKey; rows: number } | null> {
  const html = await get(urlOf(board, kind));
  if (!html) return null;
  const items = parseBoardPage(html);
  if (!items.length) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
  const kindLabel = kind === "all" ? null : kind;

  for (const it of items) {
    await sql`
      INSERT INTO buzz_dramas (id, title, poster_url, kinds, category, tags, actors, synopsis, detail_url,
                               heat, rating, favorites, likes, best_rank, computed_at)
      VALUES (${it.seriesId}, ${it.title}, ${it.posterUrl}, ${kindLabel ? [kindLabel] : []}, ${it.category},
              ${it.tags}, ${it.actors}, ${it.synopsis}, ${it.detailUrl},
              ${it.heat}, ${it.rating}, ${it.favorites}, ${it.likes}, ${it.rank}, now())
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        poster_url = COALESCE(EXCLUDED.poster_url, buzz_dramas.poster_url),
        kinds = (SELECT ARRAY(SELECT DISTINCT unnest(buzz_dramas.kinds || EXCLUDED.kinds))),
        category = COALESCE(EXCLUDED.category, buzz_dramas.category),
        tags = CASE WHEN cardinality(EXCLUDED.tags) > 0 THEN EXCLUDED.tags ELSE buzz_dramas.tags END,
        actors = CASE WHEN cardinality(EXCLUDED.actors) > 0 THEN EXCLUDED.actors ELSE buzz_dramas.actors END,
        synopsis = COALESCE(EXCLUDED.synopsis, buzz_dramas.synopsis),
        detail_url = COALESCE(EXCLUDED.detail_url, buzz_dramas.detail_url),
        heat = COALESCE(EXCLUDED.heat, buzz_dramas.heat),
        rating = COALESCE(EXCLUDED.rating, buzz_dramas.rating),
        favorites = COALESCE(EXCLUDED.favorites, buzz_dramas.favorites),
        likes = COALESCE(EXCLUDED.likes, buzz_dramas.likes),
        best_rank = LEAST(COALESCE(buzz_dramas.best_rank, 999), EXCLUDED.best_rank),
        computed_at = now()
    `;

    // 上一份同榜单快照：用于算名次升降与热度变化
    const prev = await sql<{ rank: number; heat: number | null }[]>`
      SELECT rank, heat FROM buzz_snapshots
      WHERE board = ${board} AND kind = ${kind} AND drama_id = ${it.seriesId} AND captured_on < ${day}
      ORDER BY captured_on DESC LIMIT 1
    `;
    await sql`
      INSERT INTO buzz_snapshots (board, kind, drama_id, captured_on, rank, heat, heat_raw, rating, favorites, likes, prev_rank, prev_heat)
      VALUES (${board}, ${kind}, ${it.seriesId}, ${day}, ${it.rank}, ${it.heat}, ${it.heatRaw}, ${it.rating}, ${it.favorites}, ${it.likes},
              ${prev[0]?.rank ?? null}, ${prev[0]?.heat ?? null})
      ON CONFLICT (board, kind, drama_id, captured_on) DO UPDATE SET
        rank = EXCLUDED.rank, heat = EXCLUDED.heat, heat_raw = EXCLUDED.heat_raw,
        rating = EXCLUDED.rating, favorites = EXCLUDED.favorites, likes = EXCLUDED.likes,
        prev_rank = EXCLUDED.prev_rank, prev_heat = EXCLUDED.prev_heat, captured_at = now()
    `;
  }
  return { board, kind, rows: items.length };
}

/** 一轮完整采集：枚举所有「榜种 × 分类」组合，404 的跳过。 */
export async function collectAll(): Promise<Record<string, number | string>> {
  const out: Record<string, number | string> = {};
  for (const board of Object.keys(BOARDS) as BoardKey[]) {
    for (const kind of Object.keys(KINDS) as KindKey[]) {
      const key = `${board}/${kind}`;
      try {
        const r = await collectBoard(board, kind);
        out[key] = r ? r.rows : "无此榜单";
      } catch (e) {
        out[key] = `失败: ${(e as Error).message.slice(0, 60)}`;
      }
      await new Promise((r) => setTimeout(r, 600)); // 对红果站点友好些
    }
  }
  // 榜单落库后补海报：没本地图的下下来，页面才能显示封面
  try {
    const p = await localizePosters(80);
    out.posters = `${p.ok} 下载 / ${p.failed} 失败`;
  } catch (e) {
    out.posters = `失败: ${(e as Error).message.slice(0, 60)}`;
  }
  return out;
}