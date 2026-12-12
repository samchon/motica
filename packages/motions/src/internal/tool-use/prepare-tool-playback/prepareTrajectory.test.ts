import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { motionClockSequence } from "../../phase-clock/motionClockSequence";
import { actingPerformanceState } from "../../test/motions/actingPerformanceState";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IPrepareToolPlaybackProps } from "./IPrepareToolPlaybackProps";
import { prepareTrajectory } from "./prepareTrajectory";

test("distinguishes an omitted tool trajectory from missing world goals at its knots", async () => {
  const state: Awaited<ReturnType<typeof actingPerformanceState>> =
    await actingPerformanceState([], [{ start: 2, duration: 1, end: 3 }]);
  const person: IAutoMovieMotionHumanSegment.IPerson = state.people[0]!;
  const segment: IAutoMovieMotionHumanSegment = person.segments[0]!;
  const plan: IAutoMovieMotionHumanActionPlan = {
    end: 1,
    contacts: [],
    events: [],
    hands: ["right"],
    wields: { side: "right", prop: "spoon", tip: "face" },
    posture: (): typeof segment.context.entry.posture => ({ ...segment.context.entry.posture, limbs: {} }),
  };
  const props: IPrepareToolPlaybackProps = {
    body: segment.context.body,
    side: "right",
    plan,
    fingers: {},
    base: plan.posture,
    ready: 0.25,
    recover: 0.75,
    clock: requireMotionValue(motionClockSequence([
      { name: "reaching", duration: 0.25 },
      { name: "ready", duration: 0.5 },
      { name: "recover", duration: 0.25 },
    ])),
  };
  const omitted: ReturnType<typeof prepareTrajectory> = prepareTrajectory(props, person, segment);
  assert.ok(omitted.success);
  assert.equal(omitted.value, undefined);
  const refused: ReturnType<typeof prepareTrajectory> = prepareTrajectory({
    ...props,
    work: { contact: { x: 0, y: 0, z: 0 }, speed: 0, face: (): never => assert.fail("missing goals precede the sweep") },
  }, person, segment);
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  assert.ok(refused.errors.length >= 4);
  assert.equal(refused.errors[0]!.location?.filmTime, 2);
  assert.equal(refused.errors.at(-1)!.location?.filmTime, 3);
  for (const error of refused.errors) {
    assert.equal(error.kind, "reach");
    assert.equal(error.axis, "on");
  }
});
