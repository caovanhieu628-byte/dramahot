// 单剧详情：只取数，展示在 ../web/BuzzDetailView。
import { useLoaderData } from "react-router";
import type { Route } from "./+types/drama";
import type { RankEntry } from "../store";
import { cachedPage, loadOr404 } from "../../../apps/web/app/lib/api.server";
import { apiIn, L } from "../../../apps/web/app/lib/i18n";
import type { Screen } from "../../../apps/web/app/components/shell/screens";
import { BuzzDetailView } from "../web/BuzzDetailView";

export const handle: Screen = { tab: "featured", name: L("剧目详情", "Drama") };

type Payload = { entry: RankEntry; appearances: Array<{ board: string; kind: string; rank: number }> };

export async function loader({ params, request }: { params: { id?: string }; request: Request }) {
  const detail = await loadOr404<Payload>(
    apiIn(`/drama-buzz/${encodeURIComponent(params.id ?? "")}`, "zh"),
    { signal: request.signal },
  );
  return cachedPage(900, { detail });
}

export default function Drama() {
  const { detail } = useLoaderData<typeof loader>();
  return <BuzzDetailView detail={detail} />;
}