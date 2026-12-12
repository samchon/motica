// Check the gallery bake's worker queue and its retained results.
//
//   pnpm run check
//
// The queue runs real child processes from a fixture program, so a stalled,
// crashed or idle-dead worker is exercised as the bake meets it.
import { strict as assert } from "node:assert";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { SCENE_FPS } from "@automovie/gallery";
import { BakeJobs } from "../src/baked/BakeJobs";
import type { IBakeJob } from "../src/baked/IBakeJob";
import { MotionUsage } from "../src/motions/MotionUsage";
import { bakeCache } from "./bakeCache";
import {
  readBakeCheck,
  readBakeResult,
  writeBakeCheck,
  writeBakeResult,
} from "./bakeResults";
import { type IBakeWorkerFailure, runBakeWorkers } from "./bakeWorkerPool";
import { checkSceneTakes, sceneChecks } from "@automovie/gallery/checks";

const FIXTURE: string = `
let left = false;
process.on("message", ({ key }) => {
  // A worker that finished "leave" dies idle: it exits on its next take
  // before acknowledging it.
  if (left) return process.exit(0);
  const stage = (value) => process.send({ type: "stage", key, stage: value });
  const compute = () => {
    stage("computing");
    if (key === "stalled" || key === "budget")
      return Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
    if (key === "crash") return process.exit(7);
    const done = () => {
      stage("encoding");
      process.send({
        type: "complete",
        key: key === "foreign" ? "valid" : key,
        heap: process.memoryUsage().heapUsed,
        ...(key === "no-verdict" ? {} : { verdict: key === "refused" ? "scene declined" : null }),
      });
      if (key === "leave") left = true;
    };
    if (key === "slow") setTimeout(done, 50);
    else done();
  };
  if (key === "startup") setTimeout(compute, 1800);
  else compute();
});
`;

/**
 * A bounded gallery queue retires stalled or crashed processes, retains
 * finished results, retries a take its idle worker died before acknowledging,
 * and reports work undispatched when the total budget expires.
 *
 * 1. A stalled worker, a foreign completion and a crash share one lane with
 *    successful takes and an authored refusal. Each failure retains its last
 *    phase and the lane continues. The worker that finished "leave" dies idle
 *    before acknowledging the refusal, and the refusal still completes on its
 *    replacement.
 * 2. A total budget expires with one active take and one queued take.
 * 3. Three independent takes finish in parallel. One starts after its take budget
 *    would already have passed.
 */
