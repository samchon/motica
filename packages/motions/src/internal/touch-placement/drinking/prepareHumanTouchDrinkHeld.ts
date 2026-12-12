import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDrinkingArm,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouchDrink,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanTouchLaidRest } from "../prepareHumanTouchLaidRest";
import { prepareHumanTouchUprightTip } from "../prepareHumanTouchUprightTip";
import { HUMAN_DRINKING_LEAN_MOST } from "./HUMAN_DRINKING_LEAN_MOST";
import { HUMAN_DRINKING_LEAN_STEP } from "./HUMAN_DRINKING_LEAN_STEP";
import { humanDrinkingArmRefused } from "./humanDrinkingArmRefused";
import { humanDrinkingLeanMisses } from "./humanDrinkingLeanMisses";
import { humanTouchDrinkHolds } from "./humanTouchDrinkHolds";
import { prepareHumanDrinkingArmNearer } from "./prepareHumanDrinkingArmNearer";
import { prepareHumanDrinkingArmRead } from "./prepareHumanDrinkingArmRead";
import { prepareHumanDrinkingLeanLeast } from "./prepareHumanDrinkingLeanLeast";

/**
 * The least lean toward the face at which a vessel the hand holds by a kept
 * grasp is brought to the region by a drinking arm, and the wrist's goal
 * there. The grasp fixes the vessel in the hand, so only its lean is free:
 * the hand's rotation at the region is the grasp's turned by the lean
 * (`tip`), and the wrist stands where that rotation puts the vessel's point
 * on the region, as the touch stroke places a held rotation. Leans are tried
 * as `drinking` tries them, every `COARSE` and then every `HUMAN_DRINKING_LEAN_STEP` inside
 * the first admitting bracket up to `HUMAN_DRINKING_LEAN_MOST`, each screened by its fit on the
 * posture and admitted by its fit held to its own reference, the arm the
 * stroke shows.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Parameter effector: The effector: the vessel's point in the hand.
 * Returns: The search of the least admitted lean and the wrist's goal at it,
 * from the posture the arm is solved on, the region, the elbow's hint, world,
 * the hand's rotation the grasp presents the vessel at the region with, world,
 * and where the vessel is held while the drinker drinks, the arrival alone when
 * absent.
 * When no lean up to `HUMAN_DRINKING_LEAN_MOST` holds a drinking arm.
 */
export function prepareHumanTouchDrinkHeld(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
): (
  posture: IAutoMovieMotionHumanPosture,
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">,
  hint: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  after?: IAutoMovieMotionHumanTouchDrink.IAfter,
) => IAutoMovieResult<IAutoMovieMotionHumanTouchDrink.IHeld, IAutoMovieMotionError, null> {
  const read: ReturnType<typeof prepareHumanDrinkingArmRead> =
    prepareHumanDrinkingArmRead(body, side);
  const rest: ReturnType<typeof prepareHumanTouchLaidRest> =
    prepareHumanTouchLaidRest(body, side, effector, "up", "upright");
  const nearer: ReturnType<typeof prepareHumanDrinkingArmNearer> =
    prepareHumanDrinkingArmNearer(HUMAN_DRINKING_LEAN_STEP);
  return (
    posture: IAutoMovieMotionHumanPosture,
    place: Pick<IAutoMovieMotionHumanTarget.IPlace, "point" | "normal">,
    hint: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    after?: IAutoMovieMotionHumanTouchDrink.IAfter,
  ): IAutoMovieResult<IAutoMovieMotionHumanTouchDrink.IHeld, IAutoMovieMotionError, null> => {
    const laid: IAutoMovieHumanLimbGoal = rest(posture, place, hint);
    const contact: IAutoMovieVector3 = laid.contact ?? { x: 0, y: 0, z: 0 };
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      laid.point,
      AutoMovieEngineQuaternion.rotateVector(laid.rotation!, contact),
    );
    // The vessel's axis in the hand: the one the grasp stands upright.
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(rotation),
      { x: 0, y: 1, z: 0 },
    );
    const tip: (lean: number) => IAutoMovieQuaternion =
      prepareHumanTouchUprightTip(place.normal);
    // The fitted-arm reader on the posture the search is made on.
    const reader: ReturnType<typeof read> = read(posture);

    // The same vessel in the drinking phase: the hand keeps the turn
    // and the vessel's point follows the region.
    function later(
      phase: IAutoMovieMotionHumanTouchDrink.IAfter,
      turned: IAutoMovieQuaternion,
    ): IAutoMovieMotionHumanDrinkingArm.IArm {
      const there: IAutoMovieHumanLimbGoal = rest(
        phase.posture,
        phase.place,
        hint,
      );
      return read(phase.posture)(
        {
          ...there,
          rotation: turned,
          point: AutoMovieEngineVector3.subtract(
            AutoMovieEngineVector3.add(
              there.point,
              AutoMovieEngineQuaternion.rotateVector(there.rotation!, contact),
            ),
            AutoMovieEngineQuaternion.rotateVector(turned, contact),
          ),
        },
        true,
        axis,
      );
    }
    const { found, kept } = prepareHumanDrinkingLeanLeast<
      IAutoMovieMotionHumanTouchDrink.IHeld,
      IAutoMovieMotionHumanDrinkingArm.INearest | undefined
    >(
      (
        lean: number,
        nearest: IAutoMovieMotionHumanDrinkingArm.INearest | undefined,
      ) => {
        const turned: IAutoMovieQuaternion =
          AutoMovieEngineQuaternion.normalize(
            AutoMovieEngineQuaternion.multiply(tip(lean), rotation),
          );
        const goal: IAutoMovieHumanLimbGoal = {
          ...laid,
          rotation: turned,
          point: AutoMovieEngineVector3.subtract(
            at,
            AutoMovieEngineQuaternion.rotateVector(turned, contact),
          ),
        };
        const arm: IAutoMovieMotionHumanDrinkingArm.IArm = reader(
          goal,
          false,
          axis,
        );
        const held: IAutoMovieMotionHumanTouchDrink.IHeld | undefined =
          humanTouchDrinkHolds(arm) &&
          humanTouchDrinkHolds(reader(goal, true, axis)) &&
          (after === undefined ||
            later(after, turned).tilt <= HUMAN_DRINKING_LEAN_STEP)
            ? { lean, goal }
            : undefined;
        return {
          found: held,
          miss: humanDrinkingLeanMisses(undefined, arm),
          kept: nearer(nearest, arm, `at a lean of ${lean} degrees`),
        };
      },
    )(undefined);
    if (found !== undefined) return { success: true, value: found };
    return humanDrinkingArmRefused(
      side,
      `up to ${HUMAN_DRINKING_LEAN_MOST} degrees in the grasp it was taken up by`,
      kept!,
    );
  };
}
