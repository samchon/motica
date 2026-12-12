import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as fs from "node:fs/promises";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, test } from "vitest";

import { loadProductionCheckModule } from "./loadProductionCheckModule";

type Loaded = Awaited<ReturnType<typeof loadProductionCheckModule>>;

describe("loadProductionCheckModule", () => {
  test("binds each local source the entry loaded to the bytes Node read, apart from installed packages", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const files: Record<"src/check.ts" | "src/target.ts" | "src/id.ts", string> = {
        "src/check.ts": 'import { target } from "./target";\nimport { tag } from "dep";\nexport default [target(tag)];\n',
        "src/target.ts": 'import { id } from "./id.ts";\nexport const target = (tag: string) => ({ id: id + tag, checks: [] });\n',
        "src/id.ts": 'export const id: string = "chair";\n',
      };
      for (const [file, text] of Object.entries(files)) await write(root, file, text);
      await write(root, "node_modules/dep/package.json", '{"name":"dep","type":"module","exports":"./index.js"}');
      await write(root, "node_modules/dep/index.js", 'export const tag = "-1";\n');

      const loaded: Loaded = await loadProductionCheckModule(root, "src/check.ts");
      assert.deepEqual(loaded.targets, [{ id: "chair-1", checks: [] }]);
      const digest = (file: keyof typeof files): [string, string] => [
        path.join(...file.split("/")),
        createHash("sha256").update(files[file]).digest("hex"),
      ];
      // Sorted by path, the entry's whole local graph.
      assert.deepEqual([...loaded.sources(undefined)], [digest("src/check.ts"), digest("src/id.ts"), digest("src/target.ts")]);
      // A loaded source's own subtree.
      assert.deepEqual([...loaded.sources(path.join(root, "src", "target.ts"))], [digest("src/id.ts"), digest("src/target.ts")]);
    });
  });

  test("binds a source a compiling runtime resolved without a format to its authored bytes", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const files: Record<"src/check.ts" | "src/target.ts", string> = {
        "src/check.ts": 'import { target } from "./target";\nexport default [target];\n',
        "src/target.ts": 'export const target: { id: string; checks: [] } = { id: "desk", checks: [] };\n',
      };
      for (const [file, text] of Object.entries(files)) await write(root, file, text);

      // Like ttsx, rescue an extensionless import without naming its format
      // and serve every TypeScript source compiled.
      const runtime: ReturnType<typeof registerHooks> = registerHooks({
        resolve: (specifier, context, next) => {
          try {
            return next(specifier, context);
          } catch (error) {
            if (!specifier.startsWith("./")) throw error;
            return { shortCircuit: true, url: new URL(`${specifier}.ts`, context.parentURL).href };
          }
        },
        load: (url, context, next) =>
          url.endsWith(".ts")
            ? { shortCircuit: true, format: "module", source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), "utf8")) }
            : next(url, context),
      });
      try {
        const loaded: Loaded = await loadProductionCheckModule(root, "src/check.ts");
        assert.deepEqual(loaded.targets, [{ id: "desk", checks: [] }]);
        assert.deepEqual(
          [...loaded.sources(undefined)],
          (["src/check.ts", "src/target.ts"] as const).map((file): [string, string] => [
            path.join(...file.split("/")),
            createHash("sha256").update(files[file]).digest("hex"),
          ]),
        );
      } finally {
        runtime.deregister();
      }
    });
  });

  test("refuses a source the entry did not load", async () => {
    await withProduction(async (root: string): Promise<void> => {
      await write(root, "src/check.mjs", "export default [];\n");
      await write(root, "src/other.mjs", "export {};\n");
      const loaded: Loaded = await loadProductionCheckModule(root, "src/check.mjs");
      assert.throws(() => loaded.sources(path.join(root, "src", "other.mjs")), {
        message: `Verification source was not loaded by src/check.mjs: ${path.join("src", "other.mjs")}.`,
      });
    });
  });

  test("reads CommonJS targets from the default export and refuses one this process loaded before", async () => {
    await withProduction(async (root: string): Promise<void> => {
      await write(root, "src/check.cjs", 'exports.default = [{ id: require("./id.cjs").id, checks: [] }];\n');
      await write(root, "src/id.cjs", 'exports.id = "lamp";\n');
      const loaded: Loaded = await loadProductionCheckModule(root, "src/check.cjs");
      assert.deepEqual(loaded.targets, [{ id: "lamp", checks: [] }]);
      assert.deepEqual([...loaded.sources(undefined).keys()], [path.join("src", "check.cjs"), path.join("src", "id.cjs")]);
      // Node's CommonJS cache would hand back the first evaluation unmeasured.
      await assert.rejects(loadProductionCheckModule(root, "src/check.cjs"), {
        message: `Verification source could not be observed: ${path.join("src", "check.cjs")}. Run check in a fresh process.`,
      });
    });
  });

  test("refuses an entry whose default export is not a target list", async () => {
    await withProduction(async (root: string): Promise<void> => {
      for (const [file, text] of [
        ["src/none.mjs", "export const targets = [];\n"],
        ["src/object.mjs", "export default { targets: [] };\n"],
      ] as const) {
        await write(root, file, text);
        await assert.rejects(loadProductionCheckModule(root, file), {
          message: `${file} must default-export verification targets.`,
        });
      }
    });
  });
});

async function write(root: string, file: string, text: string): Promise<void> {
  const target: string = path.join(root, ...file.split("/"));
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, text);
}

async function withProduction(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "automovie-check-module-")));
  try {
    await fs.writeFile(path.join(root, "package.json"), '{"name":"film","type":"module"}');
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}
