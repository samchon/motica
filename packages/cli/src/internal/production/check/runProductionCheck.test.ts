import type {
  IAutoMovieCameraError,
  IAutoMovieProductionCheck,
  IAutoMovieProductionCheckCapture,
  IAutoMovieProductionCheckDelivery,
  IAutoMovieProductionCheckMeasurement,
  IAutoMovieProductionCheckValidation,
} from "@automovie/interface";
import { AutoMovieRenderPicture } from "@automovie/render";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { runProductionCheck } from "./runProductionCheck";

describe("runProductionCheck", () => {
  interface IRun {
    checks: readonly IAutoMovieProductionCheck.ICheck[];
    run: boolean;
    subjects?: readonly string[];
    only?: readonly string[];
    require?: string | null;
  }

  /** A production folder holding `chair.json` and `motion.json` inputs. */
  async function withRoot(
    run: (root: string, measured: string[]) => Promise<void>,
  ): Promise<void> {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-verify-"));
    try {
      await fs.writeFile(path.join(root, "chair.json"), "1");
      await fs.writeFile(path.join(root, "motion.json"), "3");
      await run(root, []);
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  /** A `gap` check reading the named input, recording each call. */
  function gap(
    name: string,
    measured: string[],
    minimum?: number,
  ): IAutoMovieProductionCheckMeasurement {
    return {
      id: "gap",
      kind: "measure",
      title: "The part clears its support",
      scope: name,
      inputs: [`${name}.json`],
      unit: "m",
      ...(minimum === undefined ? {} : { minimum }),
      measure: async (directory: string): Promise<number> => {
        measured.push(name);
        return Number(await fs.readFile(path.join(directory, `${name}.json`), "utf8"));
      },
    };
  }

  /** Check the chair with the given checks beside a passing motion target. */
  function check(
    root: string,
    measured: string[],
    props: IRun,
  ): Promise<IAutoMovieProductionCheck.IReport> {
    return runProductionCheck({
      root,
      env: {},
      targets: [
        { id: "chair", checks: props.checks, required: { handoff: ["gap"] } },
        { id: "motion", checks: [gap("motion", measured, 2)], required: { handoff: ["gap"] } },
      ],
      options: {
        subjects: [...(props.subjects ?? ["chair"])],
        only: [...(props.only ?? [])],
        run: props.run,
        require: props.require ?? null,
      },
    });
  }

  function states(report: IAutoMovieProductionCheck.IReport): string[][] {
    return report.items.map((item) => [item.target, item.id, item.state]);
  }

  /**
   * Preserve a refusal's findings and fallback in the check report.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Executes a headless check, reloads its receipt and exercises both receipt and source invalidation through the same entry.
   * @evidence contracts/development/testing.md#independent-expectations Two errors, one warning and a declared fallback retain their authored order and payload. Older receipts and changed input bytes are stale.
   */
  test("retains the headless validation report and invalidates earlier receipts and changed inputs", async (): Promise<void> => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const shot: string = "wide";
      const error: IAutoMovieCameraError = {
        domain: "camera",
        kind: "occlusion",
        severity: "error",
        shot,
        blocker: "set/pillar",
        occludedShare: 0.75,
        path: "$input.shots.wide.camera",
        value: 0.75,
        expected: "At most one half of witnesses blocked",
        reason: "set/pillar blocks the chair in wide",
        fix: "Move the camera to the open side",
        location: { subject: "chair", filmTime: 2 },
      };
      const clipped: IAutoMovieCameraError = {
        ...error,
        kind: "clipped",
        reason: "The right chair leg leaves the frame",
        fix: "Include the whole chair",
      };
      const warning: IAutoMovieCameraError = {
        ...error,
        kind: "scale",
        severity: "warning",
        reason: "The chair looks small in wide",
        fix: "Compare a closer lens",
      };
      let calls: number = 0;
      const camera: IAutoMovieProductionCheckValidation = {
        kind: "validate",
        id: "camera",
        title: "Inspect the delivery camera",
        scope: "wide at 2 s",
        inputs: ["chair.json"],
        validate: (): IAutoMovieProductionCheckValidation.IResult => {
          ++calls;
          return {
            success: false,
            value: { shot },
            errors: [error, clipped],
            warnings: [warning],
          };
        },
      };
      const executed: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [camera], run: true, only: ["camera"],
      });
      assert.equal(executed.blocked, false);
      assert.equal(executed.items[0]?.state, "failed");
      assert.deepEqual(executed.items[0]?.message.split("\n").map((line) => line.trim()), [
        "error chair at 2 s. set/pillar blocks the chair in wide. Move the camera to the open side.",
        "error chair at 2 s. The right chair leg leaves the frame. Include the whole chair.",
        "warning chair at 2 s. The chair looks small in wide. Compare a closer lens.",
      ]);
      assert.deepEqual(executed.items[0]?.validation, {
        success: false, value: { shot }, errors: [error, clipped], warnings: [warning],
      });
      const retained: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [camera], run: false,
      });
      assert.deepEqual(retained.items[0]?.validation, executed.items[0]?.validation);
      const reportPath: string | undefined = retained.items[0]?.evidence;
      assert.ok(reportPath);
      const file: string = path.join(root, reportPath);
      const bytes: string = await fs.readFile(file, "utf8");
      const saved: { signature: string; outcome: object } = JSON.parse(bytes);
      await fs.writeFile(file, JSON.stringify({
        signature: saved.signature,
        outcome: {
          ...saved.outcome,
          validation: { success: false, data: { shot }, errors: [error] },
        },
      }));
      const earlier: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [camera], run: false,
      });
      assert.equal(earlier.items[0]?.state, "stale");
      assert.match(earlier.items[0]?.message ?? "", /receipt format changed/u);
      assert.equal(earlier.items[0]?.validation, undefined);
      await fs.writeFile(file, bytes);
      await fs.writeFile(path.join(root, "chair.json"), "2");
      const stale: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [camera], run: false,
      });
      assert.equal(stale.items[0]?.state, "stale");
      assert.equal(stale.items[0]?.validation, undefined);
      assert.equal(calls, 1);

      const withoutProduct: IAutoMovieProductionCheckValidation = {
        ...camera,
        validate: () => ({ success: false, value: null, errors: [error, clipped] }),
      };
      const noProduct: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [withoutProduct], run: true,
      });
      assert.equal(noProduct.items[0]?.state, "failed");
      assert.deepEqual(noProduct.items[0]?.validation, {
        success: false, value: null, errors: [error, clipped],
      });
      const savedNoProduct: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [withoutProduct], run: false,
      });
      assert.equal(savedNoProduct.items[0]?.state, "failed");
      assert.deepEqual(savedNoProduct.items[0]?.validation, noProduct.items[0]?.validation);
    });
  });

  test.each(["unversioned", "Git-managed", "linked build", "installed"] as const)("invalidates validation when the %s SDK runtime changes and preserves unchanged measurements", async (versioning): Promise<void> => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const modules: string = path.join(root, "node_modules", "@automovie");
      const installed: boolean = versioning === "installed";
      const built: boolean = versioning === "linked build" || installed;
      const packageFolder: string = path.join(modules, "camera-fixture");
      const sdk: string = installed ? packageFolder : path.join(root, "linked-sdk");
      const entryFolder: string = built ? path.join(sdk, "lib") : sdk;
      const witness: string = path.join(entryFolder, built ? "witness.mjs" : "witness.cjs");
      const writeWitness = (clearance: number): Promise<void> => fs.writeFile(
        witness,
        built
          ? `export const clearance = ${clearance};\n`
          : `module.exports = { clearance: ${clearance} };\n`,
      );
      await fs.mkdir(modules, { recursive: true });
      await fs.mkdir(entryFolder, { recursive: true });
      await fs.writeFile(
        path.join(sdk, "package.json"),
        JSON.stringify({
          name: "@automovie/camera-fixture",
          version: "1.0.0",
          ...(built ? { exports: "./lib/index.mjs" } : { main: "index.cjs" }),
        }),
      );
      await fs.writeFile(
        path.join(entryFolder, built ? "index.mjs" : "index.cjs"),
        built
          ? 'export { clearance } from "./witness.mjs";\n'
          : 'module.exports = require("./witness.cjs");\n',
      );
      await writeWitness(1);
      if (!installed) {
        await fs.symlink(
          sdk,
          packageFolder,
          process.platform === "win32" ? "junction" : "dir",
        );
      }
      function commit(...files: string[]): void {
        execFileSync("git", ["-C", root, "add", "--", ...files]);
        execFileSync("git", [
          "-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.com",
          "commit", "-qm", "fixture files",
        ]);
      }
      if (versioning === "Git-managed" || versioning === "linked build") {
        const unused: string = path.join(modules, "unused");
        await fs.mkdir(unused);
        await fs.writeFile(
          path.join(unused, "package.json"),
          '{"name":"@automovie/unused","version":"1.0.0","main":"index.cjs"}\n',
        );
        await fs.writeFile(path.join(unused, "index.cjs"), "exports.value = 1;\n");
        await fs.writeFile(
          path.join(root, "package.json"),
          '{"name":"film","dependencies":{"@automovie/camera-fixture":"1.0.0"}}\n',
        );
        await fs.writeFile(path.join(sdk, "witness.test.cjs"), "exports.value = 1;\n");
        if (built) await fs.writeFile(path.join(sdk, ".gitignore"), "/lib/\n");
        execFileSync("git", ["-C", root, "init", "-q"]);
        commit("linked-sdk");
      }

      const load: NodeJS.Require = createRequire(path.join(root, "package.json"));
      const camera: IAutoMovieProductionCheckValidation = {
        kind: "validate",
        id: "camera",
        title: "Inspect the delivery camera",
        scope: "Wide shot",
        inputs: ["chair.json"],
        validate: (): IAutoMovieProductionCheckValidation.IResult => {
          const { clearance }: { clearance: number } = load("@automovie/camera-fixture");
          return { success: true, value: { clearance } };
        },
      };
      const checks: readonly IAutoMovieProductionCheck.ICheck[] = [
        gap("chair", measured, 1),
        camera,
      ];
      const first: IAutoMovieProductionCheck.IReport =
        await check(root, measured, { checks, run: true });
      assert.deepEqual(states(first), [
        ["chair", "gap", "passed"], ["chair", "camera", "passed"],
      ]);
      assert.deepEqual(first.items[1]?.validation, { success: true, value: { clearance: 1 } });

      if (versioning === "Git-managed") {
        await fs.writeFile(path.join(root, "outside.txt"), "Unrelated source\n");
        await fs.writeFile(path.join(sdk, "witness.test.cjs"), "exports.value = 2;\n");
        await fs.writeFile(path.join(modules, "unused", "index.cjs"), "exports.value = 2;\n");
        commit("outside.txt", "linked-sdk/witness.test.cjs");
        assert.equal((await check(root, measured, { checks, run: false })).items[1]?.state, "passed");
      }

      await writeWitness(0);
      const retained: IAutoMovieProductionCheck.IReport =
        await check(root, measured, { checks, run: false });
      assert.deepEqual(states(retained), [
        ["chair", "gap", "passed"], ["chair", "camera", "stale"],
      ]);
      assert.equal(retained.items[1]?.validation, undefined);
      assert.deepEqual(measured, ["chair"]);
    });
  });

  test("refuses malformed targets and selections before measuring anything", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      const cases: readonly [Parameters<typeof runProductionCheck>[0], RegExp][] = [
        [
          { root, env: {}, targets: [{ id: " ", checks: [] }], options: { subjects: [], only: [], run: true, require: null } },
          /unique ID/u,
        ],
        [
          { root, env: {}, targets: [{ id: "a", checks: [] }, { id: "a", checks: [] }], options: { subjects: [], only: [], run: true, require: null } },
          /unique ID/u,
        ],
        [
          { root, env: {}, targets: [{ id: "a", checks: [] }, { id: "b", checks: [] }], options: { subjects: [], only: [], run: true, require: null } },
          /Select --subject from: a, b\./u,
        ],
        [
          { root, env: {}, targets: [{ id: "a", checks: [] }], options: { subjects: ["b"], only: [], run: true, require: null } },
          /No verification target named b\./u,
        ],
        [
          { root, env: {}, targets: [{ id: "chair", checks: [chair], required: { handoff: [] } }], options: { subjects: ["chair"], only: [], run: true, require: "handoff" } },
          /needs named requirements for verification stage handoff/u,
        ],
        [
          { root, env: {}, targets: [{ id: "chair", checks: [chair, { ...chair, title: " " }] }], options: { subjects: ["chair"], only: [], run: true, require: null } },
          /needs unique check IDs, titles and scopes/u,
        ],
        [
          { root, env: {}, targets: [{ id: "chair", checks: [chair] }], options: { subjects: ["chair"], only: ["gap", "misspelled"], run: true, require: null } },
          /No selected verification check named misspelled\./u,
        ],
      ];
      for (const [props, reason] of cases)
        await assert.rejects(runProductionCheck(props), reason);
      assert.deepEqual(measured, []);
    });
  });

  test("reads an unmeasured check as not-run and runs only the chosen check of the chosen subject", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      assert.deepEqual(states(await check(root, measured, { checks: [chair], run: false })), [
        ["chair", "gap", "not-run"],
      ]);
      assert.deepEqual(measured, []);

      const failed: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [chair],
        run: true,
        only: ["gap"],
      });
      assert.deepEqual(measured, ["chair"]);
      assert.deepEqual(failed.targets, ["chair"]);
      assert.equal(failed.requiredStage, null);
      assert.equal(failed.blocked, false);
      const [item] = failed.items;
      assert.ok(item !== undefined && item.evidence !== undefined);
      assert.deepEqual(
        [item.state, item.required, item.message],
        ["failed", false, "1 m. Required 2 through ∞ m."],
      );
      assert.equal(
        path.dirname(path.resolve(root, item.evidence)),
        path.join(root, ".cache", "automovie", "check"),
      );
      assert.deepEqual(
        states(await check(root, measured, { checks: [chair], run: false, subjects: ["motion"] })),
        [["motion", "gap", "not-run"]],
      );
    });
  });

  test("marks a retained measurement stale when its input bytes or criterion change", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      await fs.writeFile(path.join(root, "chair.json"), "3");
      assert.equal((await check(root, measured, { checks: [chair], run: true })).items[0]?.state, "passed");
      assert.equal((await check(root, measured, { checks: [chair], run: false })).items[0]?.state, "passed");
      assert.equal(
        (await check(root, measured, { checks: [{ ...chair, minimum: 4 }], run: false })).items[0]?.state,
        "stale",
      );
      await fs.writeFile(path.join(root, "chair.json"), "4");
      const stale: IAutoMovieProductionCheck.IResult = (
        await check(root, measured, { checks: [chair], run: false })
      ).items[0]!;
      assert.deepEqual(
        [stale.state, stale.message],
        ["stale", "The criterion or input bytes changed. Run the measurement again."],
      );
      assert.deepEqual(measured, ["chair"]);
    });
  });

  test("keeps the first failure beside a later pass and reads the measured value from the receipt", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      const failed: IAutoMovieProductionCheck.IReport = await check(root, measured, { checks: [chair], run: true });
      const receipt: string = path.resolve(root, failed.items[0]!.evidence!);
      const witness: string = receipt.replace(/\.json$/u, ".first-failure.json");
      const firstFailure: string = await fs.readFile(witness, "utf8");
      assert.match(firstFailure, /"outcome":\{"state":"failed".+"measurement":1/u);

      await fs.writeFile(path.join(root, "chair.json"), "3");
      const passed: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [chair],
        run: true,
        subjects: ["chair", "motion"],
        require: "handoff",
      });
      assert.deepEqual(states(passed), [
        ["chair", "gap", "passed"],
        ["motion", "gap", "passed"],
      ]);
      assert.equal(passed.blocked, false);
      assert.equal(await fs.readFile(witness, "utf8"), firstFailure);

      const saved: string = await fs.readFile(receipt, "utf8");
      await fs.writeFile(receipt, saved.replace('"measurement":3', '"measurement":1'));
      assert.equal((await check(root, measured, { checks: [chair], run: false })).items[0]?.state, "failed");
    });
  });

  test("reports a damaged receipt or capture record as unobserved with its recovery", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      const receipt: string = (await check(root, measured, { checks: [chair], run: true })).items[0]!.evidence!;
      await fs.writeFile(path.resolve(root, receipt), "{broken receipt");
      const damaged: IAutoMovieProductionCheck.IResult = (
        await check(root, measured, { checks: [chair], run: false })
      ).items[0]!;
      assert.deepEqual(
        [damaged.state, damaged.evidence, damaged.message],
        ["unobserved", receipt, "The JSON record is damaged. Run check --run for this check to rebuild its receipt."],
      );
      assert.equal((await check(root, measured, { checks: [chair], run: true })).items[0]?.state, "failed");

      await fs.writeFile(path.join(root, "capture.json"), "{broken capture");
      const capture: IAutoMovieProductionCheck.IResult = (
        await check(root, measured, {
          run: false,
          checks: [
            {
              id: "capture",
              kind: "capture",
              title: "Chair stays on its support",
              scope: "front view",
              record: "capture.json",
              subject: "chair",
              occurrence: "chair/0",
              view: "front",
              pass: "beauty",
              diagnostic: { check: "contact", key: "chair" },
              at: { type: "second", second: 0 },
            },
          ],
        })
      ).items[0]!;
      assert.deepEqual(
        [capture.state, capture.evidence, capture.message],
        ["unobserved", "capture.json", "The JSON record is damaged. Restore its record or refresh this capture."],
      );
    });
  });

  test("lets a disabled optional check pass the stage and blocks on a disabled or removed required check", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      await fs.writeFile(path.join(root, "chair.json"), "3");
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      const optional: IAutoMovieProductionCheckMeasurement = { ...chair, id: "scratch", enabled: false };
      await check(root, measured, { checks: [chair, optional], run: true });
      assert.deepEqual(measured, ["chair"]);
      const kept: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [chair, optional],
        run: true,
        only: ["scratch"],
        require: "handoff",
      });
      assert.deepEqual(
        kept.items.map((item) => [item.id, item.required, item.state]),
        [["gap", true, "passed"], ["scratch", false, "disabled"]],
      );
      assert.equal(kept.blocked, false);
      assert.deepEqual(measured, ["chair"]);

      const removed: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [optional],
        run: false,
        only: ["scratch"],
        require: "handoff",
      });
      assert.equal(removed.blocked, true);
      assert.deepEqual(
        removed.items.map((item) => [item.id, item.state, item.scope]),
        [["scratch", "disabled", "chair"], ["gap", "not-run", "handoff"]],
      );
      const disabled: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [{ ...chair, enabled: false }],
        run: false,
        require: "handoff",
      });
      assert.equal(disabled.blocked, true);
    });
  });

  test("fails a criterion without a unit or an ordered bound without measuring it", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const chair: IAutoMovieProductionCheckMeasurement = gap("chair", measured, 2);
      const invalid: IAutoMovieProductionCheckMeasurement[] = [
        { ...gap("chair", measured), id: "missing-bounds" },
        { ...chair, id: "reversed-bounds", minimum: 3, maximum: 2 },
        { ...chair, id: "blank-unit", unit: " " },
      ];
      const ran: IAutoMovieProductionCheck.IReport = await check(root, measured, { checks: invalid, run: true });
      assert.deepEqual(measured, []);
      assert.deepEqual(
        ran.items.map(({ id, state, message }) => [id, state, message]),
        invalid.map(({ id }) => [
          id,
          "failed",
          "Provide a unit and at least one bound, with the minimum not above the maximum.",
        ]),
      );
      for (const item of ran.items)
        assert.doesNotMatch(
          await fs.readFile(path.resolve(root, item.evidence!), "utf8"),
          /"measurement":/u,
        );
      assert.deepEqual((await check(root, measured, { checks: invalid, run: false })).items, ran.items);
      assert.equal(
        (await check(root, measured, { checks: [{ ...invalid[0]!, minimum: 1 }], run: false })).items[0]?.state,
        "stale",
      );
    });
  });

  test("keeps the first failure of overlapping runs separate from the result of the run that ends last", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      await fs.writeFile(path.join(root, "chair.json"), "3");
      let started!: () => void;
      const probeStarted: Promise<void> = new Promise((resolve) => {
        started = resolve;
      });
      let release!: () => void;
      const released: Promise<void> = new Promise((resolve) => {
        release = resolve;
      });
      let probing: boolean = false;
      const probe: IAutoMovieProductionCheckMeasurement = {
        ...gap("chair", measured, 2),
        id: "clearance-probe",
        measure: async (directory: string): Promise<number> => {
          if (probing) throw new Error("The clearance probe failed");
          probing = true;
          started();
          await released;
          return Number(await fs.readFile(path.join(directory, "chair.json"), "utf8"));
        },
      };
      const pending: Promise<IAutoMovieProductionCheck.IReport> = check(root, measured, { checks: [probe], run: true });
      await probeStarted;
      const failure: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [probe],
        run: true,
      }).finally(release);
      const pass: IAutoMovieProductionCheck.IReport = await pending;
      assert.equal(failure.items[0]?.state, "failed");
      assert.equal(pass.items[0]?.state, "passed");
      const receipt: string = path.resolve(root, pass.items[0]!.evidence!);
      assert.match(
        await fs.readFile(receipt.replace(/\.json$/u, ".first-failure.json"), "utf8"),
        /"message":"The clearance probe failed"/u,
      );
      assert.equal((await check(root, measured, { checks: [probe], run: false })).items[0]?.state, "passed");
    });
  });

  test("recognizes a published movie replaced by an earlier check of the same run", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const movie: string = path.join(root, "film.mp4");
      await fs.writeFile(movie, "first movie");
      await fs.writeFile(
        path.join(root, "render-report.json"),
        JSON.stringify({
          subject: "chair",
          status: "published",
          video: "film.mp4",
          source: {
            file: ".render-fixture/film.mp4",
            sha256: createHash("sha256").update("first movie").digest("hex"),
          },
        }),
      );
      const published: IAutoMovieProductionCheckDelivery = {
        id: "published-before",
        kind: "delivery",
        title: "The first movie matches the report",
        scope: "published movie",
        report: "render-report.json",
        subject: "chair",
      };
      const replace: IAutoMovieProductionCheckMeasurement = {
        ...gap("chair", measured, 0),
        id: "republish",
        measure: async (): Promise<number> => {
          await fs.writeFile(movie, "other movie");
          return 1;
        },
      };
      const report: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        run: true,
        checks: [published, { ...published, id: "published-also" }, replace, { ...published, id: "published-after" }],
      });
      assert.deepEqual(states(report), [
        ["chair", "published-before", "passed"],
        ["chair", "published-also", "passed"],
        ["chair", "republish", "passed"],
        ["chair", "published-after", "stale"],
      ]);
    });
  });

  test("accepts an undeclared capture only from a clean checkout root at its recorded revision", async () => {
    const scratch: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-verify-legacy-"));
    try {
      const root: string = path.join(scratch, "checkout");
      const nested: string = path.join(root, "movies", "episode");
      await fs.mkdir(nested, { recursive: true });
      const git = (...args: string[]): string =>
        execFileSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true }).trim();
      git("init", "--quiet", "--template=");
      const revision: string = git(
        "-c",
        "user.name=AutoMovie Test",
        "-c",
        "user.email=test@example.invalid",
        "commit-tree",
        git("write-tree"),
        "-m",
        "Capture source fixture",
      );
      git("update-ref", "HEAD", revision);
      await fs.mkdir(path.join(root, ".git", "info"), { recursive: true });
      await fs.writeFile(
        path.join(root, ".git", "info", "exclude"),
        "/*.png\n/record.json\n/movies/episode/*.png\n/movies/episode/record.json\n",
      );
      const picture = { width: 4, height: 2, pixels: new Uint8ClampedArray(4 * 2 * 4).fill(140) };
      const png: Uint8Array = await AutoMovieRenderPicture.encodeRasterPng(picture);
      const capture: IAutoMovieProductionCheckCapture = {
        id: "support",
        kind: "capture",
        title: "Foot rests on its support",
        scope: "front view at zero seconds",
        subject: "walk",
        record: "record.json",
        view: "front",
        pass: "beauty",
        occurrence: "shot/0",
        diagnostic: { check: "support", key: "foot" },
        at: { type: "second", second: 0 },
      };
      const record = (recorded: string) => ({
        revision: recorded,
        state: "complete",
        subject: { name: "walk" },
        rows: [
          {
            view: "front",
            pass: "beauty",
            success: true,
            file: "one.png",
            fileSha256: createHash("sha256").update(png).digest("hex"),
            time: { seconds: 0, frame: 0 },
          },
        ],
        diagnostics: {
          episodes: [],
          coverage: [
            {
              scope: "shot/0",
              first: { filmTime: 0, outputFrame: 0 },
              last: { filmTime: 0, outputFrame: 0 },
              samples: 1,
              coverage: { check: "support", key: "foot", success: true, required: true },
            },
          ],
        },
      });
      async function assess(project: string, recorded: string = revision): Promise<IAutoMovieProductionCheck.IReport> {
        await fs.writeFile(path.join(project, "one.png"), png);
        await fs.writeFile(path.join(project, capture.record), JSON.stringify(record(recorded)));
        return runProductionCheck({
          root: project,
          env: {},
          targets: [{ id: "walk", checks: [capture], required: { handoff: ["support"] } }],
          options: { subjects: ["walk"], only: [], run: false, require: "handoff" },
        });
      }
      assert.equal(git("status", "--porcelain"), "");
      assert.equal((await assess(root)).items[0]?.state, "passed");
      assert.equal((await assess(root, "b".repeat(40))).items[0]?.state, "unobserved");
      const unknown: IAutoMovieProductionCheck.IReport = await assess(nested);
      assert.equal(unknown.blocked, true);
      assert.deepEqual(
        [unknown.items[0]?.state, unknown.items[0]?.message],
        ["unobserved", "Capture input identity is unknown. Declare the scoped files and refresh through check --run."],
      );
    } finally {
      await fs.rm(scratch, { recursive: true });
    }
  });

  test("reports an input outside the production and its checkout as unobserved without measuring it", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const report: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        run: true,
        checks: [{ ...gap("chair", measured, 2), inputs: ["../outside.txt"] }],
      });
      assert.deepEqual(
        [report.items[0]?.state, report.items[0]?.message],
        ["unobserved", "Verification input is outside the project and its Git checkout: ../outside.txt."],
      );
      assert.deepEqual(measured, []);
    });
  });

  test("runs a repeated subject once", async () => {
    await withRoot(async (root: string, measured: string[]): Promise<void> => {
      const report: IAutoMovieProductionCheck.IReport = await check(root, measured, {
        checks: [gap("chair", measured, 2)],
        run: true,
        subjects: ["chair", "chair"],
      });
      assert.deepEqual(report.targets, ["chair"]);
      assert.equal(report.items.length, 1);
      assert.deepEqual(measured, ["chair"]);
    });
  });
});
