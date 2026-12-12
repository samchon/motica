import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhasesScaled,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readScaledPhaseLength } from "./readScaledPhaseLength";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A body 1.75 m tall, its hips 3 m up, its leg 0.375 + 0.5 = 0.875 m long. */
let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  const base: IAutoMovieMotionHumanActionContext = motionActionContext(await humanFixtureBody("m-average"), {});
  context = {
    ...base,
    body: {
      ...base.body,
      measure: { ...base.body.measure, hipHeight: 3, thigh: 0.375, shank: 0.5, stature: 1.75 },
    },
  };
});

function scaled(
  by: IAutoMovieMotionHumanPhasesScaled["by"],
  duration: number,
  reference: number,
): IAutoMovieMotionHumanPhasesScaled {
  return { type: "scaled", by, duration, reference };
}

/** Whether a call refuses the given axis. */
function refuses(axis: string, value: number): (error: IAutoMovieMotionError) => boolean {
  return (error: IAutoMovieMotionError): boolean =>
    error.kind === "parameter" &&
    error.axis === axis &&
    error.value === value;
}

test("scales the duration by the square root of the body's measure over the reference", () => {
  // Hips 3 m against 0.75 m: four times the length, twice the time.
  assert.equal(requireMotionValue(readScaledPhaseLength(context, "a", scaled("hipHeight", 0.75, 0.75))), 1.5);
  // The leg, thigh plus shank, 0.875 m against 0.21875 m: again twice.
  assert.equal(requireMotionValue(readScaledPhaseLength(context, "a", scaled("legLength", 0.5, 0.21875))), 1);
  // Stature 1.75 m against 7 m: a quarter of the length, half the time.
  assert.equal(requireMotionValue(readScaledPhaseLength(context, "a", scaled("stature", 2, 7))), 1);
  // A body the reference's size keeps the duration.
  assert.equal(requireMotionValue(readScaledPhaseLength(context, "a", scaled("stature", 0.6, 1.75))), 0.6);
});

test("keeps an instant an instant at any positive reference", () => {
  assert.equal(
    requireMotionValue(readScaledPhaseLength(context, "a", scaled("hipHeight", 0, Number.MIN_VALUE))),
    0,
  );
});

test("refuses a reference of no positive length, before the duration", () => {
  {
    const finding: IAutoMovieMotionError = readMotionFinding(readScaledPhaseLength(context, "spec.a", scaled("hipHeight", 1, 0)));
    assert.ok(refuses("spec.a.reference", 0)(finding) &&
      finding.feasible?.kind === "range");
  }
  assert.ok(refuses("spec.a.reference", -0.5)(readMotionFinding(readScaledPhaseLength(context, "spec.a", scaled("hipHeight", -1, -0.5)))));
});

test("refuses a negative duration on its own axis, unscaled", () => {
  assert.ok(refuses("spec.a.duration", -0.25)(readMotionFinding(readScaledPhaseLength(context, "spec.a", scaled("hipHeight", -0.25, 0.75)))));
});
