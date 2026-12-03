// 海报本地化。红果的海报走字节 CDN（p*-novel.byteimg.com），虽暂未加防盗链，
// 但这类 CDN 常带签名时效，长期外链会集体裂图，所以下载到站点静态目录自持。
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { REPO_ROOT } from "@aihot/backend/config";
import { sql } from "@aihot/backend/db";

/** 输出目录：Vite 的 publicDir 是 apps/web/public，构建时整份拷进站点静态产物。 */
const PUBLIC_DIR = path.join(REPO_ROOT, "apps", "web", "public", "buzz", "poster");
/**
 * 生产站点的静态文件服务读的是 build/client（不是 public），
 * 所以运行期新抓的海报必须同时写进去，否则要等下次构建才可见（会 404）。
 */
const BUILD_DIR = path.join(REPO_ROOT, "apps", "web", "build", "client", "buzz", "poster");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

function extOf(url: string, type: string | null): string {
  const m = /\.(jpe?g|png|webp|avif)(?:$|\?)/i.exec(url);
  if (m) return `.${m[1]!.toLowerCase().replace("jpeg", "jpg")}`;
  if (type?.includes("png")) return ".png";
  if (type?.includes("webp")) return ".webp";
  return ".jpg";
}

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * 把还没有本地海报的剧抓下来。
 * 文件名用剧的 id（红果 series_id 或剧名哈希），稳定且不重复。
 */
export async function localizePosters(limit = 60): Promise<{ ok: number; failed: number; skipped: number }> {
  await mkdir(PUBLIC_DIR, { recursive: true });
  // build/client 可能不存在（开发环境），能建就建，建不了也不影响（运行时用 public 兜底）
  let buildOut: string | null = null;
  try {
    await mkdir(BUILD_DIR, { recursive: true });
    buildOut = BUILD_DIR;
  } catch {
    buildOut = null;
  }
  const need = await sql<Array<{ id: string; posterUrl: string }>>`
    SELECT id, poster_url AS "posterUrl" FROM buzz_dramas
    WHERE poster_local IS NULL AND poster_url IS NOT NULL AND poster_url <> ''
    ORDER BY best_rank NULLS LAST, computed_at DESC
    LIMIT ${limit}
  `;
  let ok = 0;
  let failed = 0;
  let skipped = 0;
  for (const row of need) {
    try {
      const res = await fetch(row.posterUrl, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        failed++;
        continue;
      }
      const type = res.headers.get("content-type");
      const ext = extOf(row.posterUrl, type);
      const file = `${row.id}${ext}`;
      const dest = path.join(PUBLIC_DIR, file);
      // 已有同名文件（可能是上次抓到一半）就直接登记，避免重复下载
      let buf: Buffer | null = null;
      if (!(await exists(dest))) {
        buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 1024) {
          // 太小基本是错误页，宁缺勿错
          failed++;
          continue;
        }
        await writeFile(dest, buf);
      }
      // 同步一份到构建产物目录，页面立即可见
      if (buildOut) {
        const buildDest = path.join(buildOut, file);
        if (!(await exists(buildDest))) {
          if (!buf) buf = Buffer.from(await (await fetch(row.posterUrl, { headers: { "user-agent": UA } })).arrayBuffer());
          await writeFile(buildDest, buf);
        }
      }
      await sql`UPDATE buzz_dramas SET poster_local = ${`/buzz/poster/${file}`} WHERE id = ${row.id}`;
      ok++;
    } catch {
      failed++;
    }
  }
  // 已登记但文件已丢失的（重建产物后可能出现），清掉记录让它下次重抓
  const recorded = await sql<Array<{ id: string; posterLocal: string }>>`
    SELECT id, poster_local AS "posterLocal" FROM buzz_dramas WHERE poster_local IS NOT NULL
  `;
  for (const r of recorded) {
    const rel = r.posterLocal.replace(/^\//, "");
    const inPublic = await exists(path.join(REPO_ROOT, "apps", "web", "public", rel));
    if (!inPublic) {
      await sql`UPDATE buzz_dramas SET poster_local = NULL WHERE id = ${r.id}`;
      skipped++;
    }
  }
  return { ok, failed, skipped };
}
