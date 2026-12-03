// 走势页的纯计算：把热度序列读成「刚爆」还是「已过峰」，并给事件归类。
// 不含 JSX，路由与展示层共用同一份判断，避免两处各算一遍。
import type { HotEntryView } from "@aihot/contracts/site";
import { evidenceOf } from "../evidence";

/** 距峰值的判断：读者关心现在还在冲，还是已从高点回落。 */
export function shapeOf(e: HotEntryView) {
  const seen = e.spark.filter((v): v is number => v !== null);
  if (!seen.length) return { key: "empty" as const, drop: 0, peak: 0, last: 0 };
  const peak = Math.max(...seen);
  const last = seen[seen.length - 1]!;
  const drop = peak > 0 ? ((last - peak) / peak) * 100 : 0;
  if (drop > -5) return { key: "peak" as const, drop, peak, last };
  if (drop > -35) return { key: "cooling" as const, drop, peak, last };
  return { key: "settled" as const, drop, peak, last };
}

/** 按内容类型分组——读者先想知道「哪类事在热」，而不是逐条读。 */
export function kindOf(title: string) {
  if (/治理|备案|监管|政策|下架|非法|低俗|审核/.test(title)) return "policy" as const;
  if (/发布|模型|Seed|Step|文心|语音|TTS|Audio|开源/.test(title)) return "model" as const;
  return "hit" as const;
}

/** 有真实报道截图的事件排在分组前面：一打开就能看到图，而不是先读一串标题。 */
export function withImagesFirst(rows: HotEntryView[]) {
  return [...rows].sort((a, b) => {
    const ai = evidenceOf(a.story.publicId)?.image ? 0 : 1;
    const bi = evidenceOf(b.story.publicId)?.image ? 0 : 1;
    return ai - bi || a.rank - b.rank;
  });
}