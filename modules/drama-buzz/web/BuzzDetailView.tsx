// 单剧详情：红果榜单数据 + 完整剧情 + 爆款拆解。
import type { RankEntry } from "../store";

const BOARD_LABEL: Record<string, string> = { hot: "热播榜", new: "新剧榜", "hot-search": "热搜榜", "must-watch": "必看榜", followed: "收藏榜" };
const KIND_LABEL: Record<string, string> = { real: "真人剧", ai: "AI剧", comic: "漫剧", all: "全部" };

function wan(v: number | null): string {
  if (v == null) return "—";
  return `${v >= 100 ? Math.round(v) : v} 万`;
}

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line-soft py-2 last:border-0">
      <dt className="text-ui-caption-lg text-ink-3">{k}</dt>
      <dd className={`num text-ui-body-sm font-semibold ${accent ? "text-hot" : "text-ink"}`}>{v}</dd>
    </div>
  );
}

export function BuzzDetailView({
  detail,
}: {
  detail: { entry: RankEntry; appearances: Array<{ board: string; kind: string; rank: number }> };
}) {
  const { entry: e, appearances } = detail;
  const b = e.breakdown;

  return (
    <>
      <nav className="mb-3 text-ui-caption-sm text-ink-4">
        <a href="/buzz" className="hover:text-hot">短剧榜</a>
        <span className="mx-1.5">/</span>
        <span className="text-ink-3">{e.title}</span>
      </nav>

      <header className="flex gap-4 pb-5">
        {e.posterUrl ? (
          <img
            src={e.posterUrl}
            alt={`${e.title} 海报`}
            referrerPolicy="no-referrer"
            className="aspect-[2/3] w-[88px] shrink-0 rounded-[8px] object-cover ring-1 ring-line sm:w-[104px]"
          />
        ) : (
          <div className="aspect-[2/3] w-[88px] shrink-0 rounded-[8px] bg-bg-sunk sm:w-[104px]" />
        )}
        <div className="min-w-0">
          <h1 data-page-title="" className="text-ui-title-6 font-bold leading-snug text-ink lg:text-ui-title-4">
            {e.title}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-ui-caption-sm text-ink-4">
            {appearances.slice(0, 3).map((a) => (
              <span key={`${a.board}-${a.kind}`} className="rounded-[5px] bg-accent/10 px-1.5 py-px font-semibold text-hot">
                {KIND_LABEL[a.kind] ?? a.kind}{BOARD_LABEL[a.board] ?? a.board} 第 {a.rank}
              </span>
            ))}
            {e.category && <span className="rounded-[5px] bg-line-soft px-1.5 py-px text-ink-3">{e.category}</span>}
          </p>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <div>
              <span className="num text-ui-title-6 font-bold text-hot lg:text-ui-title-5">{wan(e.heat)}</span>
              <span className="ml-1 text-ui-caption-sm text-ink-4">热度</span>
            </div>
            {e.rating != null && (
              <div>
                <span className="num text-ui-title-6 font-bold text-ink lg:text-ui-title-5">{e.rating}</span>
                <span className="ml-1 text-ui-caption-sm text-ink-4">评分</span>
              </div>
            )}
            {e.favorites != null && (
              <div>
                <span className="num text-ui-title-6 font-bold text-ink lg:text-ui-title-5">{wan(e.favorites)}</span>
                <span className="ml-1 text-ui-caption-sm text-ink-4">收藏</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_250px] lg:items-start">
        <div className="min-w-0">
          <section aria-label="剧情" className="mb-6">
            <h2 className="mb-2 text-ui-label-lg font-bold text-ink">剧情</h2>
            {e.synopsis ? (
              <p className="text-ui-body-sm leading-relaxed text-ink-2">{e.synopsis}</p>
            ) : (
              <p className="rounded-sheet bg-bg-sunk px-3.5 py-3 text-ui-caption-lg leading-relaxed text-ink-3">
                红果这一页没有提供剧情简介。下面的拆解只依据题材与榜单数据，不涉及具体情节。
              </p>
            )}
          </section>

          <section aria-label="爆款拆解" className="mb-6">
            <h2 className="mb-2 text-ui-label-lg font-bold text-ink">为什么能火</h2>
            {!b ? (
              <p className="rounded-sheet bg-bg-sunk px-3.5 py-3 text-ui-caption-lg leading-relaxed text-ink-3">
                这部剧还没有拆解。系统每天给热播榜上的剧生成拆解，前面名次会优先补上。
              </p>
            ) : (
              <div className="space-y-5">
                <p className="rounded-sheet border-l-[3px] border-hot bg-accent-soft/40 px-3.5 py-3 text-ui-body-sm font-medium leading-relaxed text-ink">
                  {b.verdict}
                </p>

                {b.hooks.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-ui-label font-semibold text-ink">爽点与钩子</h3>
                    <ul className="space-y-2.5">
                      {b.hooks.map((h, i) => (
                        <li key={i} className="rounded-sheet border border-line bg-surface px-3.5 py-3">
                          <p className="text-ui-body-sm font-semibold leading-snug text-ink">{h.point}</p>
                          <p className="mt-1 text-ui-caption-lg leading-relaxed text-ink-3">{h.why}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {b.formula.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-ui-label font-semibold text-ink">能复用的公式</h3>
                    <ol className="space-y-2.5">
                      {b.formula.map((f, i) => (
                        <li key={i} className="flex gap-3">
                          <span className="num mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-ui-micro-6 font-bold text-hot">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-ui-body-sm font-semibold leading-snug text-ink">{f.name}</p>
                            <p className="mt-0.5 text-ui-caption-lg leading-relaxed text-ink-3">{f.note}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {b.audience.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-ui-label font-semibold text-ink">谁在看、图什么</h3>
                    <ul className="space-y-2">
                      {b.audience.map((a, i) => (
                        <li key={i} className="text-ui-caption-lg leading-relaxed text-ink-2">
                          <span className="font-semibold text-ink">{a.who}</span>
                          <span className="text-ink-4">　{a.feeling}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {b.risks && (
                  <div>
                    <h3 className="mb-1.5 text-ui-label font-semibold text-ink">风险</h3>
                    <p className="text-ui-caption-lg leading-relaxed text-ink-3">{b.risks}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <aside className="rounded-sheet border border-line bg-surface p-4 lg:sticky lg:top-4">
          <h2 className="mb-1.5 text-ui-label font-bold text-ink">榜单数据</h2>
          <dl className="text-ui-caption-lg">
            <Row k="红果热度" v={wan(e.heat)} accent />
            <Row k="评分" v={e.rating != null ? String(e.rating) : "—"} />
            <Row k="收藏" v={wan(e.favorites)} />
            <Row k="点赞" v={wan(e.likes)} />
            <Row k="题材" v={e.category ?? "—"} />
          </dl>

          {e.actors.length > 0 && (
            <div className="mt-3 border-t border-line-soft pt-3">
              <p className="mb-1.5 text-ui-caption-sm text-ink-4">主演</p>
              <p className="text-ui-caption-lg text-ink-2">{e.actors.join("、")}</p>
            </div>
          )}

          {appearances.length > 0 && (
            <div className="mt-3 border-t border-line-soft pt-3">
              <p className="mb-1.5 text-ui-caption-sm text-ink-4">在榜情况</p>
              <ul className="space-y-1 text-ui-caption-sm text-ink-3">
                {appearances.map((a) => (
                  <li key={`${a.board}-${a.kind}`}>
                    {KIND_LABEL[a.kind] ?? a.kind}{BOARD_LABEL[a.board] ?? a.board}　第 {a.rank} 名
                  </li>
                ))}
              </ul>
            </div>
          )}

          {b?.generatedAt && (
            <p className="mt-3.5 border-t border-line-soft pt-3 text-ui-micro-6 leading-relaxed text-ink-4">
              拆解生成于 {new Date(b.generatedAt).toLocaleDateString("zh-CN")}，依据当时的数据与简介。
            </p>
          )}
        </aside>
      </div>

      <footer className="mt-8 border-t border-line pt-4 text-ui-caption leading-relaxed text-ink-4">
        <p>
          数据来自红果短剧官网公开榜单与剧目页；热度、评分、收藏、点赞均为红果站方口径，与其它平台不可直接横比。
          拆解由模型依据这些真实数据与剧情简介生成。
        </p>
      </footer>
    </>
  );
}