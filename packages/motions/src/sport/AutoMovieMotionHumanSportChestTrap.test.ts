import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieArchetypeSphericalBall } from "@automovie/archetypes";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanChestTrap,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanSport,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * The chest trap takes over the loose ball at the authored contact second.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The plan describes an incoming ball at chest height and the case where it has no flight.
 * @evidence contracts/development/testing.md#behavioral-verification The public template publishes the contact cue and one outgoing launch while preserving the feet's support.
 * @evidence contracts/development/testing.md#independent-expectations A launch starts at the authored trap instant and a ball at rest cannot be received as an incoming ball.
 */
test("hands an incoming ball off at the chest trap cue while the feet stay planted", async (): Promise<void> => {
  const body = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {});
  const sternum: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
    entry,
    { target: { type: "site", site: "sternum" } },
  )(0));
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    sternum.rotation,
    { x: 0, y: 1, z: 0 },
  );
  const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({ kind: "football" }));
  const [shape] = model.shapes();
  if (shape?.kind !== "sphere") throw new Error("Expected a football sphere");
  const target: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    sternum.position,
    normal,
    shape.radius,
  );
  const ball = AutoMovieMotionHumanObject.prop(
    "ball",
    model,
    { at: AutoMovieEngineVector3.subtract(target, shape.transform.position), yaw: 0 },
  );
  const p: IAutoMovieMotionHumanChestTrap = {
    ball: ball.subject,
    point: sternum.position,
    impact: 0.5,
    recovery: 0.25,
  };
  const context = motionActionContext(body, p, { props: [ball] });
  const incoming: IAutoMovieMotionPropLaunch = {
    prop: ball.subject,
    time: 0,
    point: AutoMovieEngineVector3.addScaled(ball.frame.position, normal, p.impact),
    velocity: AutoMovieEngineVector3.scale(normal, -1),
  };
  const frame = (time: number): IAutoMovieRigidTransform => ({
    ...ball.frame,
    position: AutoMovieEngineVector3.addScaled(incoming.point, incoming.velocity, time),
  });
  const receiving: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanChestTrap> = {
    ...context,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => ({
      ...context.prop(subject),
      flightApproach: (time: number, before: number): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
        success: true,
        value: { launch: incoming, frame: frame(time), before: frame(before), sample: frame },
      }),
    }),
  };
  const plan: IAutoMovieMotionHumanPrepared =
    requireMotionValue(AutoMovieMotionHumanSport.chestTrap(receiving));
  assert.equal(plan.decisive, "trap");
  assert.equal(plan.events.find(({ name }) => name === "trap")?.time, 0.5);
  assert.equal(plan.events.find(({ name }) => name === "relax")?.time, 0.75);
  assert.deepEqual(plan.launches.map(({ prop, time }) => [prop, time]), [["ball", 0.5]]);
  for (const foot of ["leftFoot", "rightFoot"] as const)
    assert.ok(plan.contacts.some(({ part, support, end }) =>
      part === foot && support.kind === "ground" && end === 1,
    ));
  const refused: ReturnType<typeof AutoMovieMotionHumanSport.chestTrap> = AutoMovieMotionHumanSport.chestTrap(context);
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
  assert.deepEqual([finding.kind, finding.axis], ["reach", "time"]);
  assert.ok(refused.value !== null, "the entered footing remains when the incoming ball is absent");
  assert.equal(refused.value.decisive, undefined);
  assert.deepEqual(refused.value.launches, []);
});
