// What the site's modules add to the web pages (site/modules/index.ts).
import type { WebModule } from "@aihot/web/modules";
import { web as trends } from "@aihot/trends/web";
import { web as dramaBuzz } from "@aihot/drama-buzz/web";

export const WEB_MODULES: readonly WebModule[] = [trends, dramaBuzz];