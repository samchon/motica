import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanProp } from "@automovie/interface";

import type { IImplementHitPlan } from "../internal/racket-stroke/IImplementHitPlan";
import { planImplementHit } from "../internal/racket-stroke/planImplementHit";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanSport } from "./AutoMovieMotionHumanSport";

/**
 * Each two-handed implement stroke names its model site and one decisive hit.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The plan cases distinguish the club face and baseball sweet spot and the putt's level launch.
 * @evidence contracts/development/testing.md#behavioral-verification Observes lead, support and ball commands through the public sporting law.
 * @evidence contracts/development/testing.md#independent-expectations The second grip precedes the stroke, and impact lands at the sum of preparation and swing.
 */
test("places club and bat faces on the same clock as their ball contact", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const tool: IAutoMovieMotionHumanProp = {
    subject: "tool",
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: AutoMovieEngineQuaternion.identity() },
    points: {},
  };
  const stage: AutoMovieMotionHumanSport.IImplementImpact = {
    tool: tool.subject,
    ball: "ball",
    support: { site: "supportGrip", freedom: { type: "fixed" } },
    target: { type: "world", transform: tool.frame },
    ready: 0.25,
    swing: 0.125,
    recovery: 0.5,
    speed: 3,
    follow: 0.1,
    velocity: { x: 0, y: 0, z: 3 },
  };
  const full = {
    windup: {},
    turn: { backswing: -30, finish: 30, finishAfter: 0.25 },
  };
  const rows = [
    [{ ...stage, kind: "golfPutt" }, "face"],
    [{ ...stage, ...full, kind: "golfDrive" }, "face"],
    [{ ...stage, ...full, kind: "baseballHit" }, "strike"],
  ] as const satisfies readonly (readonly [AutoMovieMotionHumanSport.ImplementHit, string])[];
  const context = (params: AutoMovieMotionHumanSport.ImplementHit): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.ImplementHit> =>
    motionActionContext(body, params, { holds: { right: tool.subject }, props: [tool] });
  for (const [params, site] of rows) {
    const plan: IImplementHitPlan = requireMotionValue(planImplementHit(context(params)));
    assert.equal(plan.phases.events().find(({ name }) => name === "impact")?.time, 0.375);
    assert.equal(plan.ball.time, "impact");
    assert.deepEqual(plan.reach.goal.effector, { type: "held", prop: "tool", site });
    assert.equal(plan.grip.side, "left");
    assert.equal(plan.grip.time, "ready");
    assert.equal(plan.ball.contact, "sphere");
    assert.equal(requireMotionValue(plan.turns).length, params.kind === "golfPutt" ? 0 : 2);
  }
  const refusal: ReturnType<typeof AutoMovieMotionHumanSport.implementHit> =
    AutoMovieMotionHumanSport.implementHit(context({ ...rows[0][0], velocity: { x: 0, y: 1, z: 3 } }));
  assert.equal(readMotionFinding(refusal).axis, "velocity.y");
  assert.equal(refusal.value, null);
});
