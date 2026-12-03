// 短剧行业的分类体系：类别、标签词表、平台与出品方名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签归类，筛选栏按类别分组。
// 换行业时：类别的 key 会出现在网址里（/all?category=…），上线后就不要再改；标签和名录可以随时增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。key 是网址和接口里的身份，上线后不要改。
 * section 是日报里的分节标题（几个类别可以共用一节，按这里的顺序排）；guide 告诉结构抽取模型这一类收什么、
 * 和相邻类别的边界在哪（总的归类原则写在 prompts/structure.md 里）。
 * commentary 标出评论类（拆解、教程）：日报写过的事又有评论类的后续报道，只占一行快讯（报道它的信源够多时除外）。
 * 没归上类的资料在日报里放进第一个 key 为 industry 的类别所在的节（没有就放最后一节）。
 * tagColor 是飞书推送卡片里跟在标题后面的这一类小标签的颜色（飞书 text_tag 的颜色名）。
 * feedLabel 是分类 RSS 标题里的名字（不写就用 label）。
 */
export const CATEGORIES = [
  { key: "industry", tagColor: "orange", label: "行业", feedLabel: "行业热点", section: "行业热点", guide: "已发生的行业事实：平台规则与分账政策、投流与买量、融资并购、人事变动、诉讼维权、监管处罚、出海与本地化、行业数据与宏观趋势。新闻由当事人发帖、带有态度，也不因此变成观点。" },
  { key: "platform", tagColor: "turquoise", label: "平台与成本", feedLabel: "平台与成本", section: "平台与成本", guide: "能直接算进成本账的变化：AI 视频/图像/音频平台的定价与会员档位、API 与积分单价、免费额度、算力与配额、批量折扣、平台补贴与保底分成。只讲能力不讲价格的归模型；只讲某一部剧赚了多少的归爆款。" },
  { key: "models", tagColor: "indigo", label: "模型", feedLabel: "视频与生成模型", section: "视频与生成模型", guide: "生成模型本身的发布与更新：视频、图像、音频、数字人、语音克隆、漫剧/仿真人管线模型的版本、能力、时长、分辨率、一致性、控镜与开放方式。厂商发的推理框架、算子库、硬件适配组件仍是产品更新，不能因为厂商名归成模型。" },
  { key: "hits", tagColor: "red", label: "爆款", feedLabel: "爆款与榜单", section: "爆款与拆解", guide: "作品与成绩：热播榜/飙升榜/收入榜的变动，某部真人剧、AI 剧、漫剧的播放量、分账、投流与回本数据，出海 App 的下载与收入，爆款作品的复盘报道。只谈方法论、不依附某部具体作品的归拆解。" },
  { key: "breakdown", tagColor: "violet", label: "拆解", section: "爆款与拆解", guide: "对内容本身的拆解分析：剧本结构与节拍、黄金三秒与钩子、反转与卡点、人设标签与情绪投射、题材选择与 IP 判断、付费墙位置。重点是可复用的方法，不依附某一条具体新闻；只报道某部剧上线或成绩的归爆款。", commentary: true },
  { key: "craft", tagColor: "green", label: "制作", feedLabel: "制作与技巧", section: "制作与技巧", guide: "读者可以照着做的制作方法：提示词与运镜写法、角色一致性与定妆、分镜与关键帧、口型与配音、后期剪辑与调色、多模型串联的工作流、成本与工时实测。单纯发布工具归平台或模型，只有态度没有做法的归行业。", commentary: true },
] as const satisfies ReadonlyArray<{ key: string; tagColor: string; label: string; feedLabel?: string; section: string; guide: string; commentary?: true }>;

/**
 * 这个行业最受关注的一类发布（短剧行业是视频/生成模型）：日报报头的“N 个新模型”、改分类后修订已出的报告都按它数。
 * category 是类别，tag 是标签，两者都对上才算；unit 接在数字后面。
 */
export const RELEASE: { category: string; tag: string; unit: string } | null = { category: "models", tag: "模型发布", unit: "个新模型" };

/** 周报月报的总述可以直接写、不必在报道里找到出处的行业通用词（小写）。站名会自动算进去。 */
export const PLAIN_TERMS: readonly string[] = ["ai", "api", "ip", "roi", "cpm", "gmv", "dau", "mau", "4k", "hdr", "ugc", "pgc", "aigc"];

/**
 * 内容理解一步给每篇资料判的“内容类型”（写在 prompts/content-understanding.md 里，改了类型要同步改那份提示词）。
 * 评分提示词（prompts/selection-score.md）按类型给五个维度不同的权重。
 */
