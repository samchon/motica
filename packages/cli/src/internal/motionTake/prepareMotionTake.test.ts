import type { IAutoMovieMotionTake } from "@automovie/interface";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";
import { prepareMotionTake } from "./prepareMotionTake";
import { resolveMotionTakePath } from "./resolveMotionTakePath";
import { writeMotionTakeArtifact } from "./writeMotionTakeArtifact";

/** The cli package's own esbuild, linked into each temporary production. */
const ESBUILD: string = path.resolve(__dirname, "../../../node_modules/esbuild");

/**
 * A take source: shot A plays two seconds, then the Human shot B. A branch
 * names its original artifact and source and continues B with a suffix.
 */
function takeSource(take: string, branch?: { artifact: string; source: string }): string {
  const shot = (id: string) => ({
    id,
    name: null,
    scene: "kitchen",
    camera: "main",
    cameraMotion: null,
    performances: [],
    objectMotions: [],
    duration: 2,
    events: [],
  });
  const entry = (id: string) => ({ shot: id, trim: null, playbackRate: 1, transition: null });
  const recipe = {
    production: "rain",
    take,
    edit: {
      sequence: { id: "film", name: "Film" },
      fps: 24,
      entries: [entry("A"), entry("B")],
      requiredEvents: [],
      pacing: "Even.",
      continuity: "Kept.",
    },
    shots: [shot("A"), shot("B")],
    assets: [],
    bindings: [],
    seeds: [],
    human: { B: { seed: "7", performers: [] } },
    ...(branch === undefined ? {} : { branch: { ...branch, retainedParts: 1, suffix: {} } }),
  };
  return `export function createMotionTakeSource() { return ${JSON.stringify(recipe)}; }\n`;
}

const ANCHOR = { sequence: "film", entry: 1, shot: "B", outputSeconds: 3, sourceSeconds: 1, side: "after" };

type Prepared = NonNullable<Extract<Awaited<ReturnType<typeof prepareMotionTake>>, { success: true }>["value"]>;

async function prepare(input: Parameters<typeof prepareMotionTake>[0]): Promise<Prepared> {
  const prepared: Awaited<ReturnType<typeof prepareMotionTake>> = await prepareMotionTake(input);
  assert(prepared.success);
  return prepared.value;
}

async function refuses(input: Parameters<typeof prepareMotionTake>[0], reason: string): Promise<void> {
  const result: Awaited<ReturnType<typeof prepareMotionTake>> = await prepareMotionTake(input);
  assert.equal(result.success, false);
  assert.equal(result.errors[0]?.reason, reason);
  assert.equal(result.value, null);
}

