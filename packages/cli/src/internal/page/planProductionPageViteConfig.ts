import * as path from "node:path";

import type { AutoMovieCliProductionPageTypes } from "../../production/AutoMovieCliProductionPageTypes";
import { planPageResolveOptions } from "./planPageResolveOptions";

/** Configure Vite to serve the written subject page. */
export function planProductionPageViteConfig(
  page: AutoMovieCliProductionPageTypes.PageConfig,
): AutoMovieCliProductionPageTypes.ViteConfig {
  return {
    root: page.folder,
    configFile: page.configFile,
    publicDir: page.publicDir,
    logLevel: "warn",
    clearScreen: false,
    cacheDir: path.join(page.folder, ".vite"),
    resolve: planPageResolveOptions(page.folder),
    optimizeDeps: { entries: [page.entry] },
  };
}
