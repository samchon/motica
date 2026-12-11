import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { prepareHumanFrameReader } from "./prepareHumanFrameReader";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";

const origin = { x: 0, y: 0, z: 0 };
const up = { x: 0, y: 1, z: 0 };
const forward = { x: 0, y: 0, z: 1 };
const right = { x: 1, y: 0, z: 0 };
const identity = { x: 0, y: 0, z: 0, w: 1 };
const { add, dot, normalize, scale, subtract } = AutoMovieEngineVector3;
const rotate = AutoMovieEngineQuaternion.rotateVector;
const carry = { type: "place", name: "carry", side: "right" } as const;
const TRUNK = new Set(["hips", "spine", "chest", "upperChest", "neck"]);

function close(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance = 1e-10): void {
  assert(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < tolerance);
}

function placement(bones: IAutoMovieResolvedBones, name: AutoMovieHumanoidBone): IAutoMovieRigidTransform {
  const pose = bones[AutoMovieEngineBoneIndex[name]];
  assert(pose);
  return { position: pose.worldPosition, rotation: pose.worldRotation };
}

function onSite(
  actual: IAutoMovieRigidTransform,
  bones: IAutoMovieResolvedBones,
  surface: IAutoMovieHumanoidSurfaces.IFrame,
  tolerance?: number,
): void {
  const posed = placement(bones, surface.bone);
  close(actual.position, add(posed.position, rotate(posed.rotation, surface.point)), tolerance);
  const y = rotate(posed.rotation, surface.normal);
  close(rotate(actual.rotation, up), y, tolerance);
  const tangent = rotate(posed.rotation, surface.forward ?? right);
  const projected = subtract(tangent, scale(y, dot(tangent, y)));
  if (Math.hypot(projected.x, projected.y, projected.z) > 1e-6)
    close(rotate(actual.rotation, right), normalize(projected), tolerance);
}

function collider(
  boneOf: IAutoMovieMotionHumanColliders.ISegment,
  bones: IAutoMovieResolvedBones,
): IAutoMovieRigidTransform {
  return AutoMovieEngineRigidTransform.prepareCompose(
    placement(bones, boneOf.bone as AutoMovieHumanoidBone),
  )({ position: boneOf.offset, rotation: boneOf.rotation });
}

const fixture = humanFixtureBody("m-average").then((body) => {
  const neutral = prepareStandPosture(body)(origin, 0);
  const context = motionActionContext(body, {}, { posture: neutral });
  const resolve = AutoMovieMotionHumanPose.prepareResolve(context);
  return {
    body, neutral, context,
    bones: (posture: IAutoMovieMotionHumanPosture) => body.poseResolution.resolveMap(resolve(posture)),
  };
});

test("clears the trunk at the first quarter degree and carries the grip on the live posture", async (): Promise<void> => {
  const { body, neutral, context, bones } = await fixture;
  const elbow = AutoMovieMotionHumanDefaults.number(context, { key: "carry.elbow" }).value;
  const forearm = body.colliders.segments.filter((part) => part.bone === "rightLowerArm");
  const torso = body.colliders.segments.filter((part) => TRUNK.has(part.bone));
  const pairs = forearm.flatMap((arm) => torso.flatMap((trunk) =>
    arm.shapes.flatMap((a) => trunk.shapes.map((b) => ({
      arm, trunk,
      distance: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(a, b),
    }))),
  ));
  assert(pairs.length > 0);
  const limbs = { ...neutral.limbs };
  delete limbs.rightArm;
  function carrying(angle: number): IAutoMovieMotionHumanPosture {
    return {
      ...neutral, limbs,
      joints: {
        ...neutral.joints,
        rightUpperArm: [0, angle, 0],
        rightLowerArm: [elbow, 0, 0],
        rightHand: [0, 0, 0],
      },
    };
  }
  function clears(angle: number): boolean {
    const posed = bones(carrying(angle));
    return pairs.every(({ arm, trunk, distance }) =>
      distance(collider(arm, posed), collider(trunk, posed)) >= AutoMovieEngineFilmTolerance.SELF);
  }
  let angle = 0;
  while (angle < 60 && !clears(angle)) angle += 0.25;
  assert(clears(angle));
  const rest = carrying(angle);
  const moved = { ...rest, root: { ...rest.root, z: rest.root.z + 0.4 }, yaw: 30 };
  const grip = body.surfaces.sockets.gripRight;
  const read = prepareHumanFrameReader(context, carry)((time) => time >= 0.5 ? moved : neutral);
  for (const [time, expected] of [[0.5, moved], [0, rest], [0.5, moved]] as const) {
    const parsed = bones(expected);
    onSite(requireMotionValue(read.at(time)), parsed, grip, 0.002);
    if (time === 0) {
      const wrist = placement(parsed, "rightHand").position;
      const joint = placement(parsed, "rightLowerArm").position;
      assert(wrist.z > joint.z);
    }
  }
});

