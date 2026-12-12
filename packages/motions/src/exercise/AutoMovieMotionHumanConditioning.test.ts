import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeJumpRope } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type { IAutoMovieMotionHumanConditioning, IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { AutoMovieMotionHumanObject, AutoMovieMotionHumanWorkout } from "../index";
import { prepareReadPreparedScalar } from "../internal/prepared-track-sampling/prepareReadPreparedScalar";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/**
 * Alternate one-foot contacts in a skip and match both-foot flight to real cable travel.
 *
 * Scenarios:
 * 1. The first A-skip lands on the opposite foot, and the second reverses it.
 * 2. Two cable crossings split their flight intervals and turn the physical crank once per hop.
 * 3. A period that leaves no grounded recovery refuses before a fit.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the alternating bearings, cable rhythm and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls both public templates and reads their prepared events, contacts and drive.
 * @evidence contracts/development/testing.md#independent-expectations A hop's underpass bisects its flight and the cable turns a half revolution by that instant.
 */
test("A-skips change the landing foot and the rope reaches bottom in flight", async () => {
  const body = await humanFixtureBody("m-average");
  const skip: IAutoMovieMotionHumanConditioning.ISkip = {
    count: 2, lead: "right", dip: 30, knee: [75, 80], arms: [40, -20, 85],
    timing: { drive: 0.18, push: 0.12, flight: 0.17, absorb: 0.12, return: 0.17 },
  };
  const seconds = (plan: IAutoMovieMotionHumanPrepared, name: string): number =>
    plan.events.find((cue) => cue.name === name)!.time;
  const plan: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanWorkout.aSkip(motionActionContext(body, skip)));
  for (const [n, side] of [[1, "leftFoot"], [2, "rightFoot"]] as const) {
    const at: number = seconds(plan, `landed${n}`);
    assert.ok(nclose(at - seconds(plan, `takeoff${n}`), skip.timing.flight, 1e-12));
    assert.deepEqual(plan.contacts.filter(({ start }) => nclose(start * plan.end, at, 1e-12)).map(({ part }) => part), [side]);
  }
  const rope = requireArchetypeFixture(AutoMovieArchetypeJumpRope.create({ swing: { separation: 0.52, reach: 0.99 } }));
  const placed = AutoMovieMotionHumanObject.prop("rope", rope, { at: { x: 0, y: 1.005, z: 0.12 }, yaw: 0, fixed: true });
  const turns: IAutoMovieMotionHumanConditioning.IRope = {
    count: 2, period: 0.60, flight: 0.26, enter: 0.7,
    prop: "rope", rotation: "ropeTurn", leftGrip: "leftGrip", rightGrip: "rightGrip", cord: "cordTop",
  };
  const context = motionActionContext(body, turns, { props: [placed] });
  const doing: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanWorkout.jumpRope(context));
  const drive = doing.drives.find(({ prop }) => prop === "rope")!;
  const travel = prepareReadPreparedScalar(drive.travel);
  for (const n of [1, 2]) {
    const takeoff: number = seconds(doing, `takeoff${n}`);
    const landing: number = seconds(doing, `landed${n}`);
    const under: number = seconds(doing, `ropeUnder${n}`);
    assert.ok(nclose(under - takeoff, landing - under, 1e-12));
    assert.ok(nclose(travel(under), (2 * n - 1) * 180, 1e-8));
    assert.ok(doing.contacts.filter(({ part }) => part.endsWith("Foot"))
      .every(({ start, end }) => under < start * doing.end || end * doing.end < under));
  }
  assert.equal(readMotionFinding(
    AutoMovieMotionHumanWorkout.jumpRope({ ...context, params: { ...turns, period: turns.flight } }),
  ).axis, "period");
});