export const ITEM_TYPES = ["model_release", "platform_change", "hit_case", "breakdown", "craft_tip", "industry_event", "opinion_analysis"] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。最后一个是兜底，没有合适标签时用它。 */
export const CATEGORY_TAGS = [
  "模型发布", "平台政策", "降价/成本", "爆款", "榜单/数据", "拆解", "教程/实践", "工具/产品",
  "行业动态", "融资/并购", "政策/监管", "出海", "现象/趋势", "大佬观点", "其他",
] as const;

/** 可选的主题标签（题材、品类、制作方向）。 */
export const TOPIC_TAGS = [
  "霸总", "复仇", "重生逆袭", "甜宠", "家庭现实", "年代怀旧", "悬疑", "古装", "玄幻修真",
  "漫剧", "仿真人AI剧", "女频", "男频", "银发", "文旅", "IP改编",
  "角色一致性", "分镜", "口型配音", "提示词", "工作流", "后期剪辑", "投流素材",
] as const;

/** 可选的实体标签（平台、出品方、模型与工具）。 */
export const ENTITY_TAGS = [
  "红果", "抖音", "快手", "字节跳动", "腾讯", "爱奇艺", "芒果TV", "ReelShort", "DramaBox",
  "中文在线", "阅文", "点众", "麦芽", "九州", "容量",
  "可灵", "即梦", "Seedance", "海螺", "Vidu", "万相", "Runway",
] as const;

/** 模型常写的近义词，统一成词表里的写法。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  "教程/玩法": "教程/实践", "技巧/最佳实践": "教程/实践", "教程": "教程/实践", "指南": "教程/实践", "方法论": "拆解", "复盘": "拆解",
  合作: "行业动态", 生态: "行业动态", 融资: "融资/并购", 收购: "融资/并购", 投资: "融资/并购", 并购: "融资/并购", 公司动态: "行业动态",
  政策: "政策/监管", 监管: "政策/监管", 法规: "政策/监管", 备案: "政策/监管", 治理: "政策/监管", 处罚: "政策/监管", 下架: "政策/监管",
  价格: "降价/成本", 定价: "降价/成本", 收费: "降价/成本", 免费: "降价/成本", 会员: "降价/成本", 补贴: "降价/成本", 分账: "降价/成本", 成本: "降价/成本",
  榜单: "榜单/数据", 数据: "榜单/数据", 排行: "榜单/数据", 播放量: "榜单/数据", 热播: "榜单/数据",
  出海: "出海", 海外: "出海", 本地化: "出海", 短剧出海: "出海",
  产品: "工具/产品", 更新: "平台政策", 发布: "模型发布", 模型: "模型发布", 趋势: "现象/趋势", 现象: "现象/趋势", 观点: "大佬观点",
  视频生成: "模型发布", 文生视频: "模型发布", 图生视频: "模型发布", 数字人: "模型发布",
  行业: "行业动态", 动态: "行业动态", ai: "其他",
};

/** 网页前端展示的标签名：把内部斜杠写法换成自然短词，null 表示不对读者展示（存储、接口与后台仍保留原标签）。 */
export const TAG_DISPLAY: Readonly<Record<string, string | null>> = {
  "降价/成本": "降价与成本",
  "榜单/数据": "榜单数据",
  "教程/实践": "教程",
  "工具/产品": "工具",
  "融资/并购": "融资并购",
  "政策/监管": "政策监管",
  "现象/趋势": "趋势",
  "仿真人AI剧": "仿真人剧",
};

// ── 平台与出品方 ──────────────────────────────────────────────────────────────────────────

