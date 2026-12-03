// 走势页路由：只负责取数与页面元信息，展示全部在 ../web/TrendsView（Tailwind 只扫描 web/**）。
import { useLoaderData } from "react-router";
import type { Route } from "./+types/trends";
import type { HotResponse } from "@aihot/contracts/site";
import { cachedPage, loadOr404, pagePathname } from "../../../apps/web/app/lib/api.server";
import { apiIn, L, localeOf } from "../../../apps/web/app/lib/i18n";
import type { Screen } from "../../../apps/web/app/components/shell/screens";
import { TrendsView } from "../web/TrendsView";

export const handle: Screen = { tab: "hot", name: L("热度走势", "Heat Trends") };

export async function loader({ request }: { request: Request }) {
  return cachedPage(120, {
    hot: await loadOr404<HotResponse>(apiIn("/hot", localeOf(pagePathname(request))), { signal: request.signal }),
  });
}

export default function Trends() {
  const { hot } = useLoaderData<typeof loader>();
  return <TrendsView hot={hot} />;
}