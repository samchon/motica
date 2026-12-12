import * as path from "node:path";
import type { Document } from "yaml";

/**
 * Complete missing pnpm catalogs while keeping the existing workspace settings.
 *
 * `yaml` loads on the first completed workspace, not with the package, so a
 * caller that only checks a name or an instruction path never loads it.
 */
export function completeScaffoldWorkspace(
  source: string,
  directory: string,
  catalogs: Readonly<Record<string, Readonly<Record<string, string>>>>,
  findLinkedPackage: (
    directories: ReadonlySet<string>,
    name: string,
  ) => string | undefined,
): string {
  const yaml: typeof import("yaml") = require("yaml");
  const document: Document = yaml.parseDocument(source, { merge: true });
  if (document.errors.length) throw document.errors[0];
  const root: Map<string, unknown> = mapping(
    document.toJS({ mapAsMap: true }),
    "pnpm-workspace.yaml",
  );
  const current: Map<string, unknown> = mapping(
    root.get("catalogs"),
    "catalogs",
  );
  const sdk: Map<string, unknown> = mapping(
    current.get("automovie"),
    "catalogs.automovie",
  );
  const overrides: Map<string, unknown> = mapping(
    root.get("overrides"),
    "overrides",
  );
  const directories: Set<string> = new Set();
  for (const [name, spec] of new Map([...sdk, ...overrides]))
    if (
      name.startsWith("@automovie/") &&
      typeof spec === "string" &&
      spec.startsWith("link:")
    )
      directories.add(
        path.dirname(path.resolve(directory, spec.slice(5))),
      );

  // pnpm reads the default catalog from a top-level `catalog` or from
  // `catalogs.default` and refuses both, so complete the one the file uses.
  const topLevelDefault: boolean = root.has("catalog");
  let changed: boolean = false;
  let catalogsIsolated: boolean = false;
  for (const [catalog, dependencies] of Object.entries(catalogs)) {
    const keys: string[] =
      catalog === "default" && topLevelDefault
        ? ["catalog"]
        : ["catalogs", catalog];
    const entries: Map<string, unknown> = mapping(
      keys.length === 1 ? root.get("catalog") : current.get(catalog),
      keys.join("."),
    );
    const missing: [string, string][] = Object.entries(dependencies).filter(
      ([name]) => !entries.has(name),
    );
    if (missing.length === 0) continue;
    if (keys.length === 2 && !catalogsIsolated) {
      isolateMapping(yaml, document, ["catalogs"], current);
      catalogsIsolated = true;
    }
    isolateMapping(yaml, document, keys, entries);
    for (const [name, range] of missing) {
      const link: string | undefined =
        catalog === "automovie" && !overrides.has(name)
          ? findLinkedPackage(directories, name)
          : undefined;
      document.setIn([...keys, name], link ?? range);
    }
    changed = true;
  }
  return changed ? document.toString() : source;
}

/**
 * Give this path its own entries, preserving the old values at other uses of
 * its anchor.
 */
function isolateMapping(
  yaml: typeof import("yaml"),
  document: Document,
  keys: string[],
  values: Map<string, unknown>,
): void {
  const node: unknown = document.getIn(keys, true);
  if (!yaml.isMap(node)) {
    document.setIn(keys, document.createNode(values));
    return;
  }
  if (node.anchor)
    yaml.visit(document, {
      Alias: (_key, alias) => {
        if (alias.resolve(document) === node)
          return document.createNode(values, { aliasDuplicateObjects: false });
      },
    });
}

/**
 * Read an optional YAML mapping, refusing malformed pnpm settings before edits.
 */
function mapping(value: unknown, key: string): Map<string, unknown> {
  if (value === undefined || value === null) return new Map();
  if (value instanceof Map) return value;
  throw new Error(`${key} must be a mapping in pnpm-workspace.yaml`);
}
