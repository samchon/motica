import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanTouchEffectorGoal } from "../touch-placement/prepareHumanTouchEffectorGoal";
import { humanFrameTurn } from "./humanFrameTurn";
import { prepareHumanFramePoint } from "./prepareHumanFramePoint";
import { prepareHumanPostureSiteFrame } from "./prepareHumanPostureSiteFrame";
import { readHumanPostureRootFrame } from "./readHumanPostureRootFrame";
import { readHumanPresentedPalm } from "./readHumanPresentedPalm";

/**
 * Fit the presenting arm once, its palm at the presented point
 * (`readHumanPresentedPalm`), and keep the resulting skin frame on the root.
 */
export function prepareHumanPresentedFrame(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): IAutoMovieRigidTransform {
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const point: IAutoMovieVector3 = prepareHumanFramePoint({
    origin: entry.root,
    yaw: entry.yaw,
  })(readHumanPresentedPalm(body, side));
  const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    humanFrameTurn(entry.yaw),
    { x: side === "left" ? -1 : 1, y: 0, z: 0 },
  );
  const goal: IAutoMovieHumanLimbGoal = prepareHumanTouchEffectorGoal(
    body,
    side,
    { surface: "palm", shape: "flat" },
  )(point, { x: 0, y: 1, z: 0 }, across, AutoMovieMotionHumanBend.prepareHang(body, side)(entry));
  const site = prepareHumanPostureSiteFrame(
    body,
    side === "left" ? "forearmLeft" : "forearmRight",
  );
  return AutoMovieEngineRigidTransform.prepareRelative(readHumanPostureRootFrame(entry))(
    site({ ...entry, limbs: { ...entry.limbs, [`${side}Arm`]: goal } }),
  );
}
