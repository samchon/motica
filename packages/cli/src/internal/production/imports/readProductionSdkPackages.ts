import { AutoMovieEngineText } from "@automovie/engine";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import * as path from "node:path";

import { hashPresentFile } from "../../file/hashPresentFile";
import { parseJsonFile } from "../../file/parseJsonFile";
import { readErrorCode } from "../../file/readErrorCode";
import { isProductionCheckPathWithin } from "./isProductionCheckPathWithin";

/** A resolved SDK package, its manifest and its entry fingerprints. */
interface IResolvedSdkPackage {
  readonly folder: string;
  readonly signature: InstalledPackage;
  readonly manifest: string;
  readonly runtimeEntries: () => string[];
}

/** An installed package as the digest states it. */
type InstalledPackage = [
  name: string,
  version: string,
  entries: [file: string, sha256: string | null][],
];

/** The manifest fields that decide what a package is and where it starts. */
interface IPackageManifest {
  name: string;
  version: string;
  main?: string;
  module?: string;
  types?: string;
  typings?: string;
  browser?: string | Record<string, string | false>;
  exports?: ExportTarget;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** A manifest's `exports`: a path, conditions or subpaths, fallbacks, or null. */
type ExportTarget =
  | string
  | null
  | ExportTarget[]
  | { [key: string]: ExportTarget };

/** The package scope the digest covers. */
const SCOPE: string = "@automovie";

/**
 * Resolve SDK dependencies through Node's lookup folders. Production scope
 * starts with the project's declared SDK dependencies when present. Process
 * scope and projects without declared SDK dependencies start with packages
 * found along their lookup paths. Resolve each package's own dependencies
 * from its real folder to follow pnpm's transitive links. Count each resolved
 * folder once and sort the signatures independently of listing order.
 */
export async function readProductionSdkPackages(
  root: string,
  scope: "process" | "production" = "process",
): Promise<IResolvedSdkPackage[]> {
  const seen: Set<string> = new Set();
  const found: IResolvedSdkPackage[] = [];
  async function visit(from: string, names: readonly string[]): Promise<void> {
    for (const name of names) {
      const folder: string | null = await locate(from, name, scope);
      if (folder === null || seen.has(folder)) continue;
      seen.add(folder);
      const manifestFile: string = path.join(folder, "package.json");
      const manifestText: string = await fs.readFile(manifestFile, "utf8");
      const manifest: IPackageManifest = parseJsonFile(
        manifestText,
        manifestFile,
      ) as IPackageManifest;
      const signature: InstalledPackage = [
        manifest.name,
        manifest.version,
        await Promise.all(
          entryFiles([
            manifest.main ?? null,
            manifest.module ?? null,
            manifest.types ?? null,
            manifest.typings ?? null,
            typeof manifest.browser === "string" ? manifest.browser : null,
            manifest.exports ?? null,
          ]).map(
            async (file: string): Promise<[string, string | null]> => [
              file,
              await hashPresentFile(path.join(folder, file)),
            ],
          ),
        ),
      ];
      found.push({
        folder,
        signature,
        manifest: manifestText,
        runtimeEntries: (): string[] =>
          entryFiles([manifest.exports ?? manifest.main ?? "index.js"]).filter(
            (file: string): boolean => /\.(?:mjs|cjs|js)$/u.test(file),
          ),
      });
      await visit(folder, sdkDependencies(manifest));
    }
  }
  const scoped: string[] =
    scope === "production" ? await declaredSdkDependencies(root) : [];
  if (scoped.length === 0) {
    for (const directory of lookupPaths(root, scope))
      for (const entry of await listFolder(path.join(directory, SCOPE)))
        scoped.push(`${SCOPE}/${entry}`);
  }
  await visit(root, [...new Set(scoped)]);
  return found
    .map((row: IResolvedSdkPackage): [string, IResolvedSdkPackage] => [
      JSON.stringify(row.signature),
      row,
    ])
    .sort(
      (a: [string, IResolvedSdkPackage], b: [string, IResolvedSdkPackage]): number =>
        AutoMovieEngineText.compareCodeUnits(a[0], b[0]),
    )
    .map(([, row]: [string, IResolvedSdkPackage]): IResolvedSdkPackage => row);
}

/** SDK packages the production directly declares in its own manifest. */
async function declaredSdkDependencies(root: string): Promise<string[]> {
  const file: string = path.join(root, "package.json");
  try {
    const manifest: IPackageManifest = parseJsonFile(
      await fs.readFile(file, "utf8"),
      file,
    ) as IPackageManifest;
    return sdkDependencies(manifest, true);
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return [];
    throw error;
  }
}

/** References resolved through the manifest's runtime dependency declarations. */
function sdkDependencies(
  manifest: IPackageManifest,
  includeDevelopment: boolean = false,
): string[] {
  return [
    manifest.dependencies,
    manifest.optionalDependencies,
    manifest.peerDependencies,
    ...(includeDevelopment ? [manifest.devDependencies] : []),
  ].flatMap((deps: Record<string, string> | undefined): string[] =>
    Object.keys(deps ?? {}).filter((dep: string): boolean =>
      dep.startsWith(`${SCOPE}/`),
    ),
  );
}

/** Node lookup folders, optionally restricted to the package's own ancestry. */
function lookupPaths(from: string, scope: "process" | "production"): string[] {
  const files: string[] =
    createRequire(path.join(from, "package.json")).resolve.paths(SCOPE) ?? []
  return scope === "process" ? files : files.filter(
    (directory: string): boolean =>
      path.basename(directory) === "node_modules" &&
      isProductionCheckPathWithin(path.dirname(directory), from),
  );
}

/** The real folder of the package `name` resolves to from `from`, or null. */
async function locate(
  from: string,
  name: string,
  scope: "process" | "production",
): Promise<string | null> {
  for (const directory of lookupPaths(from, scope)) {
    const folder: string = path.join(directory, ...name.split("/"));
    try {
      await fs.access(path.join(folder, "package.json"));
    } catch {
      continue;
    }
    return fs.realpath(folder);
  }
  return null;
}

/** The named entry paths, excluding wildcard exports, in package-relative order. */
function entryFiles(values: readonly ExportTarget[]): string[] {
  const targets: string[] = [];
  function collect(value: ExportTarget): void {
    if (typeof value === "string") targets.push(value);
    else if (value !== null)
      for (const inner of Object.values(value)) collect(inner);
  }
  values.forEach(collect);
  return [
    ...new Set(
      targets
        .filter((target: string): boolean => !target.includes("*"))
        .map((target: string): string => path.posix.normalize(target)),
    ),
  ].sort(AutoMovieEngineText.compareCodeUnits);
}

/** The names in a folder, or none when it does not exist. */
async function listFolder(folder: string): Promise<string[]> {
  try {
    return await fs.readdir(folder);
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return [];
    throw error;
  }
}
