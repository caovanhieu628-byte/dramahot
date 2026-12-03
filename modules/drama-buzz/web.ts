// 短剧榜在网页上的接入点：往侧边栏「内容」区加一条，紧跟热点榜。
import type { WebModule } from "@aihot/web/modules";
import { defineWebModule } from "@aihot/web/modules";
import { IconChart } from "../../apps/web/app/components/icons";

export const web: WebModule = defineWebModule({
  name: "drama-buzz",
  sidebar: {
    sectionKey: "content",
    section: { zh: "内容", en: "News" },
    items: [
      {
        to: "/buzz",
        label: { zh: "短剧榜", en: "Drama Chart" },
        icon: IconChart,
        // 紧跟热点榜：热点榜看「什么事在传」，热议榜看「什么剧在被讨论」
        after: "/hot",
      },
    ],
  },
});

export default web;