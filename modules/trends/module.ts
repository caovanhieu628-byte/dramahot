// 走势页模块：把「热点 24 小时走势」作为站点的一个正式页面。
// 放在 modules/ 下是框架约定的扩展方式——引擎只读 site/modules/ 的三份清单，
// 不导入模块代码，所以以后合并上游更新不会冲突。
import { defineModule } from "@aihot/contracts/modules";

export const module = defineModule({
  name: "trends",
  // 公开页面：读者可通过 /trends 打开
  pages: [{ path: "trends", file: "routes/trends.tsx" }],
});
