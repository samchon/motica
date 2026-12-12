import { existsSync } from "node:fs";
import * as path from "node:path";

import type { AutoMovieCliProductionPageTypes } from "../../production/AutoMovieCliProductionPageTypes";

/**
 * Linked SDK packages and the production must use the same Three prototypes.
 * Vite 7.3.8 resolves deduplicated packages from the page root and walks its
 * ancestor node_modules folders (`tryNodeResolve` and `resolvePackageData`).
 * Keep importer-based resolution when Three is only a dependency of the SDK.
 */
export function planPageResolveOptions(
  root: string,
): AutoMovieCliProductionPageTypes.ResolveOptions {
  let directory: string = path.resolve(root);
  while (!existsSync(path.join(directory, "node_modules/three/package.json"))) {
    const parent: string = path.dirname(directory);
    if (parent === directory) return { dedupe: [] };
    directory = parent;
  }
  return { dedupe: ["three"] };
}
