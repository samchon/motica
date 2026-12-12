import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { frameHumanSurface } from "./frameHumanSurface";
import { prepareHumanPostureLinkFrame } from "./prepareHumanPostureLinkFrame";
import { preparePointHumanLink } from "./preparePointHumanLink";
import { squareHumanFrameVector } from "./squareHumanFrameVector";

/**
 * Where a palm braces on its own thigh, on the posture so far: the thigh
 * link's front face half the body's hand length above the knee (a `segment`
 * target, the link running from the hip to the knee), +Y the skin's outward
 * normal and +Z the thigh's direction toward the knee made square to it; with
 * `up`, +Y turned to world up at the same origin and +Z made square to that.
 */
export function prepareHumanFrameAboveKnee(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  normal: "surface" | "up",
): IAutoMovieResult<
  (posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  null
> {
  const m: IAutoMovieBodyMeasure = context.body.measure;
  const thigh: AutoMovieHumanoidBone =
    side === "left" ? "leftUpperLeg" : "rightUpperLeg";
  const link: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieRigidTransform = prepareHumanPostureLinkFrame(
    context.body,
    thigh,
  );
  const point: ReturnType<ReturnType<typeof preparePointHumanLink>> = preparePointHumanLink(
    context.body,
    thigh,
  )(1 - m.hand / (2 * m.thigh), "front");
  if (!point.success) return point;
  const placed: IAutoMovieRigidTransform = point.value;
  function skin(
    posture: IAutoMovieMotionHumanPosture,
  ): IAutoMovieRigidTransform {
    return AutoMovieEngineRigidTransform.prepareCompose(link(posture))(placed);
  }
  if (normal === "surface") return { ...point, value: skin };
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  function upright(posture: IAutoMovieMotionHumanPosture): IAutoMovieRigidTransform {
    const surface: IAutoMovieRigidTransform = skin(posture);
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      surface.rotation,
      { x: 0, y: 0, z: 1 },
    );
    return frameHumanSurface(
      surface.position,
      up,
      AutoMovieEngineVector3.normalize(squareHumanFrameVector(along, up)),
    );
  }
  return { ...point, value: upright };
}
