import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { RADIANS } from "../../angle-units/RADIANS";
import { FORWARD } from "../../reference-frames/FORWARD";
import { LEFT } from "../../reference-frames/LEFT";
import type { OptionalCheck } from "./prepareFixedSeatGripReach-operations/OptionalCheck";
import { angle } from "./prepareFixedSeatGripReach-operations/angle";
import { clavicleCone } from "./prepareFixedSeatGripReach-operations/clavicleCone";
import { restTurn } from "./prepareFixedSeatGripReach-operations/restTurn";
import { trunkTurn } from "./prepareFixedSeatGripReach-operations/trunkTurn";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Exclude two wrist goals only when the same grounded pelvis and thorax cannot
 * reach both.
 * Parameter body: The rig supplying bone lengths, clinical ranges and the seat
 * socket.
 * Parameter posture: The seated entry whose yaw and roll the pelvic swing
 * preserves.
 * Parameter seat: The working seat's actual support frame and depth.
 * Parameter origin: The prop's rigid placement in the entry world.
 * Returns: An exclusion test in metres, or undefined for another skeleton
 * topology.
 */
export function prepareFixedSeatGripReach(
  body: IAutoMovieMotionHumanBody,
  posture: IAutoMovieMotionHumanPosture,
  seat: IAutoMovieAffordance,
  origin: IAutoMovieRigidTransform,
): OptionalCheck {
  const socket = body.surfaces.sockets.seat;
  if (
    seat.kind !== "seat" ||
    seat.workingSeat !== true ||
    socket.bone !== "hips" ||
    posture.joints.hips !== undefined
  )
    return undefined;
  function child(
    name: AutoMovieHumanoidBone,
    parent: AutoMovieHumanoidBone,
  ): IAutoMovieBone | undefined {
    const bone: IAutoMovieBone | undefined =
      body.bones[AutoMovieEngineBoneIndex[name]];
    return bone?.parent === parent ? bone : undefined;
  }
  const hips: IAutoMovieBone | undefined =
    body.bones[AutoMovieEngineBoneIndex.hips];
  const spine: IAutoMovieBone | undefined = child("spine", "hips");
  const chest: IAutoMovieBone | undefined = child("chest", "spine");
  const left: IAutoMovieBone | undefined = child("leftShoulder", "chest");
  const right: IAutoMovieBone | undefined = child("rightShoulder", "chest");
  if (
    hips?.parent !== null ||
    spine === undefined ||
    chest === undefined ||
    left === undefined ||
    right === undefined
  )
    return undefined;
  const leftArm: IAutoMovieBone | undefined = child(
    "leftUpperArm",
    "leftShoulder",
  );
  const rightArm: IAutoMovieBone | undefined = child(
    "rightUpperArm",
    "rightShoulder",
  );
  const leftElbow: IAutoMovieBone | undefined = child(
    "leftLowerArm",
    "leftUpperArm",
  );
  const rightElbow: IAutoMovieBone | undefined = child(
    "rightLowerArm",
    "rightUpperArm",
  );
  const leftHand: IAutoMovieBone | undefined = child(
    "leftHand",
    "leftLowerArm",
  );
  const rightHand: IAutoMovieBone | undefined = child(
    "rightHand",
    "rightLowerArm",
  );
  if (
    !leftArm ||
    !rightArm ||
    !leftElbow ||
    !rightElbow ||
    !leftHand ||
    !rightHand
  )
    return undefined;
  const arm: number =
    (AutoMovieEngineVector3.length(leftElbow.rest.translation) +
      AutoMovieEngineVector3.length(rightElbow.rest.translation) +
      AutoMovieEngineVector3.length(leftHand.rest.translation) +
      AutoMovieEngineVector3.length(rightHand.rest.translation)) /
    2;
  const mid: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    right.rest.translation,
    left.rest.translation,
  )(0.5);
  const half: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    left.rest.translation,
    mid,
  );
  const breadth: number = AutoMovieEngineVector3.length(half);
  const central: number =
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(spine.rest.translation, socket.point),
    ) +
    AutoMovieEngineVector3.length(chest.rest.translation) +
    AutoMovieEngineVector3.length(mid);
  const l: number = AutoMovieEngineVector3.length(leftArm.rest.translation);
  const r: number = AutoMovieEngineVector3.length(rightArm.rest.translation);
  if (breadth <= 0 || l <= 0 || r <= 0) return undefined;
  const length: number = (l + r) / 2;
  const cone: number = Math.max(
    clavicleCone(left, leftArm.rest.translation, 1),
    clavicleCone(right, rightArm.rest.translation, -1),
  );
  const cosCone: number = Math.cos(cone);
  const sinCone: number = Math.sin(cone);
  const rest: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.add(
      origin.position,
      AutoMovieEngineQuaternion.rotateVector(
        origin.rotation,
        seat.frame.translation,
      ),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(
      origin.rotation,
      seat.frame.rotation,
    ),
  };
  const leftYaw: IAutoMovieVector3 = {
    x: Math.cos(posture.yaw * RADIANS),
    y: 0,
    z: -Math.sin(posture.yaw * RADIANS),
  };
  const turn: number =
    Math.abs(posture.roll * RADIANS) +
    restTurn(hips) +
    trunkTurn(body, spine) +
    trunkTurn(body, chest);
  const halfAngle: number = angle(half.x / breadth);
  const depth: number = seat.depth ?? Infinity;

  // Project first onto the seat strip. Its full width is available, including either edge.
  function prepareProjected(
    frame: IAutoMovieRigidTransform,
  ): (midpoint: IAutoMovieVector3, halfSplit: IAutoMovieVector3) => number {
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      FORWARD,
    );
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, LEFT),
      -1,
    );
    const separation: number = angle(
      AutoMovieEngineVector3.dot(leftYaw, across),
    );
    const aligned: number = Math.cos(Math.max(0, separation - turn));
    const interval: number = Math.cos(
      Math.max(0, separation - turn - halfAngle),
    );
    return (
      midpoint: IAutoMovieVector3,
      halfSplit: IAutoMovieVector3,
    ): number => {
      const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        midpoint,
        frame.position,
      );
      const lateral: number = AutoMovieEngineVector3.dot(delta, across);
      const along: number = AutoMovieEngineVector3.dot(delta, forward);
      const off: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        AutoMovieEngineVector3.subtract(
          delta,
          AutoMovieEngineVector3.scale(across, lateral),
        ),
        AutoMovieEngineVector3.scale(
          forward,
          Math.min(0, Math.max(-depth, along)),
        ),
      );
      const sagittal: number = Math.max(
        0,
        AutoMovieEngineVector3.length(off) - central,
      );
      const split: number = Math.max(
        0,
        AutoMovieEngineVector3.dot(halfSplit, across) - breadth * interval,
      );
      const distance: number = Math.hypot(sagittal, split);
      if (distance === 0 || distance + length <= arm) return 0;
      const dot: number = (aligned * split) / distance;
      const support: number =
        dot >= cosCone
          ? 1
          : dot * cosCone + Math.sqrt(Math.max(0, 1 - dot * dot)) * sinCone;
      return distance - length * support - Math.abs(l - r) / 2;
    };
  }
  const projectedRest: ReturnType<typeof prepareProjected> =
    prepareProjected(rest);
  return (leftWrist, rightWrist, filmTime, placed, world) => {
    const midpoint: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      leftWrist,
      rightWrist,
    )(0.5);
    const halfSplit: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      leftWrist,
      midpoint,
    );
    let minimum: number = projectedRest(midpoint, halfSplit);
    if (minimum <= arm) return { success: true, value: null };
    if (placed !== undefined) {
      const actual: IAutoMovieRigidTransform | undefined = placed();
      if (actual === undefined) return { success: true, value: null };
      minimum = prepareProjected(actual)(midpoint, halfSplit);
    }
    if (minimum > arm)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "hands",
        value: minimum,
        feasible: { kind: "range", minimum: 0, maximum: arm, unit: "m" },
        reason: `the two wrist goals require a mean shoulder distance of at least ${minimum.toFixed(4)} m across this seat; the arms reach ${arm.toFixed(4)} m on average`,
        fix: "choose grips within the seated body's reach",
      }, filmTime, world(midpoint));
    return { success: true, value: null };
  };
}