describe("prepareMotionTake", () => {
  test("admits a take at the selected instant, then admits the same take from its published artifact", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const props: AutoMovieCliMotionTake.IOpenInput = { root, source: "src/take.mjs", artifact: "takes/take.json" };
      const saved: Prepared = await prepare({ ...props, create: { mode: "save", outputSeconds: 3 } });
      assert.equal(saved.root, root);
      assert.deepEqual(saved.take.anchor, ANCHOR);
      assert.deepEqual(saved.cut.anchor, ANCHOR);
      assert.deepEqual(saved.take.source, { module: "src/take.mjs", export: "createMotionTakeSource" });
      assert.deepEqual(saved.take.provenance.seeds, [{ id: "human:B", value: "7" }]);
      assert.equal(saved.take.parent, undefined);
      assert.equal(saved.parent, undefined);
      await publish(root, "takes/take.json", saved.take);

      const reopened: Prepared = await prepare(props);
      assert.deepEqual(reopened.take, saved.take);
    });
  });

  test("refuses to reopen without a saved artifact or selected time", async () => {
    await withProduction(async (root: string): Promise<void> => {
      await assert.rejects(prepareMotionTake({ root, source: "src/take.mjs", artifact: "takes/take.json" }));
    });
  });

  test("branches a saved original at its anchor and records the original as parent", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const original: Prepared = await prepare({
        root,
        source: "src/take.mjs",
        artifact: "takes/take.json",
        create: { mode: "save", outputSeconds: 3 },
      });
      await publish(root, "takes/take.json", original.take);
      const text: string = await fs.readFile(path.join(root, "takes", "take.json"), "utf8");
      const branched: Prepared = await prepare({
        root,
        source: "src/branch.mjs",
        artifact: "takes/branch.json",
        create: { mode: "branch" },
      });
      assert.deepEqual(branched.take.anchor, ANCHOR);
      assert.deepEqual(branched.take.parent, {
        path: "takes/take.json",
        sha256: createHash("sha256").update(text).digest("hex"),
      });
      assert.equal(branched.parent?.take, "take-1");
      assert.deepEqual(branched.parentCut?.anchor, ANCHOR);
      await publish(root, "takes/branch.json", branched.take);

      const reopened: Prepared = await prepare({ root, source: "src/branch.mjs", artifact: "takes/branch.json" });
      assert.deepEqual(reopened.take, branched.take);
      // A branch is never the original of another branch.
      await fs.writeFile(
        path.join(root, "src", "twig.mjs"),
        takeSource("take-3", { artifact: "takes/branch.json", source: "src/branch.mjs" }),
      );
      await refuses(
        { root, source: "src/twig.mjs", artifact: "takes/twig.json", create: { mode: "branch" } },
        "take-provenance: branch the saved original take",
      );
    });
  });

  test("refuses a creation mode that does not match the selected source", async () => {
    await withProduction(async (root: string): Promise<void> => {
      for (const [source, create] of [
        ["src/take.mjs", { mode: "branch" }],
        ["src/branch.mjs", { mode: "save", outputSeconds: 3 }],
      ] as const)
        await refuses({ root, source, artifact: "takes/take.json", create },
          "take-provenance: select the matching original or branch source module");
    });
  });

  test("refuses a branch that keeps the original take's name", async () => {
    await withProduction(async (root: string): Promise<void> => {
      const original: Prepared = await prepare({
        root,
        source: "src/take.mjs",
        artifact: "takes/take.json",
        create: { mode: "save", outputSeconds: 3 },
      });
      await publish(root, "takes/take.json", original.take);
      await fs.writeFile(
        path.join(root, "src", "same.mjs"),
        takeSource("take-1", { artifact: "takes/take.json", source: "src/take.mjs" }),
      );
      await refuses(
        { root, source: "src/same.mjs", artifact: "takes/same.json", create: { mode: "branch" } },
        "take-provenance: branch requires a distinct take in the original production",
      );
    });
  });
});

/** Publish an admitted take where the production's artifact reference names. */
async function publish(root: string, artifact: string, take: IAutoMovieMotionTake): Promise<void> {
  await writeMotionTakeArtifact(await resolveMotionTakePath(root, artifact, "create"), take);
}

/** Run a case in a temporary production whose installed packages are identities only. */
async function withProduction(run: (root: string) => Promise<void>): Promise<void> {
  const root: string = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "automovie-take-prepare-")));
  try {
    await fs.writeFile(path.join(root, "package.json"), '{"name":"film","type":"module"}');
    await fs.writeFile(path.join(root, "tsconfig.json"), "{}");
    await fs.mkdir(path.join(root, "src"));
    await fs.mkdir(path.join(root, "takes"));
    await fs.writeFile(path.join(root, "src", "take.mjs"), takeSource("take-1"));
    await fs.writeFile(
      path.join(root, "src", "branch.mjs"),
      takeSource("take-2", { artifact: "takes/take.json", source: "src/take.mjs" }),
    );
    for (const name of ["@automovie/engine", "@automovie/motions"]) {
      const folder: string = path.join(root, "node_modules", ...name.split("/"));
      await fs.mkdir(folder, { recursive: true });
      await fs.writeFile(path.join(folder, "package.json"), JSON.stringify({ name, version: "1.0.0" }));
    }
    await fs.symlink(await fs.realpath(ESBUILD), path.join(root, "node_modules", "esbuild"), "junction");
    await run(root);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}
