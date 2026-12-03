// 走势页的展示层。放在 web/ 下是框架约定：Tailwind 的扫描范围是
// modules/*/{web.tsx,web/**}，这里写的 class 才会生成成 CSS。routes/ 只负责取数。
import type { HotEntryView, HotResponse } from "@aihot/contracts/site";
import { Sparkline } from "../../../apps/web/app/features/hot/Sparkline";
import { EmptyState } from "../../../apps/web/app/components/ui/Page";
import { monthDayTime } from "../../../apps/web/app/lib/format";
import { useT } from "../../../apps/web/app/lib/i18n";
import { evidenceOf } from "../evidence";
import { kindOf, shapeOf, withImagesFirst } from "./shape";

export function TrendsView({ hot }: { hot: HotResponse }) {
  const t = useT();

  const entries = hot.entries;
  const atPeak = entries.filter((e) => shapeOf(e).key === "peak").length;
  const reports = entries.reduce((sum, e) => sum + e.sourceCount, 0);
  const pictured = entries.filter((e) => evidenceOf(e.story.publicId)?.image).length;

  const KINDS = [
    { key: "policy" as const, label: t("政策与监管", "Policy & regulation"), hint: t("方向性变化，影响所有制作方", "Directional changes that affect every producer") },
    { key: "model" as const, label: t("模型与工具", "Models & tools"), hint: t("能改变制作成本与效率", "Changes production cost and speed") },
    { key: "hit" as const, label: t("行业与爆款", "Market & hits"), hint: t("平台、数据与作品表现", "Platforms, data and how titles perform") },
  ];

  return (
    <>
      <header className="pb-4 pt-0.5 lg:pb-6 lg:pt-1">
        <h1 data-page-title="" className="text-ui-title-5 font-bold leading-[1.25] tracking-[-0.01em] text-ink lg:text-ui-title-2">
          {t("热度走势", "Heat trends")}
        </h1>
        <p className="mt-1.5 text-ui-caption-lg leading-relaxed text-ink-3 lg:text-ui-label-lg">
          {t(
            <>过去 24 小时，有 {entries.length} 件事在传。曲线是这件事被引用报道的热度——看形状就知道是刚爆出来，还是已经过了峰。</>,
            <>
              Over the last 24 hours {entries.length} stories are circulating. Each curve is the heat of the reports citing it:
              its shape shows whether it just broke or is already past its peak.
            </>,
          )}
        </p>

        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3 lg:mt-5">
          <div>
            <dd className="num text-ui-title-5 font-bold leading-none text-hot lg:text-ui-title-4">{atPeak}</dd>
            <dt className="mt-1 text-ui-caption text-ink-4">{t("仍在峰值", "At peak")}</dt>
          </div>
          <div>
            <dd className="num text-ui-title-5 font-bold leading-none text-ink lg:text-ui-title-4">{entries.length - atPeak}</dd>
            <dt className="mt-1 text-ui-caption text-ink-4">{t("已过峰回落", "Past peak")}</dt>
          </div>
          <div>
            <dd className="num text-ui-title-5 font-bold leading-none text-ink lg:text-ui-title-4">{reports}</dd>
            <dt className="mt-1 text-ui-caption text-ink-4">{t("引用的报道篇数", "Reports cited")}</dt>
          </div>
          {hot.computedAt && (
            <div>
              <dd className="num text-ui-title-5 font-bold leading-none text-ink lg:text-ui-title-4">{monthDayTime(hot.computedAt)}</dd>
              <dt className="mt-1 text-ui-caption text-ink-4">{t("数据更新", "Updated")}</dt>
            </div>
          )}
        </dl>
      </header>

      {!entries.length ? (
        <div className="card rounded-sheet">
          <EmptyState title={t("暂时没有走势", "No trends yet")}>
            {t("还没有足够多来源共同讨论的事件。", "No story is being discussed by enough sources yet.")}
          </EmptyState>
        </div>
      ) : (
        KINDS.map((kind) => {
          const rows = withImagesFirst(entries.filter((e) => kindOf(e.story.title) === kind.key));
          if (!rows.length) return null;
          return (
            <section key={kind.key} aria-label={kind.label} className="mb-8">
              <div className="mb-2 flex items-baseline gap-2.5 border-b border-line pb-2">
                <h2 className="text-ui-label-lg font-bold text-ink">{kind.label}</h2>
                <span className="num text-ui-caption text-ink-4">{rows.length}</span>
                <span className="ml-auto hidden text-ui-caption text-ink-4 sm:block">{kind.hint}</span>
              </div>
              {rows.map((e) => (
                <TrendRow key={e.rank} entry={e} />
              ))}
            </section>
          );
        })
      )}

      <footer className="mt-8 border-t border-line pt-4 text-ui-caption leading-relaxed text-ink-4">
        <p>
          {t(
            <>热度按 48 小时内引用同一事件的独立信源与报道篇数、以小时衰减加权计算；曲线只画可比时段，某个小时没有可比样本时断开，不按 0 处理。右侧百分比是距本事件峰值的变化，不是日环比。</>,
            <>
              Heat counts the independent sources and reports citing a story within 48 hours, weighted by an hourly decay.
              The curve draws only comparable hours and breaks rather than reading zero where there is none. The percentage is
              the change from this story&apos;s own peak, not a day-over-day figure.
            </>,
          )}
        </p>
        <p className="mt-2">
          {t(
            <>
              数字与来源均为站内实际抓取结果。{pictured} 条事件附有报道截图（取自各条报道页面本身）与原文链接，点「看依据」即可逐条核对；没有核实到截图的事件只显示文字与原文，不配示意图。
            </>,
            <>
              Figures and sources come from collected reports. {pictured} stories carry a screenshot taken from the reports
              themselves plus a link to the original; open “Evidence” to check each. Stories without a verified screenshot
              show text and the original only — no stand-in image.
            </>,
          )}
        </p>
      </footer>
    </>
  );
}

