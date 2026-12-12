import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieSwivelSeed,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareStandPosture,
} from "../locomotion/prepareStandPosture";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import { preparePoseBones } from "./preparePoseBones";
import { prepareRefitHumanPosture } from "./prepareRefitHumanPosture";
import { prepareResolveHumanPosture } from "./prepareResolveHumanPosture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";

test("the display retains its opening pose and both refused arm findings", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const pose: IAutoMoviePose = { skeleton: body.skeleton.id, root: null, joints: [] };
  const shown: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = prepareRefitHumanPosture(body)(pose, {
    leftArm: { point: { x: 3, y: 1, z: 0 }, bend: { x: 1, y: 1, z: 0 }, reach: "exact" },
    rightArm: { point: { x: -3, y: 1, z: 0 }, bend: { x: -1, y: 1, z: 0 }, reach: "exact" },
  }, {});
  assert.equal(shown.pose, pose);
  assert.deepEqual(shown.seeds, {});
  assert.equal(shown.admission?.success, false);
  assert.deepEqual(shown.admission.errors.map(({ path }) => path), ["leftArm.point", "rightArm.point"]);
});

test("reports both exact arm misses in order before publishing a paired pose", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const pose: IAutoMoviePose = { skeleton: body.skeleton.id, root: null, joints: [] };
  const refit: ReturnType<typeof prepareRefitHumanPosture> = prepareRefitHumanPosture(body);
  const result: ReturnType<typeof refit.result> = refit.result(pose, {
    leftArm: { point: { x: 3, y: 1, z: 0 }, bend: { x: 1, y: 1, z: 0 }, reach: "exact" },
    rightArm: { point: { x: -3, y: 1, z: 0 }, bend: { x: -1, y: 1, z: 0 }, reach: "exact" },
  }, {});
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.path), [
    "leftArm.point", "rightArm.point",
  ]);
  for (const error of result.errors) {
    assert.equal(error.kind, "reach");
    assert.ok(error.fix.length > 0);
    assert.equal(error.location?.point?.x, error.path === "leftArm.point" ? 3 : -3);
  }
});

/*
 * A leg goal that carries its planned seed keeps the ball of the foot on its
 * contact when the asked turn lies outside the ankle's range, as the searched
 * fit does. On a motorcycle the seeded mount legs were placed in closed form at
 * the bare ankle, so a foot the ankle could not hold level tipped toes-down and
 * the ball left its footrest by 27.7 mm; this guards that.
 *
 * The goal asks the standing left foot 70 degrees toes-up, far past the ankle's
 * dorsiflexion range, with the ball as its contact. Its anchor is the ankle
 * plus the asked turn of the ball's offset. The searched fit and the seeded
 * refit both put the displayed ball on that anchor, and the reached turn is
 * more than 20 degrees off the asked one, so the range did give way.
 */
test("keeps a seeded leg's ball on its contact when the ankle cannot hold the asked turn", async () => {
  const body = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    { x: 0, y: 0, z: 0 },
    0,
  );
  const level: IAutoMovieHumanLimbGoal = standing.limbs.leftLeg!;
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    level.rotation ?? AutoMovieEngineQuaternion.identity(),
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-70),
  );
  const contact: IAutoMovieVector3 = prepareHumanFootOffset(
    body,
    "left",
    "ball",
  )();
  const goal: IAutoMovieHumanLimbGoal = {
    ...level,
    rotation,
    contact,
    planted: true,
  };
  const anchor: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    goal.point,
    AutoMovieEngineQuaternion.rotateVector(rotation, contact),
  );
  const bones = preparePoseBones(body);
  const sockets = prepareHumanFootSockets(body, "left");
  const resolve = prepareResolveHumanPosture(body);
  function ball(pose: IAutoMoviePose): IAutoMovieVector3 {
    return sockets(bones(pose)).find(
      (socket: IAutoMovieMotionHumanFoot.ISocket): boolean =>
        socket.socket === "ball",
    )!.point;
  }

  const searched: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = resolve({
    ...standing,
    limbs: { ...standing.limbs, leftLeg: goal },
  });
  const seed: IAutoMovieSwivelSeed | null | undefined = searched.seeds.leftLeg;
  if (seed === undefined || seed === null)
    throw new Error("the searched fit gives the left leg no seed");
  assert.ok(AutoMovieEngineVector3.distance(ball(searched.pose), anchor) < 5e-4, "the searched fit keeps the ball on its contact");

  const base: IAutoMoviePose = resolve({
    ...standing,
    limbs: {},
  }).pose;
  const refitted: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
    prepareRefitHumanPosture(body)(base, { leftLeg: { ...goal, seed } }, {});
  const reached: IAutoMovieQuaternion = bones(refitted.pose)[
    AutoMovieEngineBoneIndex.leftFoot
  ]!.worldRotation;
  assert.ok(AutoMovieEngineQuaternion.angle(reached, rotation) >
      20 * AutoMovieEngineQuaternion.DEG2RAD, "the asked turn lies outside the ankle's range");
  assert.ok(AutoMovieEngineVector3.distance(ball(refitted.pose), anchor) < 5e-4, "the seeded refit keeps the ball on its contact");
});
