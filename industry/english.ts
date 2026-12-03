// 英文版用的行业词：类别、标签、主题和公司的英文名。键是 taxonomy.ts、topics.json 里的中文写法或 key；
// 换行业时和它们一起改。网页英文页和英文的公开接口都读这里，没写到的词照原样显示；tests/industry-english.standalone.test.ts 检查都写到了。
import type { CATEGORIES } from "./taxonomy.ts";

type CategoryKey = (typeof CATEGORIES)[number]["key"];

/** 类别：筛选标签、分类 RSS 标题、日报栏目。 */
export const CATEGORY_EN: Record<CategoryKey, { label: string; feedLabel: string; section: string }> = {
  industry: { label: "Industry", feedLabel: "Industry News", section: "Industry news" },
  platform: { label: "Platform & Pricing", feedLabel: "Platform & Pricing", section: "Platform & pricing" },
  models: { label: "Models", feedLabel: "Video & Gen Models", section: "Video & generation models" },
  hits: { label: "Hits", feedLabel: "Hits & Rankings", section: "Hits & breakdowns" },
  breakdown: { label: "Breakdowns", feedLabel: "Breakdowns", section: "Hits & breakdowns" },
  craft: { label: "Production", feedLabel: "Production & Craft", section: "Production & craft" },
};

/** 标签（含 TAG_DISPLAY 里给读者看的短词）。 */
export const TAG_EN: Record<string, string> = {
  模型发布: "Model releases", 平台政策: "Platform policy", "降价/成本": "Pricing", 降价与成本: "Pricing",
  爆款: "Hits", "榜单/数据": "Rankings", 榜单数据: "Rankings", 拆解: "Breakdowns", "教程/实践": "Tutorials", 教程: "Tutorials",
  "工具/产品": "Tools", 工具: "Tools", 行业动态: "Industry", "融资/并购": "Funding & M&A", 融资并购: "Funding & M&A",
  "政策/监管": "Policy", 政策监管: "Policy", 出海: "Going global", "现象/趋势": "Trends", 趋势: "Trends", 大佬观点: "Opinion", 其他: "Other",
  霸总: "Boss romance", 复仇: "Revenge", 重生逆袭: "Rebirth & comeback", 甜宠: "Sweet romance", 家庭现实: "Family drama",
  年代怀旧: "Period & nostalgia", 悬疑: "Suspense", 古装: "Costume", 玄幻修真: "Fantasy & cultivation", 漫剧: "Motion comic",
  仿真人AI剧: "AI live-action", 仿真人剧: "AI live-action", 女频: "Female-oriented", 男频: "Male-oriented", 银发: "Silver audience", 文旅: "Culture & tourism",
  IP改编: "IP adaptation", 角色一致性: "Character consistency", 分镜: "Storyboarding", 口型配音: "Lip-sync & dubbing", 提示词: "Prompting",
  工作流: "Workflow", 后期剪辑: "Post-production", 投流素材: "Ad creative",
};

/** 主题（topics.json 的 slug）：名字和一句话介绍。 */
export const TOPIC_EN: Record<string, { name: string; definition: string }> = {
  hongguo: { name: "Hongguo", definition: "Hongguo's revenue-share rules, guarantees and incentives, AI-drama policy, rankings and user scale." },
  douyin: { name: "Douyin Short Drama", definition: "Douyin's creator policy, ad buying and supply scale, plus content moderation and takedowns." },
  kuaishou: { name: "Kuaishou", definition: "Kuaishou's short-drama programs and revenue share, plus its moves in Kling and going global." },
  bytedance: { name: "ByteDance / Fanqie", definition: "ByteDance's chain from Fanqie IP and Seedance generation to Hongguo distribution, and its overseas apps." },
  tencent: { name: "Tencent", definition: "Tencent Video and 十分剧场's short-drama layout, WeChat short drama and Hunyuan's video-generation progress." },
  reelshort: { name: "ReelShort", definition: "Crazy Maple Studio's ReelShort and the overseas short-drama competition." },
  dramabox: { name: "DramaBox / Dianzhong", definition: "Dianzhong's DramaBox overseas revenue, ad buying and localization." },
  yuewen: { name: "Yuewen / IP", definition: "IP owners' web-novel adaptations, AI-drama output and view counts." },
  kling: { name: "Kling", definition: "Kuaishou Kling's versions, camera control and consistency, per-second pricing and short-drama use." },
  jimeng: { name: "Jimeng / Seedance", definition: "ByteDance Jimeng Seedance's capabilities, pricing, CapCut integration and production tools." },
  hailuo: { name: "Hailuo", definition: "MiniMax Hailuo's single-shot length, value and high-volume production use." },
  vidu: { name: "Vidu", definition: "Shengshu Vidu's multi-subject consistency and low-cost bulk route for budget-sensitive teams." },
  bawang: { name: "Boss Romance", definition: "The boss-romance genre's hits, character formulas, overseas remakes and changing taste." },
  fuchou: { name: "Revenge & Rebirth", definition: "Hooks, pacing and hit cases in revenge and rebirth/comeback genres." },
  "family-real": { name: "Family & Reality", definition: "The shift toward family drama, period nostalgia and sweet romance, and audience changes." },
  guofeng: { name: "Costume & Fantasy", definition: "Costume, fantasy-cultivation and suspense genres in AI drama and motion comics." },
  manju: { name: "Motion Comic & AI Drama", definition: "Cost structure, output, hit rate and platform support for motion comics and AI live-action." },
  female: { name: "Female-oriented", definition: "Genre preferences, emotional projection and habits of female-oriented and silver audiences." },
  chuhai: { name: "Going Global", definition: "Overseas regions, apps, localization and ad buying, and the global market." },
  hits: { name: "Hits", definition: "Rankings shifts, and the performance, revenue share and payback of breakout titles." },
  breakdown: { name: "Breakdowns", definition: "Structural analysis of scripts, characters and emotional arcs." },
  "model-releases": { name: "Model Releases", definition: "Releases, capabilities and access for each generation of video, image and audio models." },
  pricing: { name: "Pricing & Cost", definition: "Price changes, free quotas, membership tiers and API billing on AI generation platforms." },
  craft: { name: "Production & Craft", definition: "Storyboarding, prompting, character consistency, lip-sync, post-production and workflows." },
  policy: { name: "Policy & Regulation", definition: "Filing, review, AI labeling, copyright and face-theft governance." },
  industry: { name: "Industry News", definition: "Ad buying, funding and M&A, people and the competitive landscape." },
};

/** 主题分组（topics.json 的 groups）。 */
export const TOPIC_GROUP_EN: Record<string, { name: string; blurb: string }> = {
  company: { name: "Platforms & Studios", blurb: "Follow the key platforms, overseas apps, studios and model vendors" },
  field: { name: "Genres & Formats", blurb: "Go deep by genre and format: boss romance, revenge, motion comic, AI live-action…" },
  genre: { name: "Content & Production", blurb: "Browse by kind: hits, breakdowns, models, pricing, tutorials…" },
};

/** 日报报头“N 个新模型”。 */
export const RELEASE_UNIT_EN = { one: "new model", many: "new models" };
