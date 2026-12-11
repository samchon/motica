import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPickUp,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareResolveHumanArmChain } from "../arm-placement/prepareResolveHumanArmChain";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { pickUpStance } from "../pickup/pickUpStance";
import { placePickUpTargetAlongGrip } from "../pickup/placePickUpTargetAlongGrip";
import { handlingGraspBottle } from "../grasp/handlingGraspBottle";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IProblem } from "./clearance/human-arm-seed/IProblem";
import type { ISite } from "./human-arm-trajectory-model/ISite";
import { prepareHumanArmSeedHold } from "./prepareHumanArmSeedHold";
import { prepareHumanArmSeedInstant } from "./prepareHumanArmSeedInstant";

const HOLD: number = 0.744;
const TURN: number = 0.36;

/**
 * @evidence contracts/development/common.md#meaningful-documentation The historical #4873 key has a reachable glass bottle grip, a 0.36-degree starting wrist error and an impossible neighbouring request used to check refusal.
 * @evidence contracts/development/testing.md#behavioral-verification The native hold search corrects a displaced seed at the historical 0.744 s key. Forward kinematics read the resulting key and the search reports the reachable envelope for an out-of-range site.
 * @evidence contracts/development/testing.md#independent-expectations The glass capsule's named centre and the reachable wrist rotation are held together. The existing solver position and angle bounds grade the corrected configuration.
 */
test("corrects a near-miss of the bottle attitude at the 0.744 s grasp key", async () => {
  const body = await humanFixtureBody("m-average");
  const params: IAutoMovieMotionHumanPickUp.IParams = {
    prop: "bottle",
    hand: "right",
    handle: "handle",
  };
  const initial = motionActionContext(body, params);
  const shoulder = body.poseResolution.resolveMap(initial.entry.pose)[
    AutoMovieEngineBoneIndex.rightUpperArm
  ]!.worldPosition;
  const measure = body.measure;
  const desk: number = measure.shoulderHeight - measure.upperArm - 0.15;
  const glass = handlingGraspBottle(
    handlingGraspBottle.position(shoulder, measure.upperArm + measure.forearm, desk),
  );
  const context = motionActionContext(body, params, { props: [glass] });
  const target: IAutoMovieMotionHumanGrasp.ITarget = requireMotionValue(placePickUpTargetAlongGrip(
    context,
    requireMotionValue(prepareHumanGraspTargetModel(glass, "handle")).at(glass.frame),
  ));
  const chosen: IAutoMovieMotionHumanGrasp.IReach =
    requireMotionValue(pickUpStance(context, "right", 0, target)).found.chosen;
  const angles = prepareHumanArmAnglesAngles("right");
  const base = { pose: chosen.pose, others: [] };
  const position: IAutoMovieVector3 = target.point;
  const site: ISite = {
    point: position,
    contact: AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(chosen.shown.rotation),
      AutoMovieEngineVector3.subtract(position, chosen.shown.point),
    ),
    rotation: chosen.shown.rotation,
    freedom: { type: "fixed" },
    disc: 0,
  };
  const staged = (requested: ISite): IProblem => ({
    body,
    times: [0, HOLD, 1],
    bases: [base, base, base],
    arms: [{
      side: "right",
      rest: angles(context.entry.pose),
      sites: [undefined, requested, undefined],
    }],
  });
  const problem: IProblem = staged(site);
  const instant = prepareHumanArmSeedInstant(problem);
  const frame = instant([0, 1, 2]);
  const setup = frame.setups[0]!;
  const place = prepareResolveHumanArmChain(setup)(frame.frames[0]![1]!);
  const known = prepareEncodeHumanArm(setup)(angles(chosen.pose));
  // Perturb wrist flexion on the reachable side of its range to reproduce
  // the reported initial attitude error.
  const seed = [TURN, -TURN]
    .map((turn: number): number[] => {
      const row = [...known];
      row[6] = row[6]! + turn;
      return row;
    })
    .find((row): boolean =>
      Math.abs(degrees(place(row).hand, site.rotation!) - TURN) <= AutoMovieEngineRomTolerance);
  assert.ok(seed !== undefined, "the seed has the reported 0.36-degree miss");

  const fit: ReturnType<ReturnType<typeof prepareHumanArmSeedHold>> =
    prepareHumanArmSeedHold(problem, frame, 1, instant)(undefined, [seed]);
  assert.equal(fit.success, true);
  const [solved]: number[][] = fit.value;
  const held: ReturnType<typeof place> = place(solved!);
  const contact: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    held.wrist,
    AutoMovieEngineQuaternion.rotateVector(held.hand, site.contact),
  );
  assert.ok(AutoMovieEngineVector3.distance(contact, position) <= HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000);
  assert.ok(degrees(held.hand, site.rotation!) <= AutoMovieEngineRomTolerance);

  const beyond: IProblem = staged({ ...site, point: { ...position, z: position.z + 2 } });
  const unreachable: ReturnType<typeof prepareHumanArmSeedInstant> = prepareHumanArmSeedInstant(beyond);
  const model: ReturnType<typeof unreachable> = unreachable([0, 1, 2]);
  const blocked: ReturnType<ReturnType<typeof prepareHumanArmSeedHold>> =
    prepareHumanArmSeedHold(beyond, model, 1, unreachable)(undefined, [seed]);
  assert.equal(blocked.success, false);
  assert.equal(blocked.value, null);
  assert.equal(blocked.errors.length, 1);
  const error: (typeof blocked.errors)[number] = blocked.errors[0]!;
  assert.equal(error.kind, "reach");
  assert.equal(error.axis, "region");
  assert.ok(error.feasible?.kind === "range");
  assert.notEqual(error.feasible.maximum, null);
});

function degrees(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
  return (AutoMovieEngineQuaternion.angle(a, b) * 180) / Math.PI;
}
