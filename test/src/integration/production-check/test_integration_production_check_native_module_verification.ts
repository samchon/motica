import type { IAutoMovieProductionCheck } from "@automovie/interface";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

import { repositoryRoot } from "../../internal/evidence/repositoryRoot";

/**
 * `automovie check` loads a type-module production's checks natively in its
 * own Node process and proves each measured result by the bytes Node loaded.
 * Only the executable in a real process, with real files, preloads and links,
 * shows that.
 *
 * Scenarios, each a type-module production checked by the bundled CLI:
 *
 * 1. The imported target beside the entry is read, and a disabled required row
 *    blocks its stage.
 * 2. A measured result turns stale when its source changes and failed when
 *    rerun; it stays when an unselected target changes and is invalidated when
 *    its own dependency changes.
 * 3. Installed and linked dependencies verify; outside aliases and missing
 *    imports are refused.
 * 4. Authored bytes verify despite loader transforms; a source changed during
 *    load, a source a preload placed in Node's module caches first, and an ES
 *    module entry a preload imported before it changed (and its CommonJS
 *    require) are refused.
 * 5. A named passage is measured at the observed instant and fails once its
 *    witness no longer holds.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each verified load path, the stale, failed and invalidated states, and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Runs `automovie check --json` from the bundled CLI in a new Node process per case against real production folders, preloads and links.
 * @evidence contracts/development/testing.md#independent-expectations Expects exit codes, check states and refusal reasons that follow from the file changes and preloads each case makes, not from the CLI's own output.
 */
