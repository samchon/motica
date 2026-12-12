import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { AutoMovieMotionHumanCustody } from "./AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDefaults } from "./AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "./AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * A deflecting effector can require the ball to touch the displayed surface.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The sphere's offset, the tangent frame and the remote frame make the two cases distinct.
 * @evidence contracts/development/testing.md#behavioral-verification The public custody command admits contact without moving the incoming frame and refuses a disjoint flight.
 * @evidence contracts/development/testing.md#independent-expectations A sphere is tangent at one radius from the contact surface and moving more than the film's position tolerance away is a miss.
 */
test("checks the offset sphere's material tangency before deflection", async () => {
  const body = await humanFixtureBody("m-average");
  const entry = motionActionContext(body, {});
  const face: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
    entry,
    { target: { type: "site", site: "sternum" } },
  )(0));
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    face.rotation,
    { x: 0, y: 1, z: 0 },
  );
  const radius: number = 0.11;
  const centre: IAutoMovieVector3 = { x: 0, y: radius, z: 0 };
  const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.addScaled(face.position, normal, radius),
    centre,
  );
  const ball: IAutoMovieMotionHumanProp = {
    subject: "ball",
    frame: { position: point, rotation: AutoMovieEngineQuaternion.identity() },
    points: {},
    shapes: [{
      kind: "sphere",
      id: "ball",
      material: "rubber",
      radius,
      transform: { position: centre, rotation: AutoMovieEngineQuaternion.identity() },
    }],
  };
  const impact: number = 0.5;
  const context = motionActionContext(body, {}, { props: [ball] });
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "arrive" | "touch"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "arrive", length: impact, fixed: true },
      { name: "touch", length: 0.25, fixed: true },
    ],
  }));
  const incoming: IAutoMovieMotionPropLaunch = {
    prop: ball.subject,
    time: 0,
    point: AutoMovieEngineVector3.addScaled(point, normal, impact),
    velocity: AutoMovieEngineVector3.scale(normal, -1),
  };
  const tolerance: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "contact.point",
  }).value;
  function strike(
    gap: number,
    aim: IAutoMovieMotionHumanCustody.IStrikeAim,
  ): ReturnType<typeof AutoMovieMotionHumanCustody.strike> {
    const sample = (time: number): IAutoMovieRigidTransform => ({
      ...ball.frame,
      position: AutoMovieEngineVector3.addScaled(point, normal, gap + impact - time),
    });
    const tracked: IAutoMovieMotionHumanActionContext = {
      ...context,
      prop: (subject: string): IAutoMovieMotionHumanPropReader => ({
        ...context.prop(subject),
        frame: sample,
        flightApproach: (time: number, before: number): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
          success: true,
          value: { launch: incoming, frame: sample(time), before: sample(before), sample },
        }),
      }),
    };
    return AutoMovieMotionHumanCustody.strike(tracked, {
      phases,
      prop: ball.subject,
      effector: { type: "chest" },
      time: "touch",
      aim,
      contact: "sphere",
    });
  }
  for (const aim of [
    { type: "deflect", restitution: 0 },
    { type: "velocity", velocity: normal },
  ] as const satisfies readonly IAutoMovieMotionHumanCustody.IStrikeAim[]) {
    const tangent: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(strike(0, aim));
    assert.deepEqual(tangent.launches[0]?.point, point);
    assert.deepEqual(tangent.defaults.map(({ key }) => key), ["contact.point"]);
    const missed: ReturnType<typeof readMotionFinding> =
      readMotionFinding(strike(2 * tolerance, aim));
    assert.deepEqual([missed.kind, missed.axis], ["reach", "contact"]);
  }
});
