import * as fs from "node:fs";
import * as path from "node:path";

import type { IAutoMovieTemplateWorkspaceRequest } from "../../scaffold/IAutoMovieTemplateWorkspaceRequest";
import { SCAFFOLD_PACKAGE_ROOT } from "./SCAFFOLD_PACKAGE_ROOT";
import { completeScaffoldWorkspace } from "./completeScaffoldWorkspace";

/**
 * Read packaged catalog settings and apply them to the requested workspace.
 *
 * `yaml` loads on the first rendered workspace, not with the package, so a
 * caller that only checks a name or an instruction path never loads it.
 */
export function renderScaffoldWorkspace(
  workspace: IAutoMovieTemplateWorkspaceRequest.Input,
  packageRoot: string = SCAFFOLD_PACKAGE_ROOT,
): string {
  const settings: IScaffoldSettings = JSON.parse(
    fs.readFileSync(
      path.join(packageRoot, "generated", "pnpm-workspace.json"),
      "utf8",
    ),
  );
  const manifest: IRenderWorkspaceManifest = JSON.parse(
    fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"),
  );
  const catalogs: Record<string, Record<string, string>> = {
    automovie: Object.fromEntries(
      settings.automovie.map((name: string) => [name, `^${manifest.version}`]),
    ),
    ...settings.catalogs,
  };
  if (workspace.type === "create") {
    const { stringify }: typeof import("yaml") = require("yaml");
    return stringify({
      ...(workspace.kind === "workspace"
        ? { packages: ["movies/shorts/*", "movies/series/*", "packages/*"] }
        : {}),
      catalogs,
      allowBuilds: settings.allowBuilds,
    });
  }
  return completeScaffoldWorkspace(
    workspace.source,
    workspace.directory,
    catalogs,
    (directories, name) => linkedSibling(workspace.directory, directories, name),
  );
}

/**
 * Catalog dependencies and build policy collected from shipped manifests.
 */
interface IScaffoldSettings {
  automovie: string[];
  catalogs: Record<string, Record<string, string>>;
  allowBuilds: Record<string, boolean>;
}

/**
 * Resolve a missing scoped SDK package beside the workspace's linked SDK
 * packages.
 */
function linkedSibling(
  root: string,
  directories: ReadonlySet<string>,
  name: string,
): string | undefined {
  if (!name.startsWith("@automovie/")) return undefined;
  for (const directory of directories) {
    const candidate: string = path.join(
      directory,
      name.slice("@automovie/".length),
    );
    const file: string = path.join(candidate, "package.json");
    if (
      fs.existsSync(file) &&
      JSON.parse(fs.readFileSync(file, "utf8")).name === name
    )
      return `link:${path.relative(root, candidate).split(path.sep).join("/")}`;
  }
  return undefined;
}

interface IRenderWorkspaceManifest {
  version: string;
}
