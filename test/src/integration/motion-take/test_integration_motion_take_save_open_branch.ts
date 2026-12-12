import type {
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionTake,
} from "@automovie/interface";
import { AutoMovieCliMotionTake } from "automovie";
import { build } from "esbuild";
import assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";

import { repositoryRoot } from "../../internal/evidence/repositoryRoot";
import { humanFixture } from "../../internal/human/fixtures/humanFixture";

/**
 * `automovie motion-take` loads a production's authored source natively with
 * the production's own resolution, runs it against the installed motions
 * package and records file and install provenance. Only a separate production
 * folder with a built motions package and real files shows that wiring.
 *
 * Scenarios, in a production folder with a bundled motions and engine install:
 *
 * 1. `save` records the take at the retimed boundary (entry 1, source 0.5 s)
 *    with its provider and its authored files.
 * 2. `open` reopens the saved take with the performer's pose.
 * 3. `branch` keeps the first stand and its timing and replaces the tail from
 *    1 s.
 * 4. A second `save` to the same destination, and `open` after the lockfile or
 *    an authored file changed, are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the save, reopen and branch commands, the retimed boundary and the three refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Runs `AutoMovieCliMotionTake` against a real production folder whose authored source the CLI loads natively with the installed motions bundle.
 * @evidence contracts/development/testing.md#independent-expectations Expects the boundary and branch times the authored source declares, the file list the production holds, and refusals naming the exact changed install or file.
 */
