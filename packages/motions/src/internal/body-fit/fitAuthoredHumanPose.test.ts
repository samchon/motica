import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetSurface,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPose,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { HUMAN_BODY_FIT_TOLERANCE } from "./HUMAN_BODY_FIT_TOLERANCE";
import { fitAuthoredHumanPose } from "./fitAuthoredHumanPose";

type Side = "left" | "right";

describe("fitAuthoredHumanPose", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // A trained performer standing at the origin facing +Z; both soles held
  // where the entry stands them, the angle the left knee's opening.
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  // Each row is accepted at the tolerance; read back through a second posture
  // solve, ten times it bounds the reading.
  const metres: number = HUMAN_BODY_FIT_TOLERANCE * 10;
  const degrees: number = (metres * 180) / Math.PI;
  const offsets: Record<Side, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(body, "left", "sole")(),
    right: prepareHumanFootOffset(body, "right", "sole")(),
  };
  const target = (side: Side): IAutoMovieVector3 =>
    AutoMovieEngineVector3.add(
      context.entry.feet[side].ankle,
      AutoMovieEngineQuaternion.rotateVector(context.entry.feet[side].rotation, offsets[side]),
    );
  const sole = (
    side: Side,
    point: IAutoMovieVector3 = target(side),
  ): IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTargetSurface> => ({
    type: "offset",
    of: { type: "surface", under: point },
    transform: { position: { x: 0, y: point.y, z: 0 }, rotation: context.entry.feet[side].rotation },
  });
  const holds: IAutoMovieMotionHumanPose.IFitHold[] = [
    { effector: { type: "foot", side: "left" }, target: sole("left") },
    { effector: { type: "foot", side: "right" }, target: sole("right") },
  ];
  const knee = (value: number, scatter?: number): IAutoMovieMotionHumanVariation.IRange => ({
    key: "pose.fit.angles[0]",
    novice: value,
    elite: value,
    unit: "degrees",
    source: { type: "provisional", missing: "a test's own angle" },
    ...(scatter === undefined ? {} : { scatter: [scatter, scatter] as const }),
  });
  const kneeAt: IAutoMovieMotionHumanPose.IFitAngle["at"] = [
    [{ bone: "leftUpperLeg" }],
    [{ bone: "leftLowerLeg" }],
    [{ bone: "leftFoot" }],
  ];
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const demand = body.poseResolution.prepareBones(["leftUpperLeg", "leftLowerLeg", "leftFoot", "rightFoot"]);
  const position = (posture: IAutoMovieMotionHumanPosture, bone: "leftUpperLeg" | "leftLowerLeg" | "leftFoot") =>
    demand.map(display(posture))[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  const opening = (posture: IAutoMovieMotionHumanPosture): number => {
    const at: IAutoMovieVector3 = position(posture, "leftLowerLeg");
    const u = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(position(posture, "leftUpperLeg"), at));
    const v = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(position(posture, "leftFoot"), at));
    return (Math.acos(Math.max(-1, Math.min(1, AutoMovieEngineVector3.dot(u, v)))) * 180) / Math.PI;
  };
  const soleAt = (posture: IAutoMovieMotionHumanPosture, side: Side): IAutoMovieVector3 => {
    const foot = demand.map(display(posture))[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    return AutoMovieEngineVector3.add(
      foot.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(foot.worldRotation, offsets[side]),
    );
  };
  const fitted: IAutoMovieMotionHumanPose.IFitted = requireMotionValue(
    fitAuthoredHumanPose(context, { holds, angles: [{ at: kneeAt, degrees: knee(150) }] }),
  );

  test("lays both soles on their holds and opens the knee to its angle", () => {
    for (const side of ["left", "right"] as const)
      assert.ok(AutoMovieEngineVector3.distance(soleAt(fitted.posture, side), target(side)) <= metres);
    assert.ok(nclose(opening(fitted.posture), 150, degrees));
    assert.deepEqual(
      fitted.uses.map((use) => [use.key, use.value]),
      [["pose.fit.angles[0]", 150]],
    );
  });

  test("places the centre of mass its distance behind the frame", () => {
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(target("left"), target("right"))(0.5);
    const centred: IAutoMovieMotionHumanPose.IFitted = requireMotionValue(fitAuthoredHumanPose(context, {
      holds,
      angles: [{ at: kneeAt, degrees: knee(150) }],
      centre: {
        of: { type: "world", transform: { position: middle, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
        behind: {
          key: "pose.fit.centre",
          novice: 0.03,
          elite: 0.03,
          unit: "m",
          source: { type: "provisional", missing: "a test's own distance" },
        },
      },
    }));
    const centre = AutoMovieMotionHumanBalance.prepareCentre(context)({ posture: centred.posture }).centre;
    assert.ok(nclose(middle.z - centre.z, 0.03, metres));
  });

  test("reports a vertical centre frame and independent invalid angles before fitting", (): void => {
    const result: ReturnType<typeof fitAuthoredHumanPose> = fitAuthoredHumanPose(context, {
      holds,
      angles: [
        { at: kneeAt, degrees: knee(0) },
        { at: [kneeAt[1], kneeAt[1], kneeAt[2]], degrees: knee(150) },
      ],
      centre: {
        of: {
          type: "world",
          transform: { position: target("left"), rotation: { x: 0.5, y: 0.5, z: 0.5, w: -0.5 } },
        },
        behind: {
          key: "pose.fit.centre",
          novice: 0.03,
          elite: 0.03,
          unit: "m",
          source: { type: "provisional", missing: "a test's own distance" },
        },
      },
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), [
      "centre.of", "angles[0].degrees", "angles[1].at",
    ]);
    assert.equal(result.errors[0]!.location?.filmTime, context.offset);
    assert.deepEqual(result.errors[0]!.location?.point, target("left"));
  });

  test("draws a scattered angle by seed, fits it, and replays a seed and the same props", () => {
    const scattered = (seed: string): IAutoMovieMotionHumanPose.IFitted =>
      requireMotionValue(fitAuthoredHumanPose(motionActionContext(body, {}, { seed }), {
        holds,
        angles: [{ at: kneeAt, degrees: knee(150, 0.06) }],
      }));
    const a = scattered("a");
    const b = scattered("b");
    assert.notEqual(a.uses[0]!.value, b.uses[0]!.value);
    for (const fit of [a, b]) assert.ok(nclose(opening(fit.posture), fit.uses[0]!.value, degrees));
    assert.deepEqual(scattered("a"), a);
    assert.deepEqual(requireMotionValue(fitAuthoredHumanPose(context, { holds, angles: [{ at: kneeAt, degrees: knee(150) }] })), fitted);
  });

  test("reports missing holds, unreachable soles, infeasible angles and coincident landmarks under every seed", () => {
    for (const seed of ["a", "b"]) {
      const seeded = motionActionContext(body, {}, { seed });
      const refused = (props: IAutoMovieMotionHumanPose.IFit): ReturnType<typeof readMotionFinding> =>
        readMotionFinding(fitAuthoredHumanPose(seeded, props));
      const none = refused({ holds: [] });
      assert.deepEqual([none?.kind, none?.axis], ["parameter", "holds"]);
      const apart = refused({
        holds: [
          holds[0]!,
          {
            effector: { type: "foot", side: "right" },
            target: sole("right", { ...target("right"), x: target("right").x - 3 }),
          },
        ],
      });
      assert.ok(apart?.kind === "reach" && /^holds\[\d\]$/.test(apart.axis));
      const shut = refused({ holds, angles: [{ at: kneeAt, degrees: knee(10, 0.06) }] });
      assert.deepEqual([shut?.kind, shut?.axis], ["parameter", "angles[0].degrees"]);
      const coincident: ReturnType<typeof readMotionFinding> = refused({
        holds,
        angles: [{ at: [kneeAt[1], kneeAt[1], kneeAt[2]], degrees: knee(150) }],
      });
      assert.deepEqual([coincident.kind, coincident.axis], ["parameter", "angles[0].at"]);
    }
  });
});
