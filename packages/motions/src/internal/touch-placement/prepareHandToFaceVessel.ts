import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDrinkingArm,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouchDrink,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IVessel as IHandToFaceVesselVessel } from "../face-gestures/hand-to-face-vessel/IVessel";
import { HUMAN_TOUCH_UPRIGHT_SPAN } from "./HUMAN_TOUCH_UPRIGHT_SPAN";
import { HUMAN_TOUCH_UPRIGHT_STEP } from "./HUMAN_TOUCH_UPRIGHT_STEP";
import { chooseHumanTouchStance } from "./chooseHumanTouchStance";
import type { IHumanDrinkingPool } from "./drinking/IHumanDrinkingPool";
import { prepareHumanDrinkingPool } from "./drinking/prepareHumanDrinkingPool";
import { prepareHumanTouchDrinkDrinking } from "./drinking/prepareHumanTouchDrinkDrinking";
import type { ICandidate } from "./prepare-hand-to-face-vessel/ICandidate";
import type { OfPlace } from "./prepare-hand-to-face-vessel/OfPlace";

/**
 * The first side whose drink is admitted.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Parameter sides: The effectors of the rim's sides, in the order tried
 * (`HumanHeld.sides`).
 * Returns: For the posture the arm is solved on at the region, the region,
 * the elbow's hint each candidate starts from (world) and where the vessel is
 * held while the drinker drinks, the side and its drink.
 * If no side admits a drink, return each side's refusal in trial order.
 */
export function prepareHandToFaceVessel(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  sides: readonly IAutoMovieMotionHumanTouchEffector.IEffector[],
): (
  posture: IAutoMovieMotionHumanPosture,
  place: Pick<IAutoMovieMotionHumanTarget.IPlace, OfPlace>,
  hint: IAutoMovieVector3,
  after: IAutoMovieMotionHumanTouchDrink.IAfter,
) => IAutoMovieResult<IHandToFaceVesselVessel, IAutoMovieMotionError, null> {
  // The hand's turn at the lips is the facing less the side, so with the
  // sides spaced evenly round the rim (`HumanHeld.SIDES`) the facings need
  // cover only half the turn between two neighbouring sides, rounded up to
  // the facings' step; head on stays the first tried.
  const span: number =
    HUMAN_TOUCH_UPRIGHT_STEP *
    Math.ceil(180 / sides.length / HUMAN_TOUCH_UPRIGHT_STEP - 1e-9);
  const facings: number = Math.min(span, HUMAN_TOUCH_UPRIGHT_SPAN);
  const poolOf: ReturnType<typeof prepareHumanDrinkingPool> =
    prepareHumanDrinkingPool(body, side, sides.length, facings);
  const candidates: ICandidate[] = sides.map(
    (effector: IAutoMovieMotionHumanTouchEffector.IEffector): ICandidate => ({
      effector,
      drinking: prepareHumanTouchDrinkDrinking(body, side, effector),
    }),
  );
  return (
    posture: IAutoMovieMotionHumanPosture,
    place: Pick<IAutoMovieMotionHumanTarget.IPlace, OfPlace>,
    hint: IAutoMovieVector3,
    after: IAutoMovieMotionHumanTouchDrink.IAfter,
  ): IAutoMovieResult<IHandToFaceVesselVessel, IAutoMovieMotionError, null> => {
    const pool: IHumanDrinkingPool = poolOf(posture);
    // The nearest arm of the sides tried before, handed to the next side.
    let nearest: IAutoMovieMotionHumanDrinkingArm.INearest | undefined;
    // The rim's sides are the law's candidates in their order; the first one
    // the drinking arm reaches is drunk from
    // (`chooseHumanTouchStance`).
    return chooseHumanTouchStance<ICandidate, IHandToFaceVesselVessel>({
      candidates,
      reach: ({ effector, drinking }: ICandidate): IAutoMovieResult<IHandToFaceVesselVessel, IAutoMovieMotionError, null> => {
        const searched: ReturnType<typeof drinking> = drinking(
          posture,
          place,
          hint,
          after,
          pool,
          nearest,
        );
        nearest = searched.nearest;
        if (searched.refused !== undefined) return searched.refused;
        return { success: true, value: { effector, drink: searched.drink! } };
      },
    });
  };
}