/**
 * 平台/出品方主题：id → 显示名、卡片上显示的标签（null 表示只用 entity:<id> 归类）、别名。
 * aliases 给结构抽取模型看；orgNames 是这家公司发消息时开头用的组织名（公司、平台、团队），
 * 在它自己的主题页上读者知道说的是谁，可以省去；otherNames 是公司的其他称呼（官方账号名、子品牌、主力 App）。
 * 所有这些名字都用来认出说的是哪家公司，比如把事实的主体对到发布方。
 */
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[]; orgNames?: string[]; otherNames?: string[] }> = {
  hongguo: { name: "红果短剧", displayTag: "红果", aliases: ["红果", "红果短剧", "红果免费短剧", "红果免费漫剧"], orgNames: ["红果", "红果短剧"], otherNames: ["红果App", "红果剧场"] },
  douyin: { name: "抖音短剧", displayTag: "抖音", aliases: ["抖音", "抖音短剧", "抖音创作者中心", "Douyin"], orgNames: ["抖音", "抖音短剧", "抖音集团"], otherNames: ["抖音短剧创作者中心", "巨量引擎"] },
  kuaishou: { name: "快手", displayTag: "快手", aliases: ["快手", "快手短剧", "星芒短剧", "Kuaishou"], orgNames: ["快手", "快手科技", "星芒短剧"], otherNames: ["快手星芒"] },
  bytedance: { name: "字节跳动", displayTag: "字节跳动", aliases: ["字节", "字节跳动", "ByteDance", "番茄", "番茄小说", "番茄短剧"], orgNames: ["字节跳动", "火山引擎", "番茄小说", "番茄短剧"], otherNames: ["ByteDance", "PineDrama", "Melolo"] },
  tencent: { name: "腾讯", displayTag: "腾讯", aliases: ["腾讯", "腾讯视频", "腾讯短剧", "十分剧场", "Tencent"], orgNames: ["腾讯", "腾讯视频", "腾讯在线视频"], otherNames: ["十分剧场", "腾讯微视"] },
  iqiyi: { name: "爱奇艺", displayTag: "爱奇艺", aliases: ["爱奇艺", "iQIYI", "随刻"], orgNames: ["爱奇艺"], otherNames: ["随刻"] },
  youku: { name: "优酷", displayTag: null, aliases: ["优酷", "Youku"], orgNames: ["优酷"] },
  mangotv: { name: "芒果TV", displayTag: null, aliases: ["芒果TV", "芒果", "大芒", "MangoTV"], orgNames: ["芒果TV", "芒果超媒"], otherNames: ["大芒计划"] },
  reelshort: { name: "ReelShort", displayTag: "ReelShort", aliases: ["ReelShort", "枫叶互动", "Crazy Maple Studio"], orgNames: ["ReelShort", "Crazy Maple Studio", "枫叶互动"] },
  dramabox: { name: "DramaBox", displayTag: "DramaBox", aliases: ["DramaBox", "点众", "点众科技", "StoryMatrix"], orgNames: ["DramaBox", "点众科技"], otherNames: ["StoryMatrix"] },
  "novel-cn": { name: "中文在线", displayTag: "中文在线", aliases: ["中文在线", "COL Group", "17K"], orgNames: ["中文在线"], otherNames: ["17K小说网"] },
  yuewen: { name: "阅文集团", displayTag: "阅文", aliases: ["阅文", "阅文集团", "起点中文网", "起点", "新丽传媒"], orgNames: ["阅文集团", "阅文", "起点中文网"], otherNames: ["新丽传媒"] },
  zhangyue: { name: "掌阅科技", displayTag: null, aliases: ["掌阅", "掌阅科技", "iReader"], orgNames: ["掌阅科技"] },
  jiuzhou: { name: "九州文化", displayTag: null, aliases: ["九州", "九州文化"], orgNames: ["九州文化"] },
  maiya: { name: "麦芽传媒", displayTag: "麦芽", aliases: ["麦芽", "麦芽传媒", "蜜芽剧场", "蜜芽文化"], orgNames: ["麦芽传媒", "蜜芽剧场"], otherNames: ["蜜芽文化"] },
  rongliang: { name: "容量短剧", displayTag: null, aliases: ["容量", "容量短剧"], orgNames: ["容量短剧"] },
  kling: { name: "可灵 Kling", displayTag: "可灵", aliases: ["可灵", "Kling", "可灵AI", "快手可灵"], orgNames: ["可灵", "Kling", "快手可灵"] },
  jimeng: { name: "即梦", displayTag: "即梦", aliases: ["即梦", "即梦AI", "Jimeng", "Dreamina", "剪映"], orgNames: ["即梦", "即梦AI", "剪映", "字节即梦"] },
  seedance: { name: "Seedance", displayTag: "Seedance", aliases: ["Seedance", "豆包视频", "火山引擎视频"], orgNames: ["Seedance", "火山引擎", "字节跳动"] },
  hailuo: { name: "海螺 Hailuo", displayTag: "海螺", aliases: ["海螺", "Hailuo", "MiniMax", "稀宇科技"], orgNames: ["海螺", "MiniMax", "稀宇科技"] },
  vidu: { name: "Vidu", displayTag: "Vidu", aliases: ["Vidu", "生数科技"], orgNames: ["Vidu", "生数科技", "Shengshu"] },
  wanxiang: { name: "通义万相", displayTag: null, aliases: ["万相", "通义万相", "Wan", "阿里云", "阿里"], orgNames: ["通义万相", "阿里云", "阿里巴巴"] },
  hunyuan: { name: "腾讯混元", displayTag: null, aliases: ["混元", "Hunyuan", "腾讯混元"], orgNames: ["腾讯混元", "混元"] },
  runway: { name: "Runway", displayTag: "Runway", aliases: ["Runway", "Gen-4"], orgNames: ["Runway"] },
  google: { name: "Google Veo", displayTag: null, aliases: ["Veo", "Google Veo", "Gemini", "谷歌"], orgNames: ["Google", "Google DeepMind", "谷歌"] },
  luma: { name: "Luma", displayTag: null, aliases: ["Luma", "Luma AI", "Dream Machine"], orgNames: ["Luma AI"] },
};

