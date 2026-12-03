// 短剧榜页面：只取数，展示在 ../web/BuzzView。
import { useLoaderData } from "react-router";
import type { Route } from "./+types/buzz";
import type { BoardView } from "../store";
import { cachedPage, loadOr404 } from "../../../apps/web/app/lib/api.server";
import { apiIn, L } from "../../../apps/web/app/lib/i18n";
import type { Screen } from "../../../apps/web/app/components/shell/screens";
import { BuzzView } from "../web/BuzzView";

export const handle: Screen = { tab: "featured", name: L("短剧榜", "Drama Chart") };

const BOARDS = ["hot", "new", "hot-search", "must-watch", "followed"] as const;
const KINDS = ["real", "ai", "comic"] as const;

export async function loader({ request }: { request: Request }) {
  const sp = new URL(request.url).searchParams;
  const b = sp.get("board");
  const k = sp.get("kind");
  const board = BOARDS.includes(b as (typeof BOARDS)[number]) ? (b as string) : "hot";
  const kind = KINDS.includes(k as (typeof KINDS)[number]) ? (k as string) : "real";
  const [view, index] = await Promise.all([
    loadOr404<BoardView>(apiIn(`/drama-buzz?board=${board}&kind=${kind}`, "zh"), { signal: request.signal }),
    loadOr404<{ boards: Array<{ board: string; kind: string; day: string; count: number }> }>(
      apiIn("/drama-buzz", "zh"),
      { signal: request.signal },
    ),
  ]);
  return cachedPage(900, { view, boards: index.boards });
}

export default function Buzz() {
  const { view, boards } = useLoaderData<typeof loader>();
  return <BuzzView view={view} boards={boards} />;
}