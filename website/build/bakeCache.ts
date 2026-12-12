import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { IPlaygroundComposition } from "@automovie/gallery";
import type { checkSceneTakes } from "@automovie/gallery/checks";

const SITE: string = path.resolve(__dirname, "..");

/**
 * The source trees a take depends on: the packages the take worker runs and the
 * site's own modules between the composition and the packages. The page's side
 * of the worker is left out, since it computes nothing. The fingerprint also
 * hashes every module the computation actually loads, so an import outside
 * these trees still invalidates the takes.
 */
const SOURCES: readonly string[] = [
  "../packages/interface/src",
  "../packages/engine/src",
  "../packages/human/src",
  "../packages/motions/src",
  "../packages/archetypes/src",
  "../packages/render/src",
  "../gallery/src",

  // The installed versions, such as the physics engine a take may run.
  "../pnpm-lock.yaml",
];

/** Bump to recompute every take when what is stored changes. */
const VERSION: string = "3";

/**
 * The entry modules of what a worker computes and stores. Their loaded closure
 * is part of the fingerprint.
 */
const ENTRIES: readonly string[] = [
  require.resolve("../../gallery/src/takes/package/TakeCompute.ts"),
  require.resolve("../../gallery/src/baked/BakedTake.ts"),
];

/**
 * The entry modules of the scene checks' verdict: the named checks that judge
 * a played take and the admission that plays it. The checks import the
 * admission only for its types, so both are entries.
 */
const CHECKS: readonly string[] = [
  require.resolve("../../gallery/src/checks/sceneChecks.ts"),
  require.resolve("../../gallery/src/checks/checkSceneTakes.ts"),
];

/**
 * Where the gallery bake keeps its verified results, and the input keys they
 * are kept under.
 *
 * The bake and the scene checks derive the same keys from the same inputs, so
 * the scene checks find a take's verdict only when the bake played that take
 * from byte-identical inputs and judged it with byte-identical checks.
 */
export namespace bakeCache {
  /**
   * The cache's folder: `AUTOMOVIE_BAKE_CACHE`, or `.bake-cache` in the site. A
   * qualification run can keep its cache apart from the normal website output.
   */
  export const DIRECTORY: string = path.resolve(
    process.env.AUTOMOVIE_BAKE_CACHE ?? path.join(SITE, ".bake-cache"),
  );

  /** The folder of verified results, which CI keeps between runs. */
  export const RESULTS: string = path.join(DIRECTORY, "results");

  /** Verdicts for completed scene checks outside the bake's take roster. */
  export const SCENE_CHECKS: string = path.join(DIRECTORY, "scene-checks");

  /**
   * Bind the source tree before the runner loads its catalog and checks. The
   * loaded modules will identify the actual cache keys, but a later file hash
   * alone cannot tell if the parent loaded the previous version of a module.
   */
  export function prepareSourceLoadCheck(): () => void {
    const selected: string = sourceLoadDigest();
    return (): void => {
      if (sourceLoadDigest() !== selected)
        throw new Error("Gallery sources changed while verification loaded its inputs");
    };
  }

  /**
   * Hash the runtime, the source trees and the computation's loaded modules, in
   * a stable order. Installed packages are identified by the lockfile.
   *
   * @returns The hex digest every take key starts from.
   */
  export function fingerprint(): string {
    const files: Set<string> = new Set();
    for (const source of SOURCES) {
      const root: string = path.join(SITE, source);
      if (fs.statSync(root).isDirectory()) tree(root, files);
      else files.add(root);
    }
    for (const entry of ENTRIES)
      // Without the module graph the closure is unknown, so every package and
      // site source counts.
      if (closure(entry, files) === false)
        for (const root of [
          path.join(SITE, "src"),
          path.join(SITE, "../gallery/src"),
          path.join(SITE, "../packages"),
        ])
          tree(root, files);
    return digest(`${VERSION}\0${process.version}\0`, files);
  }

  /**
   * The key a take is kept under: the fingerprint, the scene rate and the whole
   * composition.
   *
   * @param fingerprint What `fingerprint` returned.
   * @param composition What the take performs.
   * @param fps The take's sampling rate.
   * @returns The hex key.
   */
  export function take(
    fingerprint: string,
    composition: IPlaygroundComposition,
    fps: number,
  ): string {
    return crypto
      .createHash("sha256")
      .update(fingerprint)
      .update(String(fps))
      .update(JSON.stringify(composition))
      .digest("hex");
  }

