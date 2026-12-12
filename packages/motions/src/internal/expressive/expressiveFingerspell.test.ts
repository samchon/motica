import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import { AutoMovieMotionHumanEvaluator } from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import type { AutoMovieMotionHumanExpressive } from "../../expressive/AutoMovieMotionHumanExpressive";
import { expressiveFingerspell } from "./expressiveFingerspell";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * A left-hand phrase of two letters after a 0.25 s approach: 0.125 s and then
 * 0.25 s of middle-finger flexion 4 and 8 degrees, then 0.375 s of recovery.
 */
const PARAMS: AutoMovieMotionHumanExpressive.IFingerspell = {
  side: "left",
  approach: 0.25,
  letters: [
    { duration: 0.125, digits: [{ type: "pose", digit: "middle", flexion: [4, 2, 1] }] },
    { duration: 0.25, digits: [{ type: "pose", digit: "middle", flexion: [8, 4, 2] }] },
  ],
  recover: 0.375,
};

const REST: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: {},
  limbs: {},
};

describe("expressiveFingerspell", () => {
  test("keys each letter at the running sum of the authored seconds, whatever the seed", async () => {
    for (const seed of ["unit", "different"]) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveFingerspell(await context({ seed })));
      assert.ok(nclose(plan.end, 0.25 + 0.125 + 0.25 + 0.375));
      assert.equal(plan.decisive, "letter.2");
      assert.deepEqual(plan.events.map(({ name }) => name), ["letter.1", "letter.2", "spellingEnded"]);
      for (const [name, at] of [["letter.1", 0.25], ["letter.2", 0.375], ["spellingEnded", 0.625]] as const)
        assert.ok(nclose(time(plan, name), at), name);
      for (const action of ["stand", "walk"] as const)
        assert.equal(plan.interrupts[action]?.[0]?.window.start, "spellingEnded");
    }
  });

  test("shows each authored handshape on the signing hand only, holds the last and returns to entry", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(expressiveFingerspell(await context({})));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    // Out of order and repeated: the reads replay the same keys.
    for (const [at, flexion] of [[0.5, 8], [0.25, 4], [1, 0], [0.375, 8], [0, 0], [0.5, 8]] as const) {
      const pose: IAutoMovieMotionHumanPosture = read(at, [], undefined, REST);
      assert.ok(Math.abs((pose.joints.leftMiddleProximal?.[0] ?? 0) - flexion) < 1e-7, `${at} s`);
      assert.ok(Math.abs(pose.joints.rightMiddleProximal?.[0] ?? 0) < 1e-7, `${at} s`);
    }
  });

  test("refuses coincident letter keys, a nonpositive approach and an occupied signing hand", async () => {
    const base = await context({});
    expectRefusal("parameter", "keys[1].time", () =>
      expressiveFingerspell({
        ...base,
        params: { ...PARAMS, letters: [{ ...PARAMS.letters[0], duration: 0 }, PARAMS.letters[1]!] },
      }),
    );
    expectRefusal("parameter", "approach", () =>
      expressiveFingerspell({ ...base, params: { ...PARAMS, approach: 0 } }),
    );
    const occupied = await context({ holds: { left: "prop" } });
    expectRefusal("affordance", "side", () => expressiveFingerspell(occupied));
  });
});

async function context(
  options: motionActionContext.IOptions,
): Promise<IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExpressive.IFingerspell>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  return motionActionContext(body, PARAMS, { posture: REST, ...options });
}

function expectRefusal(kind: string, axis: string, plan: () => ReturnType<typeof expressiveFingerspell>): void {
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(plan());
  assert.deepEqual([refusal.kind, refusal.axis], [kind, axis]);
}

function time(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  const event: { time: number } | undefined = plan.events.find((item): boolean => item.name === name);
  assert.ok(event, name);
  return event.time;
}
