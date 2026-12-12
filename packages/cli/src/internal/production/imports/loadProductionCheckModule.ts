import { importProductionCheckEntry } from "#production-check-entry";
import { AutoMovieEngineText } from "@automovie/engine";
import type { IAutoMovieProductionCheck } from "@automovie/interface";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import {
  createRequire,
  findPackageJSON,
  registerHooks,
  type LoadHookSync,
  type ResolveHookSync,
} from "node:module";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { createProductionCheckInputScope } from "../check/createProductionCheckInputScope";
import { isProductionCheckPathWithin } from "./isProductionCheckPathWithin";
import { readProductionModuleFormat } from "./readProductionModuleFormat";
import { resolveProductionImport } from "./resolveProductionImport";

/**
 * Load check definitions and bind their local sources to the bytes Node loaded.
 */
export async function loadProductionCheckModule(
  root: string,
  module: string,
): Promise<ILoadProductionCheckModuleResult> {
  const directory: string = realpathSync.native(root);
  const load: NodeJS.Require = createRequire(
    path.join(directory, "package.json"),
  );
  const entry: string = realpathSync.native(
    load.resolve(path.resolve(directory, module)),
  );
  const entryUrl: string = pathToFileURL(entry).href;
  const extension: string = path.extname(entry);
  const requireEntry: boolean =
    extension === ".json" || extension === ".cjs" || extension === ".cts";
  const prior: Set<NodeJS.Module | undefined> = new Set(
    Object.values(load.cache),
  );
  const names: Map<string, string> = new Map([[entry, entry]]);
  const packages: Set<string> = new Set();
  function local(
    file: string,
    specifier?: string,
    importer: string = entry,
  ): string | undefined {
    if (
      !path.isAbsolute(file) ||
      path.relative(directory, file).split(path.sep).includes("node_modules")
    )
      return undefined;
    const known: string | undefined = names.get(file);
    if (known !== undefined) return known;
    const physical: string = realpathSync.native(file);

    // Node follows pnpm links to their real paths. A package reached by name
    // outside the production remains a dependency at that resolved path.
    if (specifier === undefined) {
      if (packages.has(file)) return undefined;
    } else if (
      !isProductionCheckPathWithin(directory, physical) &&
      isInstalledPackageFile(specifier, importer, physical)
    ) {
      packages.add(file);
      packages.add(physical);
      return undefined;
    }
    names.set(file, physical);
    names.set(physical, physical);
    return physical;
  }
  function fromUrl(url: string | undefined): string | undefined {
    return url?.startsWith("file:") === true ? fileURLToPath(url) : undefined;
  }
  const edges: Map<string, Set<string>> = new Map([[entry, new Set()]]);
  const digests: Map<string, string | null> = new Map();
  let entryFormat: ReturnType<LoadHookSync>["format"];
  const trackResolve: ResolveHookSync = (specifier, context, next) => {
    const importer: string | undefined = fromUrl(context.parentURL);
    const parent: string | undefined =
      importer === undefined ? undefined : names.get(importer);
    const children: Set<string> | undefined =
      parent === undefined ? undefined : edges.get(parent);
    const result: ReturnType<ResolveHookSync> =
      children !== undefined && parent !== undefined
        ? resolveProductionImport(directory, parent, specifier, context, next)
        : next(specifier, context);
    if (children !== undefined || specifier === entryUrl) {
      const filename: string | undefined = fromUrl(result.url);
      const child: string | undefined =
        filename === undefined ? undefined : local(filename, specifier, parent);
      if (child !== undefined) {
        children?.add(child);
        if (!edges.has(child)) edges.set(child, new Set());
      }
    }
    return result;
  };
  const trackLoad: LoadHookSync = (url, context, next) => {
    const filename: string | undefined = fromUrl(url);
    const file: string | undefined =
      filename === undefined ? undefined : names.get(filename);
    if (file === undefined || !edges.has(file)) return next(url, context);

    // A linked CLI can run under ttsx, which rewrites TypeScript and CommonJS.
    // Give Node the same authored bytes that identify the verification input.
    // ttsx resolves an extensionless or directory import without naming its
    // format, so the source's own extension and package scope name it.
    const format: typeof context.format =
      context.format ?? readProductionModuleFormat(file);
    const result: ReturnType<LoadHookSync> =
      (format === "module-typescript" ||
        format === "commonjs-typescript" ||
        format === "commonjs") &&
      Object.keys(context.importAttributes ?? {}).length === 0
        ? { format, source: readFileSync(file), shortCircuit: true }
        : next(url, context);
    if (
      (result.format === "module" || result.format === "module-typescript") &&
      context.conditions.includes("require")
    )
      throw new Error(
        `Use a native import to verify the source of ${path.relative(directory, file)}. CommonJS require can return an earlier ES module evaluation.`,
      );

    if (file === entry) entryFormat = result.format;
    const raw: typeof result.source = result.source;
    const measured: string | null =
      raw === null || raw === undefined
        ? null
        : createHash("sha256")
            .update(raw instanceof ArrayBuffer ? new Uint8Array(raw) : raw)
            .digest("hex");
    const former: string | null | undefined = digests.get(file);
    digests.set(
      file,
      former === undefined || former === measured ? measured : null,
    );
    return result;
  };
  const hooks: ReturnType<typeof registerHooks> = registerHooks({
    resolve: trackResolve,
    load: trackLoad,
  });
  let namespace: ILoadProductionCheckModuleNamespace | null | undefined;
  try {
    // Native CommonJS loading exposes the original dependency specifiers to
    // the hooks, including require() of an installed ES module.
    namespace = (
      requireEntry ? load(entry) : await importProductionCheckEntry(entryUrl)
    ) as typeof namespace;
  } finally {
    hooks.deregister();
  }

  const common: Map<string, NodeJS.Module> = new Map();
  for (const [native, file] of names) {
    const loaded: NodeJS.Module | undefined = load.cache[native];
    if (loaded !== undefined) common.set(file, loaded);
  }
  let cacheNames: Map<NodeJS.Module, string> | undefined;
  for (const [file, children] of edges) {
    const parent: NodeJS.Module | undefined = common.get(file);
    if (parent === undefined) continue;
    if (prior.has(parent)) digests.set(file, null);

    // An ESM JSON import is shared through a cache record with only exports
    // and loaded. Its source and ESM edges already came from the native hooks.
    if (!Array.isArray(parent.children)) continue;
    for (const child of parent.children) {
      let filename: string | undefined = child.filename;
      if (typeof filename !== "string") {
        // A CommonJS require can reuse that same JSON record without a
        // filename. Recover its exact cache key before checking old loads.
        if (cacheNames === undefined) {
          cacheNames = new Map();
          for (const [key, record] of Object.entries(load.cache))
            if (record !== undefined) cacheNames.set(record, key);
        }
        filename = cacheNames.get(child);
      }
      const dependency: string | undefined =
        filename === undefined ? undefined : local(filename);
      if (dependency === undefined) continue;
      children.add(dependency);
      common.set(dependency, child);
      if (!edges.has(dependency)) edges.set(dependency, new Set());
      if (prior.has(child)) digests.set(dependency, null);
    }
  }
  function sources(file: string | undefined): ReadonlyMap<string, string> {
    const selected: string = file ?? entry;
    const visited: Set<string> = new Set([selected]);
    const measured: Map<string, string> = new Map();
    for (const current of visited) {
      const reference: string = path.relative(directory, current);
      const hash: string | null | undefined = digests.get(current);
      if (!edges.has(current))
        throw new Error(
          `Verification source was not loaded by ${module}: ${reference}.`,
        );
      if (typeof hash !== "string")
        throw new Error(
          `Verification source could not be observed: ${reference}. Run check in a fresh process.`,
        );
      measured.set(reference, hash);
      for (const child of edges.get(current)!) visited.add(child);
    }
    return new Map(
      [...measured].sort(([left], [right]) =>
        AutoMovieEngineText.compareCodeUnits(left, right),
      ),
    );
  }
  await createProductionCheckInputScope(directory).verifySources(
    sources(undefined),
  );
  const targets: unknown =
    !requireEntry &&
    (entryFormat === "commonjs" || entryFormat === "commonjs-typescript")
      ? (namespace?.default as typeof namespace)?.default
      : namespace?.default;
  if (!Array.isArray(targets))
    throw new Error(`${module} must default-export verification targets.`);
  return { targets, sources };
}

/**
 * Confirm a bare import belongs to a package Node can resolve natively.
 */
function isInstalledPackageFile(
  specifier: string,
  importer: string,
  file: string,
): boolean {
  if (
    specifier.startsWith(".") ||
    specifier.startsWith("#") ||
    specifier.startsWith("file:") ||
    path.isAbsolute(specifier)
  )
    return false;
  try {
    // Native resolution ignores compiler aliases and canonicalizes pnpm links.
    const manifest: string | undefined = findPackageJSON(specifier, importer);
    return (
      manifest !== undefined &&
      isProductionCheckPathWithin(
        path.dirname(realpathSync.native(manifest)),
        file,
      )
    );
  } catch {
    return false;
  }
}

interface ILoadProductionCheckModuleResult {
  readonly targets: readonly IAutoMovieProductionCheck[];
  readonly sources: (file: string | undefined) => ReadonlyMap<string, string>;
}

interface ILoadProductionCheckModuleNamespace {
  default?: unknown;
}
