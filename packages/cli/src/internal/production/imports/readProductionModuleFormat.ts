import { readFileSync } from "node:fs";
import { findPackageJSON, type ModuleFormat } from "node:module";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

import { parseJsonFile } from "../../file/parseJsonFile";

/**
 * Name the format Node gives a production source, for a resolver that
 * reported none.
 *
 * Node reads `.mjs`, `.cjs`, `.mts` and `.cts` by their extension, and `.js`
 * and `.ts` by the `type` of the nearest `package.json`. A scope whose `type`
 * is neither `module` nor `commonjs` leaves the format to the syntax detection
 * of Node's own load, as does any other extension.
 *
 * @param file The source's absolute path.
 * @returns The format, or undefined when only Node's load can tell it.
 * @see https://nodejs.org/api/packages.html#determining-module-system
 * @see https://nodejs.org/api/typescript.html#determining-module-system
 */
export function readProductionModuleFormat(
  file: string,
): ModuleFormat | undefined {
  const extension: string = path.extname(file);
  if (extension === ".mjs") return "module";
  if (extension === ".cjs") return "commonjs";
  if (extension === ".mts") return "module-typescript";
  if (extension === ".cts") return "commonjs-typescript";
  if (extension !== ".js" && extension !== ".ts") return undefined;
  const manifest: string | undefined = findPackageJSON(pathToFileURL(file));
  if (manifest === undefined) return undefined;
  const { type }: IPackageScope = parseJsonFile(
    readFileSync(manifest, "utf8"),
    manifest,
  ) as IPackageScope;
  if (type !== "module" && type !== "commonjs") return undefined;
  return extension === ".ts" ? `${type}-typescript` : type;
}

/** The `package.json` field that sets its scope's module system. */
interface IPackageScope {
  type?: string;
}
