// 榜单读取层：给页面与接口用，只读 buzz_* 表。
import { sql } from "@aihot/backend/db";
import { BOARDS, KINDS, type BoardKey, type KindKey } from "./collect.ts";
import type { Breakdown } from "./breakdown.ts";

export interface RankEntry {
  id: string;
  title: string;
  rank: number;
  heat: number | null;
  rating: number | null;
  favorites: number | null;
  likes: number | null;
  category: string | null;
  tags: string[];
  actors: string[];
  synopsis: string | null;
  posterUrl: string | null;
  /** 名次变化：与上一份同榜单快照比，升为正、降为负；新上榜为 null。 */
  rankDelta: number | null;
  /** 热度变化（万）：与上一份快照比。 */
  heatDelta: number | null;
  breakdown: (Breakdown & { generatedAt: string }) | null;
}

export interface BoardView {
  board: BoardKey;
  kind: KindKey;
  day: string;
  entries: RankEntry[];
}

/** 一个榜单的最新一天。 */
export async function loadBoard(board: BoardKey, kind: KindKey, limit = 20): Promise<BoardView> {
  const rows = await sql<Array<Record<string, unknown>>>`
    WITH latest AS (
      SELECT max(captured_on) AS d FROM buzz_snapshots WHERE board = ${board} AND kind = ${kind}
    )
    SELECT s.rank, d.id, d.title, s.heat, s.rating, s.favorites, s.likes,
           d.category, d.tags, d.actors, d.synopsis, COALESCE(d.poster_local, d.poster_url) AS "posterUrl",
           s.prev_rank AS "prevRank", s.prev_heat AS "prevHeat",
           b.verdict, b.hooks, b.formula, b.audience, b.risks, b.generated_at
    FROM buzz_snapshots s
    JOIN buzz_dramas d ON d.id = s.drama_id
    JOIN latest ON s.captured_on = latest.d
    LEFT JOIN buzz_breakdowns b ON b.drama_id = d.id
    WHERE s.board = ${board} AND s.kind = ${kind}
    ORDER BY s.rank
    LIMIT ${limit}
  `;
  const entries = rows.map((r) => toEntry(r));
  const dayRow = await sql<{ d: string | null }[]>`
    SELECT max(captured_on)::text AS d FROM buzz_snapshots WHERE board = ${board} AND kind = ${kind}
  `;
  return { board, kind, day: dayRow[0]?.d ?? "", entries };
}

function toEntry(r: Record<string, unknown>): RankEntry {
  const prevRank = r.prevRank as number | null;
  const rank = r.rank as number;
  const heat = r.heat as number | null;
  const prevHeat = r.prevHeat as number | null;
  const verdict = r.verdict as string | null;
  return {
    id: r.id as string,
    title: r.title as string,
    rank,
    heat,
    rating: r.rating as number | null,
    favorites: r.favorites as number | null,
    likes: r.likes as number | null,
    category: r.category as string | null,
    tags: (r.tags as string[]) ?? [],
    actors: (r.actors as string[]) ?? [],
    synopsis: r.synopsis as string | null,
    posterUrl: r.posterUrl as string | null,
    rankDelta: prevRank === null || prevRank === undefined ? null : prevRank - rank,
    heatDelta: heat !== null && prevHeat !== null ? Math.round((heat - prevHeat) * 10) / 10 : null,
    breakdown: verdict
      ? {
          verdict,
          hooks: (r.hooks ?? []) as Breakdown["hooks"],
          formula: (r.formula ?? []) as Breakdown["formula"],
          audience: (r.audience ?? []) as Breakdown["audience"],
          risks: (r.risks as string) ?? "",
          generatedAt: (r.generated_at as Date)?.toISOString() ?? "",
        }
      : null,
  };
}

/** 各榜单的现况：有没有数据、哪一天，给页面选榜用。 */
export async function loadBoardIndex(): Promise<Array<{ board: BoardKey; kind: KindKey; day: string; count: number }>> {
  const rows = await sql<Array<{ board: BoardKey; kind: KindKey; day: string; count: number }>>`
    SELECT s.board, s.kind, max(s.captured_on)::text AS day, count(*)::int AS count
    FROM buzz_snapshots s
    WHERE s.captured_on = (SELECT max(captured_on) FROM buzz_snapshots x WHERE x.board = s.board AND x.kind = s.kind)
    GROUP BY s.board, s.kind
  `;
  return rows;
}

/** 榜单与分类的中文名，给页面与 Agent 用。 */
export function labels(): { boards: Array<{ key: string; label: string }>; kinds: Array<{ key: string; label: string }> } {
  return {
    boards: Object.entries(BOARDS).map(([key, label]) => ({ key, label })),
    kinds: Object.entries(KINDS).map(([key, label]) => ({ key, label })),
  };
}

/** 单剧详情：跨榜名次 + 指标 + 拆解。 */
export async function loadDrama(id: string): Promise<{
  entry: RankEntry;
  appearances: Array<{ board: BoardKey; kind: KindKey; rank: number }>;
} | null> {
  const rows = await sql<Array<Record<string, unknown>>>`
    SELECT s.rank, d.id, d.title, s.heat, s.rating, s.favorites, s.likes,
           d.category, d.tags, d.actors, d.synopsis, COALESCE(d.poster_local, d.poster_url) AS "posterUrl",
           s.prev_rank AS "prevRank", s.prev_heat AS "prevHeat",
           b.verdict, b.hooks, b.formula, b.audience, b.risks, b.generated_at
    FROM buzz_snapshots s
    JOIN buzz_dramas d ON d.id = s.drama_id
    LEFT JOIN buzz_breakdowns b ON b.drama_id = d.id
    WHERE s.drama_id = ${id}
    ORDER BY s.captured_on DESC, s.rank ASC LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const apps = await sql<Array<{ board: BoardKey; kind: KindKey; rank: number }>>`
    SELECT board, kind, rank FROM buzz_snapshots
    WHERE drama_id = ${id}
      AND captured_on = (SELECT max(captured_on) FROM buzz_snapshots WHERE drama_id = ${id})
    ORDER BY board, kind
  `;
  return { entry: toEntry(row), appearances: apps };
}