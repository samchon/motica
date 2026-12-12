import { AutoMovieTemplateScaffold } from "@automovie/template";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Remove every file under an installation's `.agents/` that its scaffold does
 * not ship, and the folders that leaves empty.
 *
 * AutoMovie owns `AGENTS.md` and `.agents/` (`AutoMovieTemplateScaffold.isInstruction`),
 * so a reinstall leaves `.agents/` holding exactly the installed version's
 * instructions. A scaffold that ships no instructions, a workspace
 * production's, removes nothing. The removal runs before the scaffold is
 * written, so a file whose name changed only in letter case is written anew
 * on a case-insensitive file system instead of removed under its old name.
 *
 * @param directory The installation directory.
 * @param files The scaffold `AutoMovieTemplateScaffold.create` returned for it.
 * @returns The removed files relative to the installation, with forward
 *   slashes.
 */
export function removeUnshippedInstructions(
  directory: string,
  files: Readonly<Record<string, string>>,
): string[] {
  const root: string = path.join(directory, ".agents");
  if (
    Object.keys(files).some(AutoMovieTemplateScaffold.isInstruction) ===
      false ||
    fs.existsSync(root) === false
  )
    return [];
  const removed: string[] = [];
  function visit(folder: string): void {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file: string = path.join(folder, entry.name);
      if (entry.isDirectory()) {
        visit(file);
        if (fs.readdirSync(file).length === 0) fs.rmdirSync(file);
        continue;
      }
      const relative: string = path
        .relative(directory, file)
        .split(path.sep)
        .join("/");
      if (Object.hasOwn(files, relative)) continue;
      fs.rmSync(file);
      removed.push(relative);
    }
  }
  visit(root);
  return removed;
}
