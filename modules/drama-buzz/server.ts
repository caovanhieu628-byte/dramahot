// 短剧榜模块的后端插口：接口、每日定时采集、Agent/MCP 工具。
import type { ServerModule } from "@aihot/backend/modules";
import { defineServerModule } from "@aihot/backend/modules";
import { z } from "zod";
import { sendProblem, strictQuery, weakEtag } from "../../apps/api/src/http/respond.ts";
import { loadBoard, loadBoardIndex, loadDrama } from "./store.ts";
import type { BoardKey, KindKey } from "./collect.ts";

const CACHE = "public, max-age=900, s-maxage=3600, stale-while-revalidate=7200";

const BOARDS = new Set(["hot", "new", "hot-search", "must-watch", "followed"]);
const KINDS = new Set(["real", "ai", "comic"]);

const serverModule: ServerModule = defineServerModule({
  name: "drama-buzz",

  http(app) {
    // 榜单列表：不带参数返回各榜概况；带 board/kind 返回该榜最新一天
    app.get("/api/site/drama-buzz", async (req, reply) => {
      let q: Record<string, string>;
      try {
        q = strictQuery(req, ["board", "kind", "limit"]);
      } catch {
        return sendProblem(req, reply, { status: 400, code: "bad_query", detail: "Unsupported query parameter." });
      }
      const board = q.board as BoardKey | undefined;
      const kind = q.kind as KindKey | undefined;
      if (board && !BOARDS.has(board)) {
        return sendProblem(req, reply, { status: 404, code: "no_such_board", detail: `Unknown board: ${board}` });
      }
      if (kind && !KINDS.has(kind)) {
        return sendProblem(req, reply, { status: 404, code: "no_such_kind", detail: `Unknown kind: ${kind}` });
      }
      const limit = Math.min(30, Math.max(1, Number(q.limit ?? 20) || 20));
      const body = board && kind ? await loadBoard(board, kind, limit) : { boards: await loadBoardIndex() };
      const etag = weakEtag("drama-buzz", JSON.stringify(body));
      if (req.headers["if-none-match"] === etag) return reply.code(304).header("ETag", etag).send();
      return reply.header("ETag", etag).header("Cache-Control", CACHE).send(body);
    });

    // 单剧：榜单数据 + 在榜情况 + 拆解
    app.get<{ Params: { id: string } }>("/api/site/drama-buzz/:id", async (req, reply) => {
      const body = await loadDrama(req.params.id);
      if (!body) return sendProblem(req, reply, { status: 404, code: "not_found", detail: "No such drama." });
      const etag = weakEtag("drama-buzz-detail", JSON.stringify(body));
      if (req.headers["if-none-match"] === etag) return reply.code(304).header("ETag", etag).send();
      return reply.header("ETag", etag).header("Cache-Control", CACHE).send(body);
    });
  },

  // 每天 09:20 抓红果榜并补拆解。排在日报（08:00）、走势（08:10）之后，错开模型调用高峰。
  schedules: [
    {
      name: "drama-buzz.daily",
      cron: "20 9 * * *",
      missed: "once",
      run: async () => {
        const { collectAll } = await import("./collect.ts");
        const collected = await collectAll();
        let breakdowns: { done: string[] } | null = null;
        if (process.env.MODEL_CALLS_ENABLED !== "false") {
          const { fillBreakdowns } = await import("./breakdown.ts");
          breakdowns = await fillBreakdowns(12);
        }
        return { collected, breakdowns };
      },
    },
  ],

  agent: {
    abilities: [
      {
        path: "/drama-buzz",
        title: "短剧榜",
        ask: "现在什么短剧在火、为什么火",
        etagPrefix: "drama-buzz-md",
        cacheControl: CACHE,
        answer: async () => {
          const lines = [
            "# 短剧榜（红果短剧官网公开榜单）",
            "",
            "数据来自红果站内热度排序，每天更新；与其它平台的数字不可直接横比。",
            "",
          ];
          for (const kind of ["real", "ai", "comic"] as const) {
            const v = await loadBoard("hot", kind, 10);
            if (!v.entries.length) continue;
            const label = kind === "real" ? "真人剧" : kind === "ai" ? "AI剧" : "漫剧";
            lines.push(`## ${label}热播榜（${v.day}）`, "");
            for (const e of v.entries) {
              const nums = [
                e.heat != null ? `热度 ${e.heat} 万` : null,
                e.rating != null ? `评分 ${e.rating}` : null,
                e.category,
              ].filter(Boolean).join("，");
              lines.push(`${e.rank}. ${e.title}${nums ? `（${nums}）` : ""}${e.breakdown ? `——${e.breakdown.verdict}` : ""}`);
            }
            lines.push("");
          }
          return lines.join("\n");
        },
        mcp: {
          tool: "get_drama_rank",
          use: "for the current short-drama chart",
          description: "红果短剧官网的公开榜单：真人剧/AI剧/漫剧的热播、新剧、热搜、必看、收藏榜。含热度、评分与剧情简介。",
          input: z.object({
            board: z.enum(["hot", "new", "hot-search", "must-watch", "followed"]).optional(),
            kind: z.enum(["real", "ai", "comic"]).optional(),
          }),
          run: async (args) => {
            const board = (args.board as BoardKey) ?? "hot";
            const kind = (args.kind as KindKey) ?? "real";
            const view = await loadBoard(board, kind, 10);
            const text = view.entries
              .map((e) => `${e.rank}. ${e.title}${e.heat != null ? ` — 热度 ${e.heat} 万` : ""}${e.rating != null ? `，评分 ${e.rating}` : ""}`)
              .join("\n");
            return { text, structured: { board, kind, day: view.day, entries: view.entries } };
          },
        },
      },
    ],
  },
});

export default serverModule;