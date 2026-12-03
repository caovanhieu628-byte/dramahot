// 爆款拆解：依据红果榜单的真实数据（热度/评分/收藏/点赞）+ 剧情简介，写「为什么火、能复用什么」。
//
// 相比上一版（从新闻摘录推测），这一版的依据扎实得多：
//   数字是红果站内的真实热度，剧情是官方简介，不再是「报道里提到过它」这种间接证据。
// 因此提示词里不再需要「判断是不是剧」那一步——榜上的就是剧。
//
// 成本控制：按输入指纹缓存，数据或简介没变就复用上次结果。

import { createHash } from "node:crypto";
import { z } from "zod";
import { sql } from "@aihot/backend/db";
import { chatJson } from "@aihot/backend/providers/llm";

const PROMPT_VERSION = "drama-hongguo-v1";

const BreakdownSchema = z.object({
  verdict: z.string(),
  hooks: z.array(z.object({ point: z.string(), why: z.string() })),
  formula: z.array(z.object({ name: z.string(), note: z.string() })),
  audience: z.array(z.object({ who: z.string(), feeling: z.string() })),
  risks: z.string(),
});

export type Breakdown = z.infer<typeof BreakdownSchema>;

export interface BreakdownInput {
  title: string;
  heat: number | null;
  rating: number | null;
  favorites: number | null;
  likes: number | null;
  category: string | null;
  tags: string[];
  actors: string[];
  synopsis: string | null;
  /** 在哪些榜上、第几名（用于说明「它在红果是什么位置」）。 */
  boardsLabel: string;
}

function fingerprint(i: BreakdownInput): string {
  const parts = [
    PROMPT_VERSION, i.title, i.heat, i.rating, i.favorites, i.likes,
    i.category, i.tags.join(","), i.actors.join(","), i.synopsis, i.boardsLabel,
  ];
  return createHash("sha256").update(parts.map((x) => String(x ?? "")).join("|")).digest("hex").slice(0, 32);
}

const SYSTEM = `你是短剧行业的资深内容策划，为「创作方」拆解红果榜上正在火的短剧。
读者是想做短剧的编剧、制片和投流人员，他们要从别人的爆款里找到能直接用的东西。

规则：
1. 只依据给定的真实数据和剧情简介分析。简介里没有的情节、人物、结局一律不许编。
2. 数字是红果站内的真实热度/评分/收藏/点赞。缺失的项不要提，也不要估算。
3. 说人话、给做法，不用「赋能」「抓手」这类词；每条都要能落到「下一部怎么写/怎么拍/怎么投流」。
4. 结论要具体到这部剧，不要把「节奏快、反转多」这种放之四海皆准的话当结论。
5. 如果简介信息很少，就明说「依据有限」，不要硬编。
6. 用简体中文，只输出一个 JSON 对象，不要解释或代码块标记。

JSON 结构（字段名不得改动）：
{
  "verdict": "一句话说清它最核心的爆点",
  "hooks": [ { "point": "爽点是什么", "why": "为什么有效" } ],
  "formula": [ { "name": "公式名", "note": "具体怎么做" } ],
  "audience": [ { "who": "谁在看", "feeling": "图什么情绪满足" } ],
  "risks": "可能的短板或同质化风险"
}`;

function factsOf(i: BreakdownInput): string {
  const f: string[] = [];
  if (i.heat != null) f.push(`· 红果热度：${i.heat} 万`);
  if (i.rating != null) f.push(`· 评分：${i.rating}`);
  if (i.favorites != null) f.push(`· 收藏：${i.favorites} 万`);
  if (i.likes != null) f.push(`· 点赞：${i.likes} 万`);
  if (i.category) f.push(`· 题材：${i.category}${i.tags.length > 1 ? `（${i.tags.join("、")}）` : ""}`);
  if (i.actors.length) f.push(`· 主演：${i.actors.join("、")}`);
  if (i.boardsLabel) f.push(`· 在榜位置：${i.boardsLabel}`);
  return f.join("\n");
}

