import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeld,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { prepareFrame as humanHandPrepareFrame } from "../hand-placement/human-hand/prepareFrame";
import type { IWalkPoleFrameHand } from "../pole-vault/IWalkPoleFrameHand";
import type { IWalkPoleFramePole } from "../pole-vault/IWalkPoleFramePole";
import { prepareResolveHumanTrunk } from "../trunk-pose/prepareResolveHumanTrunk";
import type { IWalkPoleFrameArm as IArm } from "./IWalkPoleFrameArm";
import { walkPoleFrameArm as arm } from "./walkPoleFrameArm";

/**
 * The prop the entry holds in one hand or both, with an end.
 * @param context The action's context.
 * @param prop The prop's subject id.
 * @param end The end's affordance id.
 * @returns The pole; undefined when no hand holds it or it declares no such
 * end.
 */
export function walkPoleFrame(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "entry" | "prop">,
  prop: string,
  end: string,
): IAutoMovieResult<IWalkPoleFramePole | undefined, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const hands: IWalkPoleFrameHand[] = [];
  let at: IAutoMovieVector3 | undefined;
  for (const side of ["right", "left"] as const) {
    if (context.entry.holds[side] !== prop) continue;
    const grip: ReturnType<typeof readMotionHumanHeld> =
      readMotionHumanHeld(context, side, prop);
    warnings.push(...(grip.warnings ?? []));
    if (!grip.success) return { ...grip, warnings };
    const held: IAutoMovieMotionHumanHeld.IHeld = grip.value;
    const found: IAutoMovieAffordance | undefined = held.affordances.find(
      (a: IAutoMovieAffordance): boolean => a.id === end,
    );
    if (found === undefined) return { success: true, value: undefined, warnings };
    at = found.frame.translation;
    // The grip socket in the hand, holding the prop as it entered.
    const { hand: wrist, lower, hung: straight }: IArm = arm(side);
    const entered: IAutoMovieResolvedBones = preparePoseBones(
      context.body,
      humanHandFrameBones(context.body, side, "grip"),
    )(context.entry.pose);
    const bone: IAutoMovieResolvedBone =
      entered[AutoMovieEngineBoneIndex[wrist]]!;
    // The forearm's way in the hand at the wrist's neutral: the arm at
    // clinical zero.
    const hung: IAutoMovieResolvedBones = prepareResolveHumanTrunk(
      context.body,
      [lower, wrist],
    )(context.entry.posture, { ...context.entry.posture.joints, ...straight });
    const hand: IAutoMovieResolvedBone =
      hung[AutoMovieEngineBoneIndex[wrist]]!;
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      held.frame.rotation,
    );
    hands.push({
      side,
      held: held.frame,
      socket: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(bone.worldRotation),
        AutoMovieEngineVector3.subtract(
          humanHandPrepareFrame(context.body, side, "grip")(entered).point,
          bone.worldPosition,
        ),
      ),
      proximal: AutoMovieEngineVector3.normalize(
        AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(hand.worldRotation),
          AutoMovieEngineVector3.subtract(
            hung[AutoMovieEngineBoneIndex[lower]]!.worldPosition,
            hand.worldPosition,
          ),
        ),
      ),
      grip: AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.scale(held.frame.position, -1),
      ),
    });
  }
  if (hands.length === 0 || at === undefined)
    return { success: true, value: undefined, warnings };
  const tip: IAutoMovieVector3 = at;
  hands.sort(
    (a: IWalkPoleFrameHand, b: IWalkPoleFrameHand): number =>
      AutoMovieEngineVector3.distance(b.grip, tip) -
      AutoMovieEngineVector3.distance(a.grip, tip),
  );
  const carrying: IWalkPoleFrameHand = hands[0]!;
  const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.subtract(tip, carrying.grip),
  );
  const value: IWalkPoleFramePole = {
    prop,
    hands,
    end: tip,
    axis,
    length: AutoMovieEngineVector3.distance(tip, carrying.grip),
    fulcrum:
      hands.length > 1
        ? AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(hands[1]!.grip, carrying.grip),
            axis,
          )
        : 0,
  };
  return { success: true, value, warnings };
}