export async function test_integration_production_check_native_module_verification(): Promise<void> {
  const workspace: string = await fs.mkdtemp(
    path.join(os.tmpdir(), "automovie-check-module-"),
  );
  let productions: number = 0;
  try {
    const cli: string = path.join(workspace, "automovie.cjs");
    await build({
      entryPoints: [path.join(repositoryRoot(), "packages/cli/src/bin.ts")],
      bundle: true,
      platform: "node",
      format: "cjs",
      logLevel: "silent",
      outfile: cli,
    });

    /** One production: a type-module package with its own import map. */
    async function production(
      files: Readonly<Record<string, string>>,
    ): Promise<string> {
      const root: string = path.join(workspace, `production-${++productions}`);
      await write(
        path.join(root, "package.json"),
        '{"type":"module","imports":{"#other-target":"./src/executable/other.ts"}}\n',
      );
      for (const [name, contents] of Object.entries(files))
        await write(path.join(root, name), contents);
      return root;
    }

    async function write(file: string, contents: string): Promise<void> {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, contents);
    }

    // Each case's process takes only the Node options the case names. The
    // runner's `NODE_OPTIONS` would preload its own source loader into every
    // process it starts (ttsx does), which then serves the production's
    // TypeScript in place of Node, and Node's own load is what this proves.
    const native: NodeJS.ProcessEnv = {
      ...process.env,
      NODE_OPTIONS: undefined,
    };

    /** Run `automovie check --subject chair --json` in a new Node process. */
    function check(
      root: string,
      args: readonly string[],
      nodeOptions: readonly string[] = [],
    ): SpawnSyncReturns<string> {
      const result: SpawnSyncReturns<string> = spawnSync(
        process.execPath,
        [...nodeOptions, cli, "check", "--subject", "chair", "--json", ...args],
        {
          cwd: root,
          env: native,
          encoding: "utf8",
          windowsHide: true,
          timeout: 20_000,
        },
      );
      assert.ifError(result.error);
      return result;
    }

    function expect(
      result: SpawnSyncReturns<string>,
      exit: number,
      state: string,
    ): void {
      assert.equal(result.status, exit, result.stderr);
      assert.match(result.stdout, new RegExp(`"state": "${state}"`, "u"));
    }

    function refused(result: SpawnSyncReturns<string>, reason: RegExp): void {
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.stderr, reason);
    }

    /** A chair check measuring `model.txt` plus an imported adjustment. */
    function definition(dependency: string, scoped: boolean = false): string {
      return [
        'import { readFileSync } from "node:fs";',
        dependency,
        'export default { id:"chair", checks:[{ id:"fit", title:"Check the fit", scope:"support", kind:"measure",',
        scoped ? 'source:"src/executable/chair.ts",' : "",
        'inputs:["model.txt"], unit:"cm", minimum:2, measure: (directory: string): number => Number(readFileSync(directory + "/model.txt", "utf8")) + adjustment }], required:{handoff:["fit"]} };',
      ].join("\n");
    }

    /** A production whose check entry imports the chair definition. */
    function measured(chair: string): Promise<string> {
      return production({
        "model.txt": "3",
        "src/executable/check.ts":
          'import chair from "./chair.ts";\nexport default [chair];\n',
        "src/executable/chair.ts": chair,
      });
    }

    const RUN: readonly string[] = ["--run", "--require", "handoff"];

    // Reads the imported target beside the entry and blocks a stage on a disabled required row.
    {
      const root: string = await production({
        "src/unrelated.ts": "export const draft =",
        "src/executable/check.ts":
          'import chair from "./chair.ts";\nexport default [chair];\n',
        "src/executable/chair.ts": [
          'const stage: string = "handoff";',
          'export default { id:"chair", checks:[{ id:"fit", title:"Check the fit", scope:"support", enabled:false, kind:"measure", inputs:["src/executable/chair.ts"], unit:"m", minimum:0, measure: (): number => 1 }], required:{[stage]:["fit"]} };',
        ].join("\n"),
      });
      expect(check(root, []), 0, "disabled");
      const gate: SpawnSyncReturns<string> = check(root, [
        "--require",
        "handoff",
      ]);
      assert.equal(gate.status, 1, gate.stderr);
      assert.match(gate.stdout, /"blocked": true/u);
    }

    // Marks a measured result stale when its source changes and failed when rerun.
    {
      const root: string = await measured(
        definition("const adjustment: number = 0;"),
      );
      expect(check(root, RUN), 0, "passed");
      await write(
        path.join(root, "src/executable/chair.ts"),
        definition("const adjustment: number = -2;"),
      );
      expect(check(root, ["--require", "handoff"]), 1, "stale");
      expect(check(root, RUN), 1, "failed");
    }

    // Verifies installed and linked dependencies and refuses outside aliases and missing imports.
    {
      const root: string = await measured(
        definition('import { adjustment } from "installed-sdk";'),
      );
      const chair: string = path.join(root, "src/executable/chair.ts");
      const linkedPackage: string = path.join(
        workspace,
        `linked-sdk-${productions}`,
      );
      for (const directory of [
        path.join(root, "node_modules", "installed-sdk"),
        linkedPackage,
      ]) {
        await write(
          path.join(directory, "package.json"),
          '{"type":"module","exports":"./index.js"}\n',
        );
        await write(
          path.join(directory, "index.js"),
          "export const adjustment = 0;\n",
        );
      }
      const link: string = path.join(root, "node_modules", "linked-sdk");
      await fs.symlink(linkedPackage, link, "junction");
      try {
        expect(check(root, RUN), 0, "passed");
        await write(
          chair,
          definition('import { adjustment } from "linked-sdk";'),
        );
        expect(check(root, RUN), 0, "passed");

        const aliasPreload: string = path.join(
          root,
          "src/executable/alias.cjs",
        );
        const external: string = pathToFileURL(
          path.join(linkedPackage, "index.js"),
        ).href;
        await write(
          aliasPreload,
          [
            'const { registerHooks } = require("node:module");',
            "registerHooks({ resolve(specifier, context, next) {",
            '  if (specifier === "external-file" || specifier === "#external-file")',
            `    return next(${JSON.stringify(external)}, context);`,
            "  return next(specifier, context);",
            "} });",
          ].join("\n"),
        );
        for (const alias of ["external-file", "#external-file"]) {
          await write(
            chair,
            definition(`import { adjustment } from "${alias}";`),
          );
          refused(
            check(root, ["--run"], ["--require", aliasPreload]),
            /outside the project and its Git checkout/u,
          );
        }
        for (const missing of ["./missing.ts", "#missing-target"]) {
          await write(
            chair,
            definition(`import { adjustment } from "${missing}";`),
          );
          const result: SpawnSyncReturns<string> = check(root, ["--run"]);
          assert.equal(result.status, 1);
          assert.ok(
            result.stderr.includes(path.basename(missing)),
            result.stderr,
          );
        }
      } finally {
        await fs.unlink(link);
      }
    }

    // Keeps a measured result when an unselected target changes and invalidates it when its own dependency changes.
    {
      const root: string = await production({
        "model.txt": "3",
        "src/executable/check.ts":
          'import chair from "./chair";\nimport other from "#other-target";\nexport default [chair, other];\n',
        "src/executable/other.ts":
          'export default { id: "table", checks: [] };\n',
        "src/executable/shared/index.ts":
          "export const adjustment: number = 0;\n",
        "src/executable/chair.ts": definition(
          'import { adjustment } from "./shared";',
          true,
        ),
      });
      expect(check(root, RUN), 0, "passed");
      await write(
        path.join(root, "src/executable/other.ts"),
        'export default { id: "desk", checks: [] };\n',
      );
      expect(check(root, ["--require", "handoff"]), 0, "passed");
      await write(
        path.join(root, "src/executable/shared/index.ts"),
        "export const adjustment: number = -2;\n",
      );
      expect(check(root, ["--require", "handoff"]), 1, "stale");
    }

    // Verifies authored bytes despite loader transforms and refuses a source changed during load.
    {
      const root: string = await production({
        "model.txt": "3",
        "src/executable/check.ts":
          'import chair from "./chair";\nexport default [chair];\n',
        "src/executable/shared/index.ts":
          "export const adjustment: number = 0;\n",
        "src/executable/chair.ts": definition("const adjustment: number = 0;"),
        "src/executable/compiler.cjs": [
          'const { registerHooks } = require("node:module");',
          "registerHooks({ load(url, context, next) {",
          "  const loaded = next(url, context);",
          '  if (!url.endsWith("/chair.ts")) return loaded;',
          '  return { ...loaded, source: Buffer.from(loaded.source).toString("utf8").replace("adjustment: number = 0", "adjustment: number = -100") };',
          "} });",
        ].join("\n"),
      });
      expect(
        check(root, RUN, [
          "--require",
          path.join(root, "src/executable/compiler.cjs"),
        ]),
        0,
        "passed",
      );
      await write(
        path.join(root, "src/executable/chair.ts"),
        definition(
          [
            'import { writeFileSync } from "node:fs";',
            'import { adjustment } from "./shared";',
            'writeFileSync(new URL("./shared/index.ts", import.meta.url), "export const adjustment: number = -2;\\n");',
          ].join("\n"),
          true,
        ),
      );
      refused(check(root, RUN), /Verification source changed after it loaded/u);
    }

    // Refuses sources that a preload placed in Node's module caches first.
    {
      const shape: string = '{"adjustment":0}\n';
      const root: string = await production({
        "model.txt": "3",
        "src/executable/check.ts":
          'import chair from "./chair.ts";\nexport default [chair];\n',
        "src/executable/native-shape.json": shape,
        "src/executable/chair.ts": definition(
          [
            'import shape from "./native-shape.json" with { type: "json" };',
            "const adjustment: number = shape.adjustment;",
          ].join("\n"),
        ),
        "src/executable/native-shape.cjs": [
          'const shape = require("./native-shape.json");',
          'exports.default = [{ id: "chair", checks: [{ id: "fit", title: "Check shape", scope: "support", kind: "measure", inputs: ["model.txt"], unit: "cm", minimum: 2, measure: () => 3 + shape.adjustment }], required: { handoff: ["fit"] } }];',
        ].join("\n"),
        "src/executable/cache-shape.mjs":
          'import "./native-shape.json" with { type: "json" };\n',
        "src/executable/value.cjs": "module.exports = 3;\n",
        "src/executable/cached.cjs": [
          'const value = require("./value.cjs");',
          'exports.default = [{ id: "chair", checks: [{ id: "fit", title: "Check fit", scope: "chair", kind: "measure", inputs: ["model.txt"], unit: "cm", minimum: 2, measure: () => value }], required: { handoff: ["fit"] } }];',
        ].join("\n"),
        "src/executable/cache-common.cjs": [
          'require("./value.cjs");',
          'require("node:fs").writeFileSync(require("node:path").join(__dirname, "value.cjs"), "module.exports = 1;\\n");',
        ].join("\n"),
      });
      const executable: string = path.join(root, "src", "executable");
      const preload = async (name: string): Promise<string> =>
        fs.realpath(path.join(executable, name));
      const jsonPreload: readonly string[] = [
        "--import",
        pathToFileURL(await preload("cache-shape.mjs")).href,
      ];

      expect(check(root, RUN), 0, "passed");
      await write(
        path.join(executable, "native-shape.json"),
        '{"adjustment":-2}\n',
      );
      expect(check(root, ["--require", "handoff"]), 1, "stale");
      refused(
        check(root, RUN, jsonPreload),
        /Verification source could not be observed: .*native-shape\.json/u,
      );
      await write(path.join(executable, "native-shape.json"), shape);
      const commonJson: readonly string[] = [
        "--module",
        path.join(executable, "native-shape.cjs"),
        ...RUN,
      ];
      expect(check(root, commonJson), 0, "passed");
      refused(
        check(root, commonJson, jsonPreload),
        /Verification source could not be observed: .*native-shape\.json/u,
      );

      const common: readonly string[] = [
        "--module",
        path.join(executable, "cached.cjs"),
        ...RUN,
      ];
      expect(check(root, common), 0, "passed");
      refused(
        check(root, common, ["--require", await preload("cache-common.cjs")]),
        /Verification source could not be observed: .*value\.cjs/u,
      );
    }

    // Refuses an ES module entry a preload imported before it changed, and its CommonJS require.
    {
      function delivered(report: string): string {
        return `export default ${JSON.stringify([
          {
            id: "chair",
            checks: [
              {
                id: "released",
                title: "Check output",
                scope: "film",
                kind: "delivery",
                subject: "chair",
                report,
              },
            ],
            required: { handoff: ["released"] },
          },
        ])};\n`;
      }
      const root: string = await production({
        "film.mp4": "first film",
        "valid.json": JSON.stringify({
          subject: "chair",
          status: "published",
          video: "film.mp4",
          source: {
            file: ".render-fixture/film.mp4",
            sha256: createHash("sha256").update("first film").digest("hex"),
          },
        }),
        "src/executable/delivery.mjs": delivered("valid.json"),
        "src/executable/mixed.cjs":
          'exports.default = require("./delivery.mjs").default;\n',
        "src/executable/cache-delivery.mjs": [
          'import "./delivery.mjs";',
          'import { writeFileSync } from "node:fs";',
          `writeFileSync(new URL("./delivery.mjs", import.meta.url), ${JSON.stringify(delivered("missing.json"))});`,
        ].join("\n"),
      });
      const executable: string = path.join(root, "src", "executable");
      const esm: readonly string[] = [
        "--module",
        path.join(executable, "delivery.mjs"),
        "--require",
        "handoff",
      ];
      const preload: readonly string[] = [
        "--import",
        pathToFileURL(await fs.realpath(path.join(executable, "cache-delivery.mjs")))
          .href,
      ];
      expect(check(root, esm), 0, "passed");
      refused(
        check(root, esm, preload),
        /Verification source could not be observed: .*delivery\.mjs/u,
      );
      await write(
        path.join(executable, "delivery.mjs"),
        delivered("valid.json"),
      );
      refused(
        check(
          root,
          [
            "--module",
            path.join(executable, "mixed.cjs"),
            "--require",
            "handoff",
          ],
          preload,
        ),
        /Use a native import to verify the source of .*delivery\.mjs/u,
      );
    }

    // Measures a named passage at the observed instant and fails once the witness no longer holds.
    {
      const receiving = {
        seconds: 0.75,
        subject: "receiver",
        hand: "right",
        prop: "mug",
        holds: true,
        gap: 0.001,
      };
      const root: string = await production({
        "src/executable/played-passage.json": JSON.stringify([receiving]),
        "src/executable/passage.ts": `import played from "./played-passage.json" with { type: "json" };
export default [{
  id: "chair",
  checks: [{
    id: "contact", title: "Read receiving contact",
    scope: "receiver right hand, mug at 0.75 s",
    kind: "measure", inputs: ["src/executable/played-passage.json"],
    unit: "m", maximum: 0.002,
    measure() {
      const contact = played.find((row) =>
        row.seconds === 0.75 && row.subject === "receiver" &&
        row.hand === "right" && row.prop === "mug" && row.holds);
      if (contact === undefined) throw new Error("Missing played receiving contact");
      return contact.gap;
    },
  }, {
    id: "later", title: "Check the following passage", scope: "next passage",
    kind: "measure", inputs: ["src/executable/played-passage.json"],
    unit: "m", minimum: 0,
    measure() { throw new Error("The next passage was opened"); },
  }],
  required: { handoff: ["contact"] },
}];
`,
      });
      const contact: readonly string[] = [
        "--module",
        path.join(root, "src/executable/passage.ts"),
        "--only",
        "contact",
      ];
      const observed: SpawnSyncReturns<string> = check(root, [
        ...contact,
        "--run",
      ]);
      expect(observed, 0, "passed");
      const report: IAutoMovieProductionCheck.IReport = JSON.parse(
        observed.stdout,
      );
      assert.equal(report.items.length, 1);
      assert.equal(
        report.items[0]?.scope,
        "receiver right hand, mug at 0.75 s",
      );
      assert.match(report.items[0]!.message, /0\.001 m/u);

      await write(
        path.join(root, "src/executable/played-passage.json"),
        JSON.stringify([
          { ...receiving, seconds: 0.5 },
          { ...receiving, hand: "left" },
          { ...receiving, holds: false },
        ]),
      );
      expect(check(root, [...contact, "--require", "handoff"]), 1, "stale");
      const missing: SpawnSyncReturns<string> = check(root, [
        ...contact,
        "--run",
        "--require",
        "handoff",
      ]);
      expect(missing, 1, "failed");
      assert.match(missing.stdout, /Missing played receiving contact/u);
      assert.doesNotMatch(missing.stdout, /0\.001 m/u);
    }
  } finally {
    await fs.rm(workspace, { recursive: true });
  }
}
