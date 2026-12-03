// 走势页每条事件的「依据」：报道截图、原文链接、报道来源。
//
// 这些截图是从各条报道页面里真实取回的配图（不是示意图，也不是 AI 生成），落在
// apps/web/public/trends/img/ 下，由站点自身的静态服务直接发出。键是事件的
// story.publicId——它在库里是稳定主键，跨天不会变，所以一条事件配过图就一直有图。
//
// 没有配图的事件不编造：页面上只显示文字依据与原文链接。配图与原文是否对得上，
// 由下面的 caption 逐条写明「这张图出自哪家、哪篇」，读者可自行核对。

export interface StoryEvidence {
  /** 报道配图（本地化后的路径，由站点静态服务发出）。 */
  image?: string;
  /** 配图出处：哪家媒体、哪篇报道的图。显示在图下方，供核对。 */
  caption?: string;
  /** 原文链接：读者点开就能看到完整报道。 */
  url: string;
  /** 这篇原文的标题（与截图对应）。 */
  sourceTitle: string;
  /** 站在报道里的出处（媒体名）。 */
  outlet: string;
}

export const EVIDENCE: Record<string, StoryEvidence> = {
  // 广电总局专项治理：配图为凤凰网转载报道题图
  "59d5b613-3c7c-4ee9-9f29-b1191dad25f3": {
    image: "/trends/img/gov-1.png",
    caption: "凤凰网转载报道题图 · 广电总局专项治理微短剧",
    url: "https://www.thepaper.cn/newsDetail_forward_34604560",
    sourceTitle: "广电总局专项治理微短剧 全网下线有害低俗微短剧19.5万部次",
    outlet: "澎湃新闻",
  },
  // 字节 Seed Audio：配图为短剧自习室实测文配图
  "9af13495-afc1-4458-88eb-3f8528ad2cf1": {
    image: "/trends/img/seed-1.png",
    caption: "短剧自习室实测文配图 · 字节 Seed Audio 1.5",
    url: "https://news.qq.com/rain/a/20261201A08X1V00",
    sourceTitle: "用 30 秒极限拯救一条「废片」？实测字节 Seed Audio 1.5",
    outlet: "腾讯新闻",
  },
  // B 站谈红果：配图为界面新闻报道题图
  "807538eb-3863-4c70-b0ba-eba49618853d": {
    image: "/trends/img/hongguo-1.jpg",
    caption: "界面新闻报道题图 · 红果热度榜",
    url: "https://www.jiemian.com/article/15396048.html",
    sourceTitle: "红果热度榜上，真人短剧全军覆没",
    outlet: "界面新闻",
  },
  // LibTV 移动端画布：配图为爱范儿报道题图
  "d0d436e4-6a6e-4708-8991-fd9ca7e36677": {
    image: "/trends/img/libtv-1.png",
    caption: "爱范儿报道题图 · LibTV 移动端画布",
    url: "https://www.ifanr.com/1697071",
    sourceTitle: "演语科技融资近 2 亿美元，LibTV 贡献超一半收入",
    outlet: "爱范儿",
  },
  // 方汉谈 AI 短剧成本：配图为凤凰网转载报道题图
  "e5c99879-edd5-438c-b09d-ecdfad51bff2": {
    image: "/trends/img/aidj-1.jpg",
    caption: "凤凰网转载报道题图 · AI 短剧成本",
    url: "https://news.qq.com/rain/a/20261201A0FRPZ00",
    sourceTitle: "烧心！狂刷 100 多部 AI 短剧后，我脸盲了",
    outlet: "腾讯新闻",
  },
  // 纸质短剧进校园：配图为新浪转载报道题图
  "1ddaf16f-0dde-4bfd-ac28-743b15b814af": {
    image: "/trends/img/paper-1.jpg",
    caption: "新浪转载报道题图 · 多平台已下架「纸质短剧」",
    url: "https://www.ncnews.com.cn/xwzx/shxw_xwzx/202612/t20261201_2246101.html",
    sourceTitle: "多平台已下架「纸质短剧」",
    outlet: "南昌新闻网",
  },
};

export function evidenceOf(publicId: string | null | undefined): StoryEvidence | null {
  return publicId ? (EVIDENCE[publicId] ?? null) : null;
}