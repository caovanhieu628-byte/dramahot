// 短剧热议榜模块：从公开报道算出「哪些短剧正在被讨论、哪些在升温」。
// 放在 modules/ 下是框架约定的扩展方式——引擎只读 site/modules/ 的三份清单。
import { defineModule } from "@aihot/contracts/modules";

export const module = defineModule({
  name: "drama-buzz",
  pages: [
    { path: "buzz", file: "routes/buzz.tsx" },
    { path: "buzz/:id", file: "routes/drama.tsx" },
  ],
});