  /**
   * Hash the named scene checks' loaded modules: every reader, the playing of a
   * take and the packages they reach. A changed check never reads a verdict an
   * older check gave.
   *
   * @returns The hex digest every check key includes.
   */
  export function checks(): string {
    const files: Set<string> = new Set();
    for (const entry of CHECKS)
      // Without the module graph the closure is unknown, so every build,
      // package and site source counts.
      if (closure(entry, files) === false)
        for (const root of [
          path.join(SITE, "build"),
          path.join(SITE, "src"),
          path.join(SITE, "../gallery/src"),
          path.join(SITE, "../packages"),
        ])
          tree(root, files);
    return digest(`checks\0${process.version}\0`, files);
  }

  /** Reject conclusions filed after a worker could have loaded different inputs. */
  export function assertCurrent(sources: string, judges: string): void {
    if (sources !== fingerprint() || judges !== checks())
      throw new Error("Gallery sources changed after verification selected its inputs");
  }

  /**
   * The key the scene checks' verdict on one played take is kept under: the
   * take's own key, the checks' digest and the take's place in its scene, which
   * selects the readers and names the take in every reason.
   *
   * @param take What `take` returned for the take's composition.
   * @param checks What `checks` returned.
   * @param job The take's place in its scene.
   * @returns The hex key.
   */
  export function check(
    take: string,
    checks: string,
    job: checkSceneTakes.ITakeJob,
  ): string {
    return crypto
      .createHash("sha256")
      .update(`${take}\0${checks}\0${JSON.stringify(job)}`)
      .digest("hex");
  }

  /**
   * A take's result file.
   *
   * @param directory The folder.
   * @param key The take's key.
   * @returns The file's path.
   */
  export function resultPath(directory: string, key: string): string {
    return path.join(directory, `${key}.result`);
  }

  /**
   * A verdict's file.
   *
   * @param directory The folder.
   * @param key The verdict's key.
   * @returns The file's path.
   */
  export function checkPath(directory: string, key: string): string {
    return path.join(directory, `${key}.check`);
  }
}

/** A digest of the source inputs, independent of what Node has loaded. */
function sourceLoadDigest(): string {
  const files: Set<string> = new Set();
  for (const source of [...SOURCES, "build", "src/baked", "src/motions"]) {
    const root: string = path.join(SITE, source);
    if (fs.statSync(root).isDirectory()) tree(root, files);
    else files.add(root);
  }
  return digest("gallery-load\0", files);
}

/*
 * Add an entry's loaded closure, or report that the entry is not loaded. Node
 * records a cached module as a child of each later importer, so the walk from
 * an entry reaches its whole static closure.
 */
function closure(entry: string, files: Set<string>): boolean {
  const loaded: NodeJS.Module | undefined = require.cache[entry];
  if (loaded === undefined) return false;
  const stack: NodeJS.Module[] = [loaded];
  const seen: Set<NodeJS.Module> = new Set();
  while (stack.length !== 0) {
    const node: NodeJS.Module = stack.pop()!;
    if (
      seen.has(node) ||
      node.filename.includes(`${path.sep}node_modules${path.sep}`)
    )
      continue;
    seen.add(node);
    files.add(node.filename);
    stack.push(...node.children);
  }
  return true;
}

/* Add production files. Loaded test helpers still count through `closure`. */
function tree(root: string, files: Set<string>): void {
  for (const file of fs.readdirSync(root, { recursive: true })) {
    const full: string = path.join(root, String(file));
    if (
      !full.includes(`${path.sep}node_modules${path.sep}`) &&
      !full.includes(`${path.sep}internal${path.sep}test${path.sep}`) &&
      !/\.test\.tsx?$/u.test(full) &&
      fs.statSync(full).isFile()
    )
      files.add(full);
  }
}

/* Hash the files by their site-relative names in code-unit order. */
function digest(prefix: string, files: ReadonlySet<string>): string {
  const hash: crypto.Hash = crypto.createHash("sha256");
  hash.update(prefix);
  const names: string[] = [...files]
    .map((file: string): string =>
      path.relative(SITE, file).replaceAll("\\", "/"),
    )
    .sort((a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of names) {
    const bytes: Buffer = fs.readFileSync(path.join(SITE, name));
    hash.update(`${name}\0${bytes.byteLength}\0`);
    hash.update(bytes);
  }
  return hash.digest("hex");
}