export async function test_integration_motion_take_save_open_branch(): Promise<void> {
  const ORIGINAL: string = "authoring/source.ts";
  const BRANCH: string = "authoring/branch.ts";
  const LOCK: string = "lockfileVersion: '9.0'\n";
  const SAVE: readonly string[] = ["save", ORIGINAL, "saved.json", "0.25"];
  const REOPEN: readonly string[] = ["open", ORIGINAL, "saved.json"];

  /** Write the production: installed packages, configuration and authoring. */
  async function writeProduction(folder: string): Promise<void> {
    const repo: string = repositoryRoot();
    const modules: string = path.join(folder, "node_modules");
    const motionPackage: string = path.join(modules, "@automovie", "motions");
    const enginePackage: string = path.join(modules, "@automovie", "engine");
    const esbuildPackage: string = path.join(modules, "esbuild");
    const authoring: string = path.join(folder, "authoring");
    const performer: Omit<IAutoMovieMotionHumanPerformer, "body"> = {
      subject: "actor",
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const standProvider: readonly string[] = [
      "  const template = motions.AutoMovieMotionHumanEveryday.stand;",
      '  const bindings = [{ id: "fixture:stand", version: "1", value: template }];',
    ];
    await Promise.all(
      [motionPackage, enginePackage, esbuildPackage, authoring].map(
        (directory) => fs.mkdir(directory, { recursive: true }),
      ),
    );
    const installed: NodeJS.Require = createRequire(
      path.join(repo, "test", "package.json"),
    );
    await Promise.all([
      build({
        entryPoints: [
          path.join(repo, "packages", "motions", "src", "index.ts"),
        ],
        bundle: true,
        platform: "node",
        format: "cjs",
        logLevel: "silent",
        outfile: path.join(motionPackage, "index.cjs"),
      }),
      fs.writeFile(
        path.join(motionPackage, "package.json"),
        '{"name":"@automovie/motions","version":"0.0.0","main":"index.cjs"}',
      ),
      fs.writeFile(
        path.join(enginePackage, "package.json"),
        '{"name":"@automovie/engine","version":"0.0.0"}',
      ),
      fs.writeFile(
        path.join(esbuildPackage, "index.cjs"),
        `module.exports = require(${JSON.stringify(installed.resolve("esbuild"))});`,
      ),
      fs.writeFile(
        path.join(esbuildPackage, "package.json"),
        '{"name":"esbuild","main":"index.cjs"}',
      ),
      fs.writeFile(path.join(folder, "package.json"), '{"type":"module"}'),
      fs.writeFile(path.join(folder, "pnpm-workspace.yaml"), "packages: []\n"),
      fs.writeFile(path.join(folder, "pnpm-lock.yaml"), LOCK),
      fs.writeFile(
        path.join(folder, "tsconfig.json"),
        '{"compilerOptions":{"paths":{"@test/*":["./authoring/*"]}}}',
      ),
      fs.writeFile(
        path.join(authoring, "rig.json"),
        JSON.stringify(await humanFixture("m-average")),
      ),
      fs.writeFile(
        path.join(authoring, "identity.ts"),
        'export const production: string = "unit-production";',
      ),
      fs.writeFile(
        path.join(authoring, "timeline.ts"),
        [
          'const shot = { id: "shot", name: null, scene: "stage", camera: "wide", cameraMotion: null, duration: 2, performances: [], objectMotions: [] };',
          "export const shots = [shot];",
          'export const edit = { sequence: { id: "edit", name: "Edit" }, fps: 24,',
          "  entries: [",
          "    { shot: shot.id, trim: { start: 0, duration: 0.5 }, playbackRate: 2, transition: null },",
          "    { shot: shot.id, trim: { start: 0.5, duration: 1.5 }, transition: null },",
          '  ], pacing: "Hold the view.", continuity: "Keep the source time.",',
          "};",
        ].join("\n"),
      ),
      fs.writeFile(
        path.join(authoring, "source.ts"),
        [
          'import motions from "@automovie/motions";',
          'import rig from "./rig.json" with { type: "json" };',
          'import { production } from "./identity";',
          'import { edit, shots } from "@test/timeline";',
          "export function createMotionTakeSource() {",
          ...standProvider,
          "  const body = motions.AutoMovieMotionHumanBody.create(rig.skeleton, rig.profile, rig.anthropometry);",
          '  const actor = motions.AutoMovieMotionHumanChain.subject("actor");',
          "  const stand = (anchor: string) => actor.play({",
          '    name: "stand", template,',
          "    params: { hold: 1, sway: 0 }, anchor,",
          "  }).node;",
          '  return { production, take: "original", edit, shots, assets: [], bindings, seeds: [], human: { shot: {',
          `    seed: "standing", performers: [{ ...${JSON.stringify(performer)}, body }],`,
          '    composition: { type: "sequence", parts: [stand("first"), stand("old-tail")] },',
          "  } } };",
          "}",
        ].join("\n"),
      ),
      fs.writeFile(
        path.join(authoring, "branch.ts"),
        [
          'import motions from "@automovie/motions";',
          'import { production } from "./identity";',
          'import { edit, shots } from "@test/timeline";',
          "export function createMotionTakeSource() {",
          ...standProvider,
          '  const suffix = motions.AutoMovieMotionHumanChain.subject("actor").play({',
          '    name: "stand", template,',
          '    params: { hold: 1, sway: 0.04 }, anchor: "new-tail",',
          "  }).node;",
          '  return { production, take: "replacement", edit, shots, assets: [], bindings, seeds: [], human: {},',
          '    branch: { artifact: "saved.json", source: "authoring/source.ts", retainedParts: 1, suffix },',
          "  };",
          "}",
        ].join("\n"),
      ),
    ]);
  }

  const root: string = await fs.mkdtemp(
    path.join(os.tmpdir(), "automovie-take-"),
  );
  try {
    await writeProduction(root);
    const savedResult: Awaited<ReturnType<typeof AutoMovieCliMotionTake.run>> = await AutoMovieCliMotionTake.run({ root, args: SAVE });
    assert(savedResult.success);
    const saved: IAutoMovieMotionTake = JSON.parse(savedResult.value);

    // Saves the take at the retimed boundary with its provider and authored files.
    assert.equal(saved.anchor.entry, 1);
    assert.ok(Math.abs(saved.anchor.sourceSeconds - 0.5) <= 1e-12);
    assert.deepEqual(
      saved.provenance.providers.find(({ id }) => id === "fixture:stand"),
      { id: "fixture:stand", version: "1" },
    );
    assert.deepEqual(
      saved.provenance.files.map((file) => file.path),
      [
        "authoring/identity.ts",
        "authoring/rig.json",
        "authoring/source.ts",
        "authoring/timeline.ts",
        "tsconfig.json",
      ],
    );

    // Reopens the saved take with the performer's pose.
    const reopenedResult: Awaited<ReturnType<typeof AutoMovieCliMotionTake.run>> = await AutoMovieCliMotionTake.run({ root, args: REOPEN });
    assert(reopenedResult.success);
    const reopened: { take: IAutoMovieMotionTake; poses: object } = JSON.parse(reopenedResult.value);
    assert.equal(reopened.take.take, "original");
    assert.deepEqual(Object.keys(reopened.poses), ["actor"]);

    // Branches a replacement tail while retaining the first stand and its timing.
    const branch: Awaited<ReturnType<typeof AutoMovieCliMotionTake.run>> = await AutoMovieCliMotionTake.run({
      root,
      args: ["branch", BRANCH, "branch.json"],
    });
    assert(branch.success);
    const alternativeResult: Awaited<ReturnType<typeof AutoMovieCliMotionTake.open>> =
      await AutoMovieCliMotionTake.open({
        root,
        source: BRANCH,
        artifact: "branch.json",
      });
    assert(alternativeResult.success);
    const alternative: AutoMovieCliMotionTake.IOpenResult = alternativeResult.value;
    assert.equal(alternative.take.parent?.path, "saved.json");
    assert.ok(Math.abs(alternative.replay.branchStart! - 1) <= 1e-12);
    for (const [seconds, segments] of [
      [0.5, ["first", "old-tail"]],
      [1, ["first", "new-tail"]],
    ] as const)
      assert.deepEqual(
        alternative.replay
          .performanceAt(seconds)
          .segments("actor")
          .map((segment) => segment.id),
        segments,
      );

    // Refuses a duplicate destination and a changed install or source when reopened.
    const lockfile: string = path.join(root, "pnpm-lock.yaml");
    const identity: string = path.join(root, "authoring", "identity.ts");
    const authored: string = await fs.readFile(identity, "utf8");
    await assert.rejects(
      AutoMovieCliMotionTake.run({ root, args: SAVE }),
      /EEXIST/u,
    );
    try {
      await fs.appendFile(lockfile, "# changed install\n");
      await assert.rejects(
        AutoMovieCliMotionTake.run({ root, args: REOPEN }),
        /take-provenance: installed dependency changed .*install:pnpm-lock/u,
      );
      await fs.writeFile(lockfile, LOCK);
      await fs.appendFile(identity, "\n// changed\n");
      await assert.rejects(
        AutoMovieCliMotionTake.run({ root, args: REOPEN }),
        /take-provenance: files\[authoring\/identity\.ts\]\.sha256 changed since save/u,
      );
    } finally {
      await fs.writeFile(lockfile, LOCK);
      await fs.writeFile(identity, authored);
    }
  } finally {
    await fs.rm(root, { recursive: true });
  }
}
