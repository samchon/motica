import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";

import type { AutoMovieCliProductionPageTypes } from "../../production/AutoMovieCliProductionPageTypes";

/**
 * Write an executable subject page and its cleanup handle.
 *
 * Every run of one page kind shares one folder, the root Vite serves it from.
 * Vite's dependency optimizer keys its on-disk cache by the root among other
 * settings (`getConfigHash` in vite 7.3), so a folder per run would pre-bundle
 * the SDK again each time. Each run gets its own HTML and script names under
 * that shared root, including simultaneous runs in one process.
 */
export function writeProductionModulePage(
  props: AutoMovieCliProductionPageTypes.WriteProps,
): AutoMovieCliProductionPageTypes.WrittenPage {
  const module: string = path.resolve(props.root, props.module);
  if (!fs.existsSync(module))
    throw new Error(`The subject module ${module} does not exist`);

  const folder: string = path.join(
    props.root,
    "node_modules",
    ".cache",
    "automovie",
    props.kind,
  );
  const name: string = `${props.kind}-${process.pid}-${randomUUID()}`;
  const entry: string = `${name}.html`;
  const entryScript: string = `${name}.js`;
  const html: string = path.join(folder, entry);
  const script: string = path.join(folder, entryScript);
  const relative: string = path
    .relative(folder, module)
    .split(path.sep)
    .join("/");
  const program: string = props.script(
    relative.startsWith(".") ? relative : `./${relative}`,
  );
  function remove(): void {
    fs.rmSync(html, { force: true });
    fs.rmSync(script, { force: true });
  }
  fs.mkdirSync(folder, { recursive: true });
  try {
    fs.writeFileSync(script, program);
    fs.writeFileSync(
      html,
      `<!doctype html>\n<html><head><meta charset="utf-8" /><title>${props.title}</title></head><body>${props.body}<script type="module" src="./${entryScript}"></script></body></html>\n`,
    );
  } catch (cause) {
    try {
      remove();
    } catch (cleanup) {
      throw new AggregateError([cause, cleanup], "Failed to write and remove the production page");
    }
    throw cause;
  }

  const config: string | undefined = VITE_CONFIG_FILES.map(
    (file: string): string => path.join(props.root, file),
  ).find((file: string): boolean => fs.existsSync(file));
  const publicDir: string = path.join(props.root, "public");
  return {
    folder,
    entry,
    entryScript,
    configFile: config ?? false,
    publicDir: fs.existsSync(publicDir) ? publicDir : false,
    remove,
  };
}

/**
 * The config file names Vite looks for in a root, in Vite's order
 * (`DEFAULT_CONFIG_FILES` in vite 7.3.8 `src/node/constants.ts`), so a
 * production that renames its config keeps it in every CLI page.
 */
const VITE_CONFIG_FILES: readonly string[] = [
  "vite.config.js",
  "vite.config.mjs",
  "vite.config.ts",
  "vite.config.cjs",
  "vite.config.mts",
  "vite.config.cts",
];
