// 短剧榜展示层。放在 web/ 下是框架约定：Tailwind 只扫描 modules/*/{web.tsx,web/**}。
import type { BoardView, RankEntry } from "../store";

const BOARD_TABS = [
  { key: "hot", label: "热播榜" },
  { key: "new", label: "新剧榜" },
  { key: "hot-search", label: "热搜榜" },
  { key: "must-watch", label: "必看榜" },
  { key: "followed", label: "收藏榜" },
];
const KIND_TABS = [
  { key: "real", label: "真人剧" },
  { key: "ai", label: "AI 剧" },
  { key: "comic", label: "漫剧" },
];

function wan(v: number | null): string {
  if (v == null) return "—";
  return `${v >= 100 ? Math.round(v) : v} 万`;
}

/** 名次变化：升为红、降为绿。 */
function RankDelta({ d }: { d: number | null }) {
  if (d === null) return <span className="text-ui-micro-6 text-ink-4">新</span>;
  if (d === 0) return <span className="text-ui-micro-6 text-ink-4">—</span>;
  const up = d > 0;
  return (
    <span className={`num text-ui-micro-6 ${up ? "text-hot" : "text-emerald-600 dark:text-emerald-400"}`}>
      {up ? "↑" : "↓"}{Math.abs(d)}
    </span>
  );
}

function Bloom({ p, alt }: { p: string | null; alt: string }) {
  // 显式同时给宽与高：只写 aspect 时，flex 行里有长标题会把图拉高（实测 320px 下变成 40x158）
  if (!p) return <div className="h-[60px] w-[40px] shrink-0 rounded-[5px] bg-bg-sunk sm:h-[69px] sm:w-[46px]" />;
  return (
    <img
      src={p}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className="h-[60px] w-[40px] shrink-0 self-start rounded-[5px] object-cover ring-1 ring-line sm:h-[69px] sm:w-[46px]"
    />
  );
}

/** 一条剧：名次、海报、剧名、热度/评分/收藏、题材演员、拆解结论。 */
function Row({ e }: { e: RankEntry }) {
  return (
    <article className="border-b border-line-soft py-3 last:border-0">
      <a href={`/buzz/${encodeURIComponent(e.id)}`} className="group block">
        <div className="flex gap-3">
          <span className={`num mt-1 w-5 shrink-0 text-center text-ui-label-lg font-bold ${e.rank <= 3 ? "text-hot" : "text-ink-4"}`}>
            {e.rank}
          </span>
          <Bloom p={e.posterUrl} alt={`${e.title} 海报`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1.5">
              <h3 className="min-w-0 flex-1 text-ui-body-sm font-semibold leading-snug text-ink group-hover:text-hot">
                {e.title}
              </h3>
              <RankDelta d={e.rankDelta} />
            </div>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-ui-caption-sm text-ink-4">
              <span className="num font-semibold text-hot">{wan(e.heat)}</span>
              {e.rating != null && <span className="num">{e.rating} 分</span>}
              {e.favorites != null && <span className="num">收藏 {wan(e.favorites)}</span>}
              {e.likes != null && <span className="num">点赞 {wan(e.likes)}</span>}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-ui-caption-sm text-ink-4">
              {e.category && <span className="rounded-[5px] bg-line-soft px-1.5 py-px text-ink-3">{e.category}</span>}
              {e.actors.slice(0, 2).map((a) => <span key={a} className="text-ink-3">{a}</span>)}
            </p>
            {e.breakdown && (
              <p className="mt-1.5 border-l-2 border-hot/30 pl-2 text-ui-caption-sm leading-relaxed text-ink-2">
                {e.breakdown.verdict}
              </p>
            )}
          </div>
        </div>
      </a>
    </article>
  );
}

export function BuzzView({
  view,
  boards,
}: {
  view: BoardView;
  boards: Array<{ board: string; kind: string; day: string; count: number }>;
}) {
  const has = (b: string, k: string) => boards.some((x) => x.board === b && x.kind === k);
  const link = (b: string, k: string) => `/buzz?board=${b}&kind=${k}`;

  return (
    <>
      <header className="pb-3 pt-0.5 lg:pb-4 lg:pt-1">
        <h1 data-page-title="" className="text-ui-title-5 font-bold leading-[1.25] tracking-[-0.01em] text-ink lg:text-ui-title-2">
          短剧榜
        </h1>
        <p className="mt-1.5 max-w-[64ch] text-ui-caption-lg leading-relaxed text-ink-3 lg:text-ui-label-lg">
          大家在看的短剧，和它们为什么火。数据来自红果短剧官网公开榜单，每天更新；
          点开任意一部能看完整剧情与爆款拆解。
        </p>

        {/* 榜种 */}
        <nav aria-label="榜单种类" className="mt-3.5 flex flex-wrap gap-1.5">
          {BOARD_TABS.map((t) => {
            const active = t.key === view.board;
            const available = KIND_TABS.some((k) => has(t.key, k.key));
            if (!available) return null;
            return (
              <a
                key={t.key}
                href={link(t.key, view.kind)}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-ui-caption-sm transition-colors ${
                  active
                    ? "bg-accent/10 font-semibold text-hot ring-1 ring-inset ring-hot/25"
                    : "text-ink-3 ring-1 ring-inset ring-line hover:bg-bg-sunk hover:text-ink"
                }`}
              >
                {t.label}
              </a>
            );
          })}
        </nav>

        {/* 分类 */}
        <nav aria-label="剧目分类" className="mt-2 flex flex-wrap gap-1.5">
          {KIND_TABS.map((t) => {
            const active = t.key === view.kind;
            const available = has(view.board, t.key);
            return (
              <a
                key={t.key}
                href={available ? link(view.board, t.key) : undefined}
                aria-current={active ? "page" : undefined}
                aria-disabled={!available || undefined}
                className={`rounded-[6px] px-2.5 py-1 text-ui-caption-sm transition-colors ${
                  active
                    ? "bg-ink font-semibold text-bg"
                    : available
                      ? "text-ink-3 hover:bg-bg-sunk hover:text-ink"
                      : "cursor-not-allowed text-ink-4/50"
                }`}
              >
                {t.label}
              </a>
            );
          })}
        </nav>

        <p className="mt-2 text-ui-caption-sm text-ink-4">
          更新于 {view.day || "—"} · 共 {view.entries.length} 部
        </p>
      </header>

      {view.entries.length === 0 ? (
        <div className="card rounded-sheet p-8 text-center text-ui-body-sm text-ink-3">
          这个榜单还没有数据。采集每天跑一次，下一次抓取后就会出现。
        </div>
      ) : (
        <div>
          {view.entries.map((e) => (
            <Row key={e.id} e={e} />
          ))}
        </div>
      )}

      <footer className="mt-8 border-t border-line pt-4 text-ui-caption leading-relaxed text-ink-4">
        <p>
          数据来源：红果短剧官网公开榜单（热播 / 新剧 / 热搜 / 必看 / 收藏 × 真人剧 / AI 剧 / 漫剧），
          每天抓取一次。热度、评分、收藏、点赞与剧情简介均为红果站方口径，与其它平台的数字不可直接横比。
        </p>
        <p className="mt-2">
          拆解由模型依据上述真实数据与剧情简介生成，简介未涉及的情节不会写入；没有简介的条目会明确标注依据有限。
          名次变化（↑↓）与上一份榜单快照比较，首次上榜显示「新」。
        </p>
      </footer>
    </>
  );
}