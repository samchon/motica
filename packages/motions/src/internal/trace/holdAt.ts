import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { humanTracePlace } from "../trace-placement/humanTracePlace";
import type { IHeld } from "./IHeld";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The hand held through the path, read on the body as it is entered and in
 * the path's frame at the window's opening, and the reach of every point
 * refused from there. The points are
 * the path at each extreme size, `count` per size, so point `k` is the path's
 * point `k % count`.
 */
export function holdAt(
  context: IAutoMovieMotionHumanActionContext,
  pose: IAutoMoviePose,
  frame: IAutoMovieRigidTransform,
  side: AutoMovieHumanSide,
  surface: IAutoMovieMotionHumanHand.Surface,
  points: readonly IAutoMovieVector3[],
  count: number,
  time: number,
): IAutoMovieResult<IHeld, IAutoMovieMotionError, null> {
  const left: boolean = side === "left";
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body)(pose);
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    frame.rotation,
  );
  const wrist: IAutoMovieResolvedBone =
    bones[
      left
        ? AutoMovieEngineBoneIndex.leftHand
        : AutoMovieEngineBoneIndex.rightHand
    ]!;
  const tip: IAutoMovieVector3 = humanHandPrepareFrame(
    context.body,
    side,
    surface,
  )(bones).point;
  const shoulder: IAutoMovieVector3 =
    bones[
      left
        ? AutoMovieEngineBoneIndex.leftUpperArm
        : AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
  const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
    AutoMovieEngineVector3.subtract(tip, wrist.worldPosition),
  );
  const span: number =
    context.body.measure.upperArm +
    context.body.measure.forearm +
    AutoMovieEngineVector3.length(offset);
  for (const [index, point] of points.entries()) {
    const k: number = index % count;
    const world: IAutoMovieVector3 = humanTracePlace(frame, point);
    const distance: number = AutoMovieEngineVector3.distance(shoulder, world);
    if (distance > span)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "reach",
        axis: `path.points[${k}]`,
        value: distance,
        feasible: { kind: "range", minimum: 0, maximum: span, unit: "m" },
        reason: `point ${k} lies up to ${(distance * 1000).toFixed(0)} mm from the ${side} shoulder over the sizes a pass may be drawn at, beyond the arm's ${(span * 1000).toFixed(0)} mm`,
        fix: "move the path or the performer nearer, so every point is within the arm's reach at the path's smallest and largest drawn size",
      }, context.offset + time, world);
  }
  return { success: true, value: {
    rotation: AutoMovieEngineQuaternion.multiply(inverse, wrist.worldRotation),
    elbow: AutoMovieEngineQuaternion.rotateVector(
      inverse,
      AutoMovieEngineVector3.subtract(
        bones[
          left
            ? AutoMovieEngineBoneIndex.leftLowerArm
            : AutoMovieEngineBoneIndex.rightLowerArm
        ]!.worldPosition,
        frame.position,
      ),
    ),
    offset,
  } };
}
