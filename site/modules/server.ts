// The backend of the site's modules, installed by the api and the worker when they start (site/modules/index.ts).
import type { ServerModule } from "@aihot/backend/modules";
import { default as dramaBuzz } from "@aihot/drama-buzz/server";

export const SERVER_MODULES: readonly ServerModule[] = [dramaBuzz];
