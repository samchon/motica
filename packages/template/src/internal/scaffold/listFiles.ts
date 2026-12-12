import * as fs from "node:fs";
import * as path from "node:path";

/**
 * List scaffold files as root-relative paths with the host separator.
 *
 * Visit each directory in UTF-16 code-unit order. Skip local tooling
 * directories, compiler outputs, and non-regular entries such as symlinks.
 *
 * @param root Absolute scaffold directory.
 */
export function listFiles(root: string): string[] {
  const out: string[] = [];
  function walk(dir: string): void {
    // UTF-16 code-unit order, the order of the engine's
    // `AutoMovieEngineText.compareCodeUnits`. This package does not depend on
    // the engine, so it keeps this one local copy.
    const entries: fs.Dirent[] = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort(
        (left: fs.Dirent, right: fs.Dirent): number =>
          Number(left.name > right.name) - Number(left.name < right.name),
      );
    for (const entry of entries) {
      const full: string = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (UNSHIPPED_DIRECTORIES.has(entry.name) === false) walk(full);
      } else if (entry.isFile() && UNSHIPPED_FILES.test(entry.name) === false)
        out.push(path.relative(root, full));
    }
  }
  walk(root);
  return out;
}

/**
 * Directory names that hold local project work rather than scaffold inputs.
 */
const UNSHIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  ".cache",
  ".git",
  "node_modules",
]);

/**
 * Compiler output files that are never authored scaffold inputs.
 */
const UNSHIPPED_FILES: RegExp =
  /(?:\.(?:c|m)?js(?:\.map)?|\.d\.(?:c|m)?ts|\.tsbuildinfo)$/u;
