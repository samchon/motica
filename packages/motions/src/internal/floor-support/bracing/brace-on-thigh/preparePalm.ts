import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHandReach } from "../../../body-kinematics/prepareHandReach";
import { palmSagitta } from "../../../grasp/palmSagitta";
import { prepareAlignHumanHandSurface } from "../../../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareOffset as humanHandPrepareOffset } from "../../../hand-placement/human-hand/prepareOffset";
import { prepareHumanFrame } from "../../../reference-frames/prepareHumanFrame";
import type { Read as BraceOnThighRead } from "./Read";

/**
 * The braced palm's reader for one hand: the `aboveKnee` place read on the
 * posture, the palm stood off it by its colliders' reach and the thigh's
 * curve, turned face down along the thigh toward the knee. The standoff is
 * prepared once.
 * Parameter context: The action's context.
 * Parameter side: The hand and thigh.
 * Parameter normal: The place's normal: the skin's, or world up.
 * Parameter segmentShare: The prepared alternative site on the thigh.
 * Returns: The reader.
 */
export function preparePalm(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  normal: "surface" | "up",
  segmentShare?: number,
): BraceOnThighRead {
  const body = context.body;
  const hand: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
    body,
    side,
    "palm",
    "flat",
  )();
  const neutral: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };
  const standoff: number =
    Math.max(
      0,
      prepareHandReach(
        body,
        side,
        "palm",
        "flat",
      )(neutral)(AutoMovieEngineQuaternion.identity(), hand.normal),
    ) + palmSagitta(body);
  const target: IAutoMovieMotionFrameTarget =
    segmentShare === undefined
      ? { type: "place", name: "aboveKnee", side, normal }
      : {
          type: "segment",
          link: `${side}UpperLeg`,
          share: segmentShare,
          face: "front",
        };
  const frame: ReturnType<typeof prepareHumanFrame> = prepareHumanFrame(
    context,
    target,
  );
  const align: ReturnType<typeof prepareAlignHumanHandSurface> =
    prepareAlignHumanHandSurface(hand);
  return (posture: IAutoMovieMotionHumanPosture, t: number): ReturnType<BraceOnThighRead> => {
    const place: IAutoMovieRigidTransform = frame((): IAutoMovieMotionHumanPosture => posture).pose(t);
    const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      place.rotation,
      { x: 0, y: 1, z: 0 },
    );
    return {
      point: AutoMovieEngineVector3.addScaled(place.position, out, standoff),
      rotation: align({
        normal: AutoMovieEngineVector3.scale(out, -1),
        forward: AutoMovieEngineQuaternion.rotateVector(place.rotation, {
          x: 0,
          y: 0,
          z: 1,
        }),
      }),
      normal: out,
    };
  };
}