/** 生成（或复用）一部剧的拆解。 */
export async function breakdownOf(dramaId: string, force = false): Promise<{ data: Breakdown; reused: boolean } | null> {
  const rows = await sql<Array<Omit<BreakdownInput, "boardsLabel">>>`
    SELECT title, heat, rating, favorites, likes, category, tags, actors, synopsis
    FROM buzz_dramas WHERE id = ${dramaId}
  `;
  const row = rows[0];
  if (!row) return null;

  const boards = await sql<Array<{ board: string; kind: string; rank: number }>>`
    SELECT board, kind, rank FROM buzz_snapshots
    WHERE drama_id = ${dramaId}
      AND captured_on = (SELECT max(captured_on) FROM buzz_snapshots WHERE drama_id = ${dramaId})
    ORDER BY rank
  `;
  const BOARD_LABEL: Record<string, string> = { hot: "热播榜", new: "新剧榜", "hot-search": "热搜榜", "must-watch": "必看榜", followed: "收藏榜" };
  const KIND_LABEL: Record<string, string> = { real: "真人剧", ai: "AI剧", comic: "漫剧", all: "全部" };
  const boardsLabel = boards.map((b) => `${KIND_LABEL[b.kind] ?? b.kind}${BOARD_LABEL[b.board] ?? b.board}第 ${b.rank} 名`).join("、");

  const input: BreakdownInput = {
    title: row.title,
    heat: row.heat, rating: row.rating, favorites: row.favorites, likes: row.likes,
    category: row.category, tags: row.tags ?? [], actors: row.actors ?? [],
    synopsis: row.synopsis, boardsLabel,
  };
  const fp = fingerprint(input);

  if (!force) {
    const cached = await sql<{ fingerprint: string; verdict: string; hooks: unknown; formula: unknown; audience: unknown; risks: string | null }[]>`
      SELECT fingerprint, verdict, hooks, formula, audience, risks FROM buzz_breakdowns WHERE drama_id = ${dramaId}
    `;
    const c = cached[0];
    if (c && c.fingerprint === fp) {
      return {
        data: {
          verdict: c.verdict,
          hooks: c.hooks as Breakdown["hooks"],
          formula: c.formula as Breakdown["formula"],
          audience: c.audience as Breakdown["audience"],
          risks: c.risks ?? "",
        },
        reused: true,
      };
    }
  }

  const user = [
    `请拆解这部正在红果榜上的短剧：${input.title}`,
    "",
    "【真实数据】",
    factsOf(input),
    ...(input.synopsis ? ["", "【剧情简介】", input.synopsis] : ["", "（暂无剧情简介：只依据题材与数据判断，不要编造情节。）"]),
    "",
    "请给出：为什么它能火、有哪些可复用的创作公式、它满足了谁的什么情绪，以及可能的风险。",
  ].join("\n");

  const res = await chatJson({
    model: "default",
    purpose: "drama-hongguo-breakdown",
    subject: dramaId,
    promptVersion: PROMPT_VERSION,
    system: SYSTEM,
    user,
    schema: BreakdownSchema,
    temperature: 0.6,
    maxTokens: 1500,
  });

  const d = res.data;
  await sql`
    INSERT INTO buzz_breakdowns (drama_id, fingerprint, model, verdict, hooks, formula, audience, risks, raw, prompt_version, generated_at)
    VALUES (${dramaId}, ${fp}, ${res.model}, ${d.verdict},
            ${sql.json(d.hooks as never)}, ${sql.json(d.formula as never)}, ${sql.json(d.audience as never)},
            ${d.risks}, ${sql.json(d as never)}, ${PROMPT_VERSION}, now())
    ON CONFLICT (drama_id) DO UPDATE SET
      fingerprint = EXCLUDED.fingerprint, model = EXCLUDED.model, verdict = EXCLUDED.verdict,
      hooks = EXCLUDED.hooks, formula = EXCLUDED.formula, audience = EXCLUDED.audience,
      risks = EXCLUDED.risks, raw = EXCLUDED.raw, prompt_version = EXCLUDED.prompt_version,
      generated_at = now()
  `;
  return { data: d, reused: false };
}

/**
 * 给「热播榜前 N」补拆解：热播榜最能代表当下在看的剧。
 * 只处理还没有拆解记录的，避免重复花钱。
 */
export async function fillBreakdowns(limit = 12): Promise<{ done: string[]; failed: string[] }> {
  const need = await sql<Array<{ id: string; title: string }>>`
    SELECT d.id, d.title
    FROM buzz_dramas d
    JOIN buzz_snapshots s ON s.drama_id = d.id
    LEFT JOIN buzz_breakdowns b ON b.drama_id = d.id
    WHERE s.board = 'hot'
      AND s.captured_on = (SELECT max(captured_on) FROM buzz_snapshots)
      AND b.drama_id IS NULL
    GROUP BY d.id, d.title
    ORDER BY MIN(s.rank)
    LIMIT ${limit}
  `;
  const done: string[] = [];
  const failed: string[] = [];
  for (const r of need) {
    try {
      await breakdownOf(r.id);
      done.push(r.title);
    } catch (e) {
      failed.push(`${r.title}: ${(e as Error).message.slice(0, 80)}`);
    }
  }
  return { done, failed };
}