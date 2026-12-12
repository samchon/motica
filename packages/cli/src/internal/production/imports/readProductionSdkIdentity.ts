import { AutoMovieEngineText } from "@automovie/engine";
import { execFileSync } from "node:child_process";
import { existsSync, type Dirent } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";

import { hashPresentFile } from "../../file/hashPresentFile";
import { hashText } from "../../file/hashText";
import { readErrorCode } from "../../file/readErrorCode";
import { readProductionSdkPackages } from "./readProductionSdkPackages";

/**
 * Identify the resolved SDK's runtime bytes and linked workspace sources.
 * Use process lookup for draw hosts that load SDK packages from the enclosing
 * workspace. Production validation receipts start with declared dependencies.
 */
export async function readProductionSdkIdentity(
  root: string,
  scope: Parameters<typeof readProductionSdkPackages>[1] = "production",
): Promise<string> {
  const packages: Awaited<ReturnType<typeof readProductionSdkPackages>> =
    await readProductionSdkPackages(root, scope);
  const checkouts: Map<string, string[]> = new Map();
  const unversioned: string[] = [];
  for (const { folder } of packages) {
    if (folder.split(path.sep).includes("node_modules")) continue;
    const checkout: string | null = findCheckout(folder);
    if (checkout === null) unversioned.push(folder);
    else {
      const folders: string[] = checkouts.get(checkout) ?? [];
      folders.push(
        path.relative(checkout, folder).split(path.sep).join("/") || ".",
      );
      checkouts.set(checkout, folders);
    }
  }
  return hashText(
    JSON.stringify([
      packages.map(({ signature, manifest }) => [signature, hashText(manifest)]),
      await Promise.all(
        packages.map(({ folder, runtimeEntries, signature }) =>
          unversioned.includes(folder)
            ? Promise.resolve([])
            : readRuntimeArtifacts(folder, runtimeEntries(), signature[2]),
        ),
      ),
      await Promise.all(
        [...checkouts].map(([checkout, folders]) =>
          readCheckout(checkout, folders),
        ),
      ),
      await Promise.all(
        unversioned.map((folder: string) => readFiles(folder, "")),
      ),
    ]),
  );
}

/** Hash the emitted runtime files next to the Node entries, including shared chunks. */
async function readRuntimeArtifacts(
  folder: string,
  entries: readonly string[],
  hashed: readonly (readonly [string, string | null])[],
): Promise<readonly (readonly [string, string | null])[]> {
  const extensions: Set<string> = new Set(entries.map(path.posix.extname));
  if (extensions.has(".js") || extensions.has(".cjs")) {
    extensions.add(".js");
    extensions.add(".cjs");
  }
  extensions.add(".json");
  const admitted: ReadonlySet<string> = new Set(
    hashed.map(([file]): string => path.normalize(file)),
  );
  const directories: string[] = [...new Set(entries.map(path.posix.dirname))].sort(
    AutoMovieEngineText.compareCodeUnits,
  );
  const roots: string[] = [];
  for (const directory of directories) {
    if (!roots.some((root: string): boolean =>
      root === "." || directory.startsWith(`${root}/`),
    )) roots.push(directory);
  }
  return (await Promise.all(
    roots.map((directory: string) =>
      readFiles(folder, directory, (file: string): boolean =>
        extensions.has(path.extname(file)) && !admitted.has(file),
      ),
    ),
  )).flat();
}

/** Find the nearest Git worktree of a resolved link, if there is one. */
function findCheckout(folder: string): string | null {
  for (let current: string = folder; ; current = path.dirname(current)) {
    if (existsSync(path.join(current, ".git"))) return current;
    if (path.dirname(current) === current) return null;
  }
}

/** Read the linked package trees and changes relative to their recorded bytes. */
async function readCheckout(
  checkout: string,
  folders: string[],
): Promise<readonly [string, readonly (readonly [string, string | null])[]]> {
  const selected: string[] = [...folders].sort(AutoMovieEngineText.compareCodeUnits);
  let revision: string;
  try {
    revision = git(checkout, ["rev-parse", "--verify", "HEAD"]).trim();
  } catch {
    return [
      "unrecorded",
      (await Promise.all(
        selected.map((folder: string) => readFiles(checkout, folder)),
      )).flat(),
    ];
  }
  const trees: string = git(checkout, [
    "ls-tree", "-r", "-z", revision, "--", ...selected,
  ]).split("\0").filter(
    (record: string): boolean =>
      record !== "" && isRuntimeFile(record.slice(record.indexOf("\t") + 1)),
  ).join("\0");
  const changed: string[] = [
    ...new Set([
      ...git(checkout, [
        "diff", "--name-only", "--no-renames", "-z", revision, "--", ...selected,
      ]).split("\0"),
      ...git(checkout, [
        "ls-files", "-z", "--others", "--exclude-standard", "--", ...selected,
      ]).split("\0"),
    ]),
  ]
    .filter((file: string): boolean => file !== "" && isRuntimeFile(file))
    .sort(AutoMovieEngineText.compareCodeUnits);
  return [
    trees,
    await Promise.all(
      changed.map(async (file: string) =>
        [file, await hashPresentFile(path.join(checkout, file))] as const,
      ),
    ),
  ];
}

/** Hash a package tree's regular files, optionally only of the runtime formats. */
async function readFiles(
  root: string,
  folder: string,
  accepts?: (file: string) => boolean,
): Promise<readonly (readonly [string, string | null])[]> {
  let files: Dirent[];
  try {
    files = await fs.readdir(path.join(root, folder), { withFileTypes: true });
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return [];
    throw error;
  }
  files.sort((a: Dirent, b: Dirent): number =>
    AutoMovieEngineText.compareCodeUnits(a.name, b.name),
  );
  const rows: (readonly [string, string | null])[] = [];
  for (const file of files) {
    if (file.name === ".git" || file.name === "node_modules") continue;
    const relative: string = path.join(folder, file.name);
    if (file.isDirectory()) rows.push(...(await readFiles(root, relative, accepts)));
    else if (
      file.isFile() && isRuntimeFile(relative) &&
      (accepts === undefined || accepts(relative))
    )
      rows.push([relative, await hashPresentFile(path.join(root, relative))]);
  }
  return rows;
}

/** The package source and emitted trees omit unit tests and internal test fixtures. */
function isRuntimeFile(file: string): boolean {
  const relative: string = file.split(path.sep).join("/");
  return !/\.test\.[cm]?[jt]sx?$/u.test(relative) &&
    !/(?:^|\/)(?:src|lib)\/internal\/test\//u.test(relative);
}

/** Read Git's root-relative data without shell path interpolation. */
function git(checkout: string, args: readonly string[]): string {
  return execFileSync("git", ["--literal-pathspecs", "-C", checkout, ...args], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
    windowsHide: true,
  });
}