test("hangs a straight arm clear of its thigh and uses the prescribed sole on a bent knee", async (): Promise<void> => {
  const { body, neutral, context, bones } = await fixture;
  const m = body.measure;
  const clearance = Math.max(0, m.hipHalfWidth + m.thighRadius + m.handBreadth / 2 - m.shoulderHalfWidth);
  const degrees = (Math.asin(clearance / (m.upperArm + m.forearm)) * 180) / Math.PI;
  const knee = AutoMovieMotionHumanDefaults.number(context, { key: "hang.knee" }).value;
  const left = { ...neutral.limbs };
  delete left.leftArm;
  const rightLeg = { ...neutral.limbs };
  delete rightLeg.rightLeg;
  const arm = bones({
    ...neutral, limbs: left,
    joints: { ...neutral.joints, leftUpperArm: [0, degrees, 0], leftLowerArm: [0, 0, 0], leftHand: [0, 0, 0] },
  });
  const leg = bones({
    ...neutral, limbs: rightLeg,
    joints: { ...neutral.joints, rightUpperLeg: [0, 0, 0], rightLowerLeg: [knee, 0, 0], rightFoot: [0, 0, 0] },
  });
  onSite(requireMotionValue(prepareHumanFrameReader(context, { type: "place", name: "hang", side: "left" })().at(0)), arm, body.surfaces.sockets.gripLeft);
  onSite(requireMotionValue(prepareHumanFrameReader(context, { type: "place", name: "hang", side: "right", limb: "leg" })().at(0)), leg, body.surfaces.regions.soleRight);
  assert(placement(arm, "leftHand").position.y < placement(arm, "leftUpperArm").position.y);
  assert(placement(leg, "rightFoot").position.y < placement(leg, "rightUpperLeg").position.y);
});

test("updates the shoulder's attached offset in chest axes and layers the clasp palms", async (): Promise<void> => {
  const { body, neutral, context, bones } = await fixture;
  const walked = { ...neutral, root: { ...neutral.root, z: neutral.root.z + 0.4 }, yaw: 30 };
  const offset = { x: 0.06, y: 0.08, z: 0.17 };
  const frame = prepareHumanFrameReader(context, {
    type: "offset",
    of: { type: "place", name: "shoulder", side: "left" },
    transform: { position: offset, rotation: identity },
  })((time) => time >= 0.5 ? walked : neutral);
  for (const [second, pose] of [[0.5, walked], [0, neutral], [0.5, walked]] as const) {
    const shown = bones(pose);
    const chest = placement(shown, "chest");
    const shoulder = placement(shown, "leftUpperArm");
    const actual: IAutoMovieRigidTransform = requireMotionValue(frame.at(second));
    close(actual.position, add(shoulder.position, rotate(chest.rotation, offset)));
    close(rotate(actual.rotation, up), rotate(chest.rotation, up));
    close(rotate(actual.rotation, forward), rotate(chest.rotation, forward));
  }
  const readClasp = (side: "left" | "right") =>
    requireMotionValue(prepareHumanFrameReader(context, { type: "place", name: "clasp", side })().at(0));
  const upper = readClasp("right");
  const lower = readClasp("left");
  const surface = body.surfaces.regions.sternum;
  const breast = placement(bones(neutral), surface.bone);
  const sternum = add(breast.position, rotate(breast.rotation, surface.point));
  close(subtract(upper.position, lower.position), { x: 0, y: 2 * body.measure.forearmRadius, z: 0 });
  close(rotate(upper.rotation, up), up);
  close(rotate(lower.rotation, up), scale(up, -1));
  assert(upper.position.z > sternum.z && upper.position.y < sternum.y);
});

test("leaves missing sides and a carrying leg to the typed target refusal", async (): Promise<void> => {
  const { context } = await fixture;
  const cases: readonly [IAutoMovieMotionFrameTarget, string, string][] = [
    [{ type: "place", name: "carry" }, "target.side", "carry"],
    [{ type: "place", name: "hang" }, "target.side", "hang"],
    [{ type: "place", name: "clasp" }, "target.side", "clasp"],
    [{ type: "place", name: "carry", side: "left", limb: "leg" }, "target.limb", "leg"],
  ];
  for (const [target, axis, value] of cases) {
    const refused: ReturnType<HumanFrameAtResult> =
      prepareHumanFrameReader(context, target)().at(0);
    assert.equal(refused.success, false);
    assert.equal(refused.value, null);
    assert.equal(refused.errors[0]?.kind, "parameter");
    assert.equal(refused.errors[0]?.axis, axis);
    assert.equal(refused.errors[0]?.value, value);
    assert.equal(refused.errors[0]?.feasible, null);
  }
});
