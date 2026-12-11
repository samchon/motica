import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanArmTargetFromWrist } from "../../arm-placement/prepareHumanArmTargetFromWrist";
import { prepareHumanBendTrunk } from "../../bend-search/prepareHumanBendTrunk";
import {
  prepareHumanHandTargetFrame,
} from "../../hand-kinematics/prepareHumanHandTargetFrame";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";

/**
 * Prepare the crawl's two flat-palm frames. Each current palm is placed once,
 * and that actual wrist supplies both the original default elbow search and the
 * canonical contact-goal assembly; the goal names the searched elbow place
 * (`elbow: "placed"`), so the arm's fit takes it rather than searching again.
 * Parameter body: The unchanged body and hand surfaces for this crawl plan.
 * Parameter forward: Fixed world heading used by both flat palms; callbacks must
 * not mutate it.
 * Parameter flat: The crawl frame owner's immutable side-only flat digit shapes.
 * Returns: A current-posture/palm-point writer preserving left-then-right order
 * for actual native callbacks that keep current root/trunk/forward unchanged
 * within the call, borrowing optional parent FK only during that call.
 */
export function prepareCrawlPalms(
  body: IAutoMovieMotionHumanBody,
  forward: IAutoMovieVector3,
  flat: Readonly<
    Record<AutoMovieHumanSide, IAutoMovieMotionHumanPosture["joints"]>
  >,
): (
  posture: IAutoMovieMotionHumanPosture,
  palm: Readonly<Record<AutoMovieHumanSide, IAutoMovieVector3>>,
) => IAutoMovieMotionHumanPosture {
  const frames: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanHandTargetFrame>
  > = {
    left: prepareHumanHandTargetFrame(
      body,
      "left",
      { x: 0, y: 1, z: 0 },
      { surface: "palm", shape: "flat", forward },
    ),
    right: prepareHumanHandTargetFrame(
      body,
      "right",
      { x: 0, y: 1, z: 0 },
      { surface: "palm", shape: "flat", forward },
    ),
  };
  const contacts: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: { ...humanHandPrepareOffset(body, "left", "palm", "flat")().point },
    right: { ...humanHandPrepareOffset(body, "right", "palm", "flat")().point },
  };
  const goal = {
    left: prepareHumanArmTargetFromWrist(contacts.left),
    right: prepareHumanArmTargetFromWrist(contacts.right),
  };
  const solve: Record<AutoMovieHumanSide, AutoMovieMotionHumanBend.PresetReader> = {
    left: AutoMovieMotionHumanBend.prepareSolve({
      body,
      side: "left",
      fallback: "hang",
    }),
    right: AutoMovieMotionHumanBend.prepareSolve({
      body,
      side: "right",
      fallback: "hang",
    }),
  };
  const trunkOf = prepareHumanBendTrunk(body);
  return (
    posture: IAutoMovieMotionHumanPosture,
    palm: Readonly<Record<AutoMovieHumanSide, IAutoMovieVector3>>,
  ): IAutoMovieMotionHumanPosture => {
    let out: IAutoMovieMotionHumanPosture = posture;
    const trunk: IAutoMovieMotionHumanBend.ITrunk = trunkOf(posture);
    for (const side of ["left", "right"] as const) {
      const point: IAutoMovieVector3 = palm[side];
      const frame: ReturnType<ReturnType<typeof prepareHumanHandTargetFrame>> =
        frames[side](out);
      const wrist: IAutoMovieMotionHumanHand.IWrist = frame.place(point);
      const bend: IAutoMovieVector3 = solve[side]({
        posture,
        trunk,
        point: wrist.point,
        rotation: frame.rotation,
      }).value;
      out = {
        ...out,
        joints: { ...out.joints, ...flat[side] },
        limbs: {
          ...out.limbs,
          // The bend is the elbow's place this search chose, so the fit
          // starts there and does not search the circle again.
          [`${side}Arm`]: {
            ...goal[side](wrist, bend),
            elbow: "placed",
          },
        },
      };
    }
    return out;
  };
}