/** 一条事件：排名、标题、曲线、热度，以及可展开的真实依据。 */
function TrendRow({ entry: e }: { entry: HotEntryView }) {
  const t = useT();
  const s = shapeOf(e);
  const ev = evidenceOf(e.story.publicId);

  return (
    <article className="border-b border-line-soft py-3 last:border-0">
      {/* 宽屏四列；窄屏两列，曲线与热度落到标题下方 */}
      <div className="grid grid-cols-[26px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[30px_minmax(0,1fr)_140px_76px] sm:gap-x-4">
        <span className={`num text-ui-caption font-bold ${e.rank <= 3 ? "text-hot" : "text-ink-4"}`}>{e.rank}</span>
        <div className="min-w-0">
          <h3 className="text-ui-body-sm font-semibold leading-snug text-ink line-clamp-2">{e.story.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-ui-caption-sm text-ink-4">
            {e.sourceNames.slice(0, 2).map((n) => (
              <span key={n} className="rounded-[5px] bg-line-soft px-1.5 py-px text-ink-3">{n}</span>
            ))}
            <span className="num">{t(`共 ${e.sourceCount} 篇报道`, `${e.sourceCount} reports`)}</span>
          </p>
        </div>
        <div className="col-start-2 sm:col-start-auto">
          <Sparkline values={e.spark} className="h-9 w-full sm:h-10" />
        </div>
        <div className="col-start-2 flex items-baseline gap-2 sm:col-start-auto sm:block sm:text-right">
          <span className="num text-ui-label-lg font-bold text-ink">{e.heat}</span>
          <span className={`num ml-1 text-ui-caption-sm ${s.key === "peak" ? "text-hot" : "text-ink-4"}`}>
            {s.key === "peak" ? t("峰值", "peak") : t(`↓ ${Math.abs(s.drop).toFixed(0)}%`, `↓ ${Math.abs(s.drop).toFixed(0)}%`)}
          </span>
        </div>
      </div>

      {/* 依据：真实报道截图 + 原文链接，点开才展开，不打断浏览曲线 */}
      {ev && (
        <details className="mt-2 sm:ml-[42px]">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-ui-caption-sm text-ink-3 transition-colors hover:text-hot">
            <span className="inline-block text-[9px]">▸</span>
            {t("看依据（截图与原文）", "Evidence: screenshot & original")}
          </summary>
          <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
            {ev.image && (
              <figure className="overflow-hidden rounded-[9px] border border-line bg-surface sm:w-[218px]">
                <img
                  src={ev.image}
                  alt={ev.caption ?? ""}
                  loading="lazy"
                  decoding="async"
                  className="block aspect-[16/9] w-full object-cover"
                />
                <figcaption className="border-t border-line px-2 py-1.5 text-ui-caption-sm leading-snug text-ink-4">
                  {ev.caption}
                </figcaption>
              </figure>
            )}
            <div className="min-w-0 text-ui-caption-lg leading-relaxed text-ink-2">
              <p className="font-medium text-ink">{ev.sourceTitle}</p>
              <a
                href={ev.url}
                target="_blank"
                rel="noopener"
                className="mt-1.5 inline-block break-all text-hot underline decoration-hot/30 underline-offset-2 hover:decoration-hot"
              >
                {ev.outlet} · {t("打开原文", "Open original")}
              </a>
              <p className="mt-2 flex flex-wrap gap-1.5 text-ui-caption-sm text-ink-4">
                {t("报道来源：", "Reported by: ")}
                {e.sourceNames.map((n) => (
                  <span key={n} className="rounded-[4px] bg-line-soft px-1.5 py-px text-ink-3">{n}</span>
                ))}
              </p>
            </div>
          </div>
        </details>
      )}
    </article>
  );
}