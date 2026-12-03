// 走势页在网页上的接入点：往桌面侧边栏的「内容」区加一条，紧跟热点榜。
// 这是框架给的官方插口（WebModule.sidebar），不需要改引擎代码。
import type { WebModule } from "@aihot/web/modules";
import { defineWebModule } from "@aihot/web/modules";
import { IconChart } from "../../apps/web/app/components/icons";

export const web: WebModule = defineWebModule({
  name: "trends",
  sidebar: {
    // 用引擎「内容」区同一个 sectionKey，条目就接在它的条目之后
    sectionKey: "content",
    section: { zh: "内容", en: "News" },
    items: [
      {
        to: "/trends",
        label: { zh: "热度走势", en: "Heat Trends" },
        icon: IconChart,
        // 紧跟热点榜：这两页看的是同一批事件，一个按当前热度排序，一个看走势
        after: "/hot",
      },
    ],
  },
});

export default web;
