import assert from "node:assert/strict";
import { test } from "vitest";
import { motionActionContext } from "../test/motions/motionActionContext";
import { motionHumanBody } from "../test/human/motionHumanBody";
import { timed } from "./timed";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const context = motionActionContext(motionHumanBody("m-average"), {});

test("lifts, holds and sets down over the carry, the lift defaulting to the take and the hold to two seconds", () => {
  const phases: NonNullable<ReturnType<typeof timed>["value"]> = requireMotionValue(timed(context, {}, 0.5));
  assert.equal(phases.end, 2);
  const set: typeof phases = requireMotionValue(timed(context, { hold: 3, lift: 1, setDown: 0.5 }, 0.5));
  assert.equal(set.end, 3);
});

test("refuses a lift and set-down that leave nothing to hold, offering the lift's open range", () => {
  const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(timed(context, { hold: 1, lift: 0.6, setDown: 0.4 }, 0.5));
  assert.equal(refusal.axis, "lift");
  assert.deepEqual(refusal.feasible, { kind: "range", minimum: 0, maximum: 0.6, unit: "s", open: "maximum" });
});

test("refuses a hold of no length and negative lift or set-down on their own axes", () => {
  for (const [params, axis] of [
    [{ hold: 0 }, "hold"],
    [{ lift: -0.1 }, "lift"],
    [{ setDown: -0.1 }, "setDown"],
  ] as const)
    assert.equal(readMotionFinding(timed(context, params, 0.5)).axis, axis);
});