async function checkBakeWorkers(): Promise<void> {
  // The fixture is JavaScript. Loading the launcher's TypeScript hooks in
  // each new process spends the queue budget before that fixture starts.
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: undefined };
  const output: string[] = [];
  const accepted: string[] = [];
  const failures: IBakeWorkerFailure[] = await runBakeWorkers({
    args: ["-e", FIXTURE],
    env,
    jobs: [
      "stalled",
      "slow",
      "foreign",
      "crash",
      "no-verdict",
      "leave",
      "refused",
      "valid",
    ].map((key: string) => ({
      key,
      id: key === "foreign" ? "foreign completion" : key,
    })),
    parallel: 1,
    startupTimeout: 6_000,
    takeTimeout: 2_000,
    totalTimeout: 18_000,
    accept: ({ key }, { verdict }): "baked" | "refused" => {
      if (verdict === undefined)
        throw new Error("The worker supplied no verdict");
      accepted.push(key);
      return verdict === null ? "baked" : "refused";
    },
    report: (line: string): void => {
      output.push(line);
    },
  });
  assert.deepEqual(
    accepted,
    ["slow", "leave", "refused", "valid"],
    JSON.stringify({ output, failures }),
  );
  assert.deepEqual(
    failures.map(({ job, type, stage }): string[] => [job.id, type, stage]),
    [
      ["stalled", "timeout", "computing"],
      ["foreign completion", "worker-failure", "encoding"],
      ["crash", "worker-failure", "computing"],
      ["no-verdict", "worker-failure", "encoding"],
    ],
  );
  assert.equal(failures[1]?.job.key, "foreign");
  assert.equal(failures[1]?.message, "unexpected result identity");
  assert.equal(failures[3]?.message, "The worker supplied no verdict");
  assert.ok(
    output.some((line: string): boolean => line.includes("refused refused")),
  );
  const pids: number[] = output.flatMap((line: string): number[] => {
    const match: RegExpMatchArray | null = line.match(/to worker (\d+)/);
    return match === null ? [] : [Number(match[1])];
  });
  assert.equal(new Set(pids).size, 6);
  for (const pid of new Set(pids))
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });

  const budget: IBakeWorkerFailure[] = await runBakeWorkers({
    args: ["-e", FIXTURE],
    env,
    jobs: ["budget", "queued"].map((key: string) => ({ key, id: key })),
    parallel: 1,
    startupTimeout: 7_000,
    takeTimeout: 7_000,
    totalTimeout: 4_000,
    accept: (): never => assert.fail("a take cannot complete after the budget"),
    report: (): void => {},
  });
  assert.deepEqual(
    budget.map(({ job, type, stage }): string[] => [job.id, type, stage]),
    [
      ["budget", "timeout", "computing"],
      ["queued", "timeout", "queued"],
    ],
  );

  const parallelAccepted: string[] = [];
  const parallel: IBakeWorkerFailure[] = await runBakeWorkers({
    args: ["-e", FIXTURE],
    env,
    jobs: ["startup", "refused", "valid"].map((key: string) => ({
      key,
      id: key,
    })),
    parallel: 3,
    startupTimeout: 6_000,
    takeTimeout: 1_500,
    totalTimeout: 8_000,
    accept: ({ key }): "baked" | "refused" => {
      parallelAccepted.push(key);
      return key === "refused" ? "refused" : "baked";
    },
    report: (): void => {},
  });
  assert.deepEqual(parallel, []);
  assert.deepEqual(
    parallelAccepted.sort((a: string, b: string): number =>
      a < b ? -1 : a > b ? 1 : 0,
    ),
    ["refused", "startup", "valid"],
  );
}

/**
 * A retained gallery result is usable only with its original input identity and
 * intact output bytes.
 *
 * 1. A duplicate staged write is refused. The first take's bytes are still
 *    recovered for the matching key.
 * 2. A different key, a truncated file and a changed byte are unavailable.
 * 3. An authored refusal is recovered with its kind and message.
 * 4. A scene checks' verdict is recovered only for its key, intact, and never read
 *    as a result or a result as a verdict.
 */
