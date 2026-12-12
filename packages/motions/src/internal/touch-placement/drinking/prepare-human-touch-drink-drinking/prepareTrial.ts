import {
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanLimbReference,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDrinkingArm,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouchDrink,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTouchEffectorAxis } from "../../prepareHumanTouchEffectorAxis";
import { prepareHumanTouchEffectorLocal } from "../../prepareHumanTouchEffectorLocal";
import { prepareHumanTouchLaidRest } from "../../prepareHumanTouchLaidRest";
import { prepareHumanTouchUprightFacings } from "../../prepareHumanTouchUprightFacings";
import { HUMAN_DRINKING_LEAN_STEP } from "../HUMAN_DRINKING_LEAN_STEP";
import type { IHumanDrinkingPool } from "../IHumanDrinkingPool";
import { humanDrinkingLeanMisses } from "../humanDrinkingLeanMisses";
import { humanTouchDrinkHolds } from "../humanTouchDrinkHolds";
import { prepareHumanDrinkingArmNearer } from "../prepareHumanDrinkingArmNearer";
import type { ITrial } from "./ITrial";
import { prepareImproves } from "./prepareImproves";

/**
 * The leans of `drinking`'s search (`admitted`), each screened arm kept where
 * it is the nearest so far.
 */
export function prepareTrial(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
  nearer: ReturnType<typeof prepareHumanDrinkingArmNearer>,
  axisOf: ReturnType<typeof prepareHumanTouchEffectorAxis>,
  posture: IAutoMovieMotionHumanPosture,
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">,
  hint: IAutoMovieVector3,
  level: number,
  after: IAutoMovieMotionHumanTouchDrink.IAfter | undefined,
  { read, bounds, span, admits }: IHumanDrinkingPool,
): (
  lean: number,
  nearest: IAutoMovieMotionHumanDrinkingArm.INearest | undefined,
) => ITrial {
  // The vessel's axis in the hand: the effector's along axis, which an
  // upright lay stands on the leaned axis.
  const axis: IAutoMovieVector3 = prepareHumanTouchEffectorLocal(
    body,
    side,
  )(effector).value.forward;

  // The vessel's axis read on the hand's anatomical axes, for the refusal.
  const anatomy: string = `(fingers ${AutoMovieEngineVector3.dot(axis, axisOf("fingers")).toFixed(2)}, palm ${AutoMovieEngineVector3.dot(axis, axisOf("palm")).toFixed(2)}, thumb ${AutoMovieEngineVector3.dot(axis, axisOf("thumb")).toFixed(2)})`;
  const laid: ReturnType<typeof prepareHumanTouchLaidRest> =
    prepareHumanTouchLaidRest(body, side, effector, "up", "upright");
  const facings: readonly IAutoMovieVector3[] =
    prepareHumanTouchUprightFacings(span, side)(place.normal, level);
  // The fitted-arm reader on the posture the search is made on.
  const reader: ReturnType<typeof read> = read(posture);
  return (
    lean: number,
    nearest: IAutoMovieMotionHumanDrinkingArm.INearest | undefined,
  ): ITrial => {
    let kept: IAutoMovieMotionHumanDrinkingArm.INearest | undefined = nearest;
    let miss: number | undefined;
    let best: IAutoMovieVector3 | undefined;
    let selected: IAutoMovieHumanLimbGoal | undefined;
    let reference: IAutoMovieHumanLimbReference | undefined;
    let tilt: number = Infinity;
    for (const facing of facings) {
      // A wrist no reaching elbow in the drinking range can place is
      // refused before any fit (`AutoMovieMotionHumanSwivelBound.admits`).
      const wrist: IAutoMovieHumanLimbGoal = laid(
        posture,
        place,
        hint,
        facing,
        undefined,
        lean,
      );
      if (!admits(wrist.point)) continue;

      // Each facing's arm is hinted inside the drinking range: the hint moved
      // to the nearest swivel whose shoulder lies in it, kept where it does
      // (`AutoMovieMotionHumanDrinkingSwivel`); the drinking phase keeps it.
      const candidate: IAutoMovieHumanLimbGoal = {
        ...wrist,
        bend: bounds(wrist.point, hint),
      };
      const improves: (
        arm: IAutoMovieMotionHumanDrinkingArm.IArm,
      ) => boolean = prepareImproves(tilt);
      const arm: ReturnType<typeof reader> = reader(
        candidate,
        false,
        axis,
        improves,
      );
      kept = nearer(
        kept,
        arm,
        `at a lean of ${lean} degrees facing (${facing.x.toFixed(2)}, ${facing.z.toFixed(2)}) with the vessel's axis ${anatomy} in the hand`,
      );
      miss = humanDrinkingLeanMisses(miss, arm);
      // Two tilts within the joints' tolerance (the resolution a fit meets
      // a rotation to) are one, so a rounding-sized difference between a
      // hand's fit and its mirror's never chooses another facing.
      if (improves(arm)) {
        tilt = arm.tilt;
        best = facing;
        selected = candidate;
        reference = arm.reference;
      }

      // A tilt is an angle, never below 0, and a later facing replaces the
      // best only below it by the tolerance, so none can replace a tilt
      // within it of 0.
      if (tilt <= AutoMovieEngineRomTolerance) break;
    }
    if (best === undefined || selected === undefined)
      return { found: undefined, miss, kept };
    const shown: IAutoMovieMotionHumanDrinkingArm.IArm = reader(
      reference === undefined ? selected : { ...selected, reference },
      reference === undefined,
      axis,
    );
    // In the drinking phase the hand keeps the facing and the lean while
    // the region moves with the head.
    return {
      found:
        humanTouchDrinkHolds(shown) &&
        (after === undefined ||
          read(after.posture)(
            laid(
              after.posture,
              after.place,
              selected.bend,
              best,
              undefined,
              lean,
            ),
            true,
            axis,
          ).tilt <= HUMAN_DRINKING_LEAN_STEP)
          ? { facing: best, lean, tilt: shown.tilt, bend: selected.bend }
          : undefined,
      miss,
      kept,
    };
  };
}