/**
 * 身份词典：摘要和标题里出现的公司/平台，必须在原文里也出现过，否则退回原标题、丢掉摘要（防止模型张冠李戴）。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "hongguo", name: "红果短剧", patterns: [/红果/i] },
  { id: "douyin", name: "抖音", patterns: [/抖音|douyin/i] },
  { id: "kuaishou", name: "快手", patterns: [/快手|kuaishou|星芒/i] },
  { id: "bytedance", name: "字节跳动", patterns: [/字节|bytedance|番茄小说|番茄短剧|火山引擎/i] },
  { id: "tencent", name: "腾讯", patterns: [/腾讯|tencent|十分剧场/i] },
  { id: "iqiyi", name: "爱奇艺", patterns: [/爱奇艺|iqiyi|随刻/i] },
  { id: "mangotv", name: "芒果TV", patterns: [/芒果\s?tv|芒果超媒|大芒/i] },
  { id: "reelshort", name: "ReelShort", patterns: [/reelshort|枫叶互动|crazy\s?maple/i] },
  { id: "dramabox", name: "DramaBox", patterns: [/dramabox|storymatrix|点众/i] },
  { id: "novel-cn", name: "中文在线", patterns: [/中文在线|\bcol\s?group\b|17k/i] },
  { id: "yuewen", name: "阅文集团", patterns: [/阅文|起点中文网|新丽传媒/i] },
  { id: "kling", name: "可灵 Kling", patterns: [/可灵|\bkling\b/i] },
  { id: "jimeng", name: "即梦", patterns: [/即梦|dreamina|jimeng|剪映/i] },
  { id: "seedance", name: "Seedance", patterns: [/seedance|豆包视频/i] },
  { id: "hailuo", name: "海螺 Hailuo", patterns: [/海螺|hailuo|minimax/i] },
  { id: "vidu", name: "Vidu", patterns: [/\bvidu\b|生数科技/i] },
  { id: "wanxiang", name: "通义万相", patterns: [/万相|通义|\bwan\s?\d|阿里云/i] },
  { id: "hunyuan", name: "腾讯混元", patterns: [/混元|hunyuan/i] },
  { id: "runway", name: "Runway", patterns: [/\brunway\b/i] },
  { id: "tencent", name: "Google Veo", patterns: [/\bveo\b|google|gemini|谷歌/i] },
  { id: "luma", name: "Luma", patterns: [/luma/i] },
];

/** 这些域名上的文章，发布方就是对应的平台/公司（托管平台如 GitHub、微信公众号不算）。 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "kling", domains: ["klingai.com", "klingai.kuaishou.com"] },
  { entityId: "jimeng", domains: ["jimeng.jianying.com", "dreamina.capcut.com"] },
  { entityId: "hailuo", domains: ["hailuoai.video", "minimaxi.com", "minimax.io"] },
  { entityId: "vidu", domains: ["vidu.cn", "vidu.com"] },
  { entityId: "wanxiang", domains: ["tongyi.aliyun.com"] },
  { entityId: "runway", domains: ["runwayml.com"] },
  { entityId: "reelshort", domains: ["reelshort.com"] },
  { entityId: "dramabox", domains: ["dramabox.com"] },
];

/** 原文里的这些写法也算提到了对应平台/公司。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [
  { entityId: "hongguo", pattern: /红果短剧\s?App/i },
  { entityId: "jimeng", pattern: /即梦\s?AI/i },
  { entityId: "kling", pattern: /可灵\s?AI/i },
];