function checkBakeResultIdentity(): void {
  const dir: string = fs.mkdtempSync(path.join(os.tmpdir(), "gallery-result-"));
  try {
    const bytes: Buffer = Buffer.from([31, 139, 8, 0, 10, 0, 255]);
    const file: string = path.join(dir, "take.result");
    writeBakeResult(file, "this-input", "take", bytes);
    assert.throws(
      () => writeBakeResult(file, "this-input", "take", Buffer.from([42])),
      { code: "EEXIST" },
    );
    assert.deepEqual(readBakeResult(file, "this-input"), {
      type: "take",
      bytes,
    });
    assert.equal(readBakeResult(file, "other-input"), null);

    const changed: Buffer = fs.readFileSync(file);
    changed[changed.length - 3] ^= 1;
    const flipped: string = path.join(dir, "flipped.result");
    fs.writeFileSync(flipped, changed);
    assert.equal(readBakeResult(flipped, "this-input"), null);

    fs.truncateSync(file, fs.statSync(file).size - 1);
    assert.equal(readBakeResult(file, "this-input"), null);
    assert.equal(
      readBakeResult(path.join(dir, "missing.result"), "this-input"),
      null,
    );

    const refusal: string = path.join(dir, "refusal.result");
    writeBakeResult(
      refusal,
      "this-input",
      "refusal",
      Buffer.from(JSON.stringify({ kind: "range", message: "outside range" })),
    );
    assert.deepEqual(readBakeResult(refusal, "this-input"), {
      type: "refusal",
      kind: "range",
      message: "outside range",
    });

    const passed: string = path.join(dir, "passed.check");
    writeBakeCheck(passed, "this-check", { failure: null });
    assert.deepEqual(readBakeCheck(passed, "this-check"), { failure: null });
    assert.equal(readBakeCheck(passed, "other-check"), null);
    assert.equal(readBakeResult(passed, "this-check"), null);
    assert.equal(readBakeCheck(refusal, "this-input"), null);

    const broke: string = path.join(dir, "broke.check");
    writeBakeCheck(broke, "this-check", { failure: "Farewell: no kiss" });
    assert.deepEqual(readBakeCheck(broke, "this-check"), {
      failure: "Farewell: no kiss",
    });
    fs.truncateSync(broke, fs.statSync(broke).size - 1);
    assert.equal(readBakeCheck(broke, "this-check"), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The bake and the scene checks key a played scene's first take alike, so the
 * scene checks find the verdict of every first take the bake judged.
 *
 * 1. Each scene bake job of a played scene performs the composition the scene
 *    checks play for its first take, so both derive one take key.
 * 2. The verdict key also names the take's place, so two takes of one composition
 *    never share a verdict.
 */
function checkBakeCheckKeys(jobs: readonly IBakeJob[]): void {
  const played: Set<string> = new Set(sceneChecks.PLAYED);
  const scenes: IBakeJob[] = jobs.filter(
    (job: IBakeJob): boolean => job.kind === "scene" && played.has(job.id),
  );
  assert.notEqual(scenes.length, 0);
  for (const job of scenes) {
    const take: checkSceneTakes.ITakeJob = checkSceneTakes.list([job.id])[0]!;
    assert.equal(
      bakeCache.take("sources", job.composition, SCENE_FPS),
      bakeCache.take("sources", checkSceneTakes.compose(take), SCENE_FPS),
      job.id,
    );
  }
  const { composition } = scenes[0]!;
  assert.notEqual(
    bakeCache.take("sources", composition, SCENE_FPS),
    bakeCache.take("sources", composition, SCENE_FPS * 2),
    "a take produced at another frame rate cannot supply a verdict",
  );
  const take: checkSceneTakes.ITakeJob = checkSceneTakes.list([
    scenes[0]!.id,
  ])[0]!;
  assert.notEqual(
    bakeCache.check("take", "checks", take),
    bakeCache.check("take", "checks", { ...take, index: 1 }),
  );
}

/**
 * The bake receives staged trials and shares a take with a paired scene.
 *
 * 1. A floor trial includes its authored destination after the opening stand.
 * 2. The assisted transfer role uses the chair-to-bed scene with its cast.
 * 3. A prop action without an authored trial contributes no solo bake job.
 */
function checkBakeTrials(jobs: readonly IBakeJob[]): void {
  const crabWalk: IBakeJob | undefined = jobs.find(
    (job): boolean => job.kind === "motion" && job.id === "crabWalk",
  );
  assert.deepEqual(crabWalk?.composition.performers[0]?.actions, [
    { name: "stand", params: { hold: MotionUsage.OPENING } },
    { name: "crabWalk", params: { to: { x: 0, y: 0, z: 0.5 } } },
  ]);
  const paired: MotionUsage.ITrial | null = MotionUsage.trial(
    "assistedTransferBody",
  );
  assert.equal(paired?.alone, false);
  assert.equal(paired?.scene, "supported-chair-to-bed");
  assert.equal(
    jobs.some((job): boolean => job.kind === "motion" && job.id === "stageProp"),
    false,
  );
}

async function main(): Promise<void> {
  checkBakeResultIdentity();
  const jobs: IBakeJob[] = BakeJobs.list();
  checkBakeCheckKeys(jobs);
  checkBakeTrials(jobs);
  await checkBakeWorkers();
  console.log("bake: worker queue, retained results and scene verdict keys");
}

main().catch((error: unknown): void => {
  console.error(error);
  process.exitCode = 1;
});
