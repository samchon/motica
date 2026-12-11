import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareOffset as humanHandPrepareOffset,
} from "../../hand-placement/human-hand/prepareOffset";
import { prepareHumanFootOffset } from "../../jump/prepareHumanFootOffset";
import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";
import { prepareHumanFrame } from "../../reference-frames/prepareHumanFrame";

/**
 * A fit's hold as the body fit's target: the effector's contact point on its
 * bone, held at the hold frame's origin on every axis the hold does not let
 * slide; a foot turned to the frame, a hand's surface facing into it.
 */
export function fitTarget(
  context: IAutoMovieMotionHumanActionContext,
  hold: IAutoMovieMotionHumanPose.IFitHold,
  hands: IAutoMovieMotionHumanPose.IFit["hands"],
): IAutoMovieResult<IAutoMovieMotionHumanBodyFitTypes.ITarget, IAutoMovieMotionError, null> {
  const placed: ReturnType<IHumanFrameReader["at"]> =
    prepareHumanFrame(context, hold.target)().at(0);
  if (!placed.success) return placed;
  const frame: IAutoMovieRigidTransform = placed.value;
  const slide: readonly ("x" | "y" | "z")[] = hold.slide ?? [];
  const axes: ("x" | "y" | "z")[] = (["x", "y", "z"] as const).filter(
    (axis: "x" | "y" | "z"): boolean => !slide.includes(axis),
  );
  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
  const effector: IAutoMovieMotionHumanPose.IFitHold["effector"] = hold.effector;
  const left: boolean = effector.side === "left";
  if (effector.type === "foot")
    return {
      ...placed,
      value: {
        bone: left ? "leftFoot" : "rightFoot",
        point: prepareHumanFootOffset(
          context.body,
          effector.side,
          effector.point ?? "sole",
        )(),
        frame,
        goal: origin,
        axes,
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
  if (effector.type === "hand") {
    const surface: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
      context.body,
      effector.side,
      effector.surface ?? "palm",
      (left ? hands?.left : hands?.right) ?? "relaxed",
    )();
    return {
      ...placed,
      value: {
        bone: left ? "leftHand" : "rightHand",
        point: surface.point,
        frame,
        goal: origin,
        axes,
        // The surface's outward normal faces into the frame it presses on.
        normal: { local: surface.normal, world: { x: 0, y: -1, z: 0 } },
      },
    };
  }
  return {
    ...placed,
    value: {
      bone: left ? "leftLowerLeg" : "rightLowerLeg",
      frame,
      goal: origin,
      axes,
    },
  };
}
