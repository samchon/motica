import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHandToFaceArm,
  IAutoMovieMotionHumanTarget,
  IAutoMovieMotionHumanTouch,
  IAutoMovieMotionHumanTouchDrink,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanDrinkingPool } from "./drinking/prepareHumanDrinkingPool";
import { prepareHumanTouchDrinkDrinking } from "./drinking/prepareHumanTouchDrinkDrinking";
import { prepareHumanTouchDrinkHeld } from "./drinking/prepareHumanTouchDrinkHeld";
import type { OfAt } from "./prepare-hand-to-face-arm/OfAt";
import { prepareHumanTouchArmReference } from "./prepareHumanTouchArmReference";
import { humanTouchEffectorAdmit } from "./prepare-human-touch-effector-pad/humanTouchEffectorAdmit";
import { prepareHumanTouchLaidBend } from "./prepareHumanTouchLaidBend";
import { prepareHumanTouchLaidRest } from "./prepareHumanTouchLaidRest";

/**
 * One hand's arm at the face.
 *
 * A held vessel is carried upright and brought to the face as a drinker holds
 * it: leaned toward the lips as little as lets the arm stay low, and turned the
 * way its arm then meets it best. Its elbow is hinted where the arm hangs,
 * moved into the drinking range where it lies outside, the hint its drinking
 * arm was found with, so the arm shown is the one admitted. A vessel held as
 * the grasp it was taken up by presents it (`own`) has its turn in the hand
 * fixed, so only its lean toward the lips is sought, with the grasp's elbow
 * hint: the same drink takes the same arm however the vessel came to the hand.
 * The entries it is solved on, the head at the face and the head turned, are
 * the plan's own and fixed, so the arm is solved once, here.
 * Parameter props: The hand, its place and the entries.
 * Returns: The arm.
 */
export function prepareHandToFaceArm(
  props: IAutoMovieMotionHumanHandToFaceArm.IProps,
): IAutoMovieResult<IAutoMovieMotionHumanHandToFaceArm.IArm, IAutoMovieMotionError, null> {
  const { body, atFace, turned, side, effector, place, tangent, own } = props;
  const refusal: ReturnType<typeof humanTouchEffectorAdmit> = humanTouchEffectorAdmit(effector);
  if (refusal !== undefined) return refusal;
  const lay: IAutoMovieMotionHumanTouch.ITouch["lay"] = props.upright
    ? "upright"
    : "tangent";

  // The place at the face and, for a held vessel, where it is held while
  // the drinker drinks: each read once, since over a carrier a read
  // resolves the posture.
  const at: Pick<IAutoMovieMotionHumanTarget.IPlace, OfAt> = place(atFace, 0);
  const drinks: boolean =
    props.upright && (own !== null || props.drink === undefined);
  const after: IAutoMovieMotionHumanTouchDrink.IAfter | undefined = drinks
    ? { posture: turned, place: place(turned, 0) }
    : undefined;
  let vessel: IAutoMovieMotionHumanTouchDrink.IDrink | undefined = props.drink;
  if (vessel === undefined && props.upright && own === null) {
    const searched: ReturnType<
      ReturnType<typeof prepareHumanTouchDrinkDrinking>
    > = prepareHumanTouchDrinkDrinking(body, side, effector)(
      atFace,
      at,
      AutoMovieMotionHumanBend.prepareHang(body, side)(atFace),
      after,
      prepareHumanDrinkingPool(body, side)(atFace),
    );
    if (searched.refused !== undefined) return searched.refused;
    vessel = searched.drink;
  }
  let tipped: IAutoMovieMotionHumanTouchDrink.IHeld | undefined;
  if (own !== null) {
    if (props.upright) {
      const held: ReturnType<ReturnType<typeof prepareHumanTouchDrinkHeld>> =
        prepareHumanTouchDrinkHeld(body, side, effector)(
          atFace, at, own.bend, own.wrist.rotation, after,
        );
      if (!held.success) return held;
      tipped = held.value;
    } else tipped = { lean: 0, goal: { ...own.wrist, bend: own.bend } };
  }
  const lean: number | undefined = vessel?.lean ?? tipped?.lean;
  const facing: IAutoMovieVector3 | undefined = vessel?.facing;
  // A hand neither holding its grasp nor drinking from a vessel lays its
  // arm by the least strain, with no facing or lean to keep.
  const bend: IAutoMovieVector3 =
    own?.bend ??
    vessel?.bend ??
    prepareHumanTouchLaidBend(
      body,
      side,
      effector,
      tangent,
      lay,
      "natural",
    )(atFace, at);
  const goal: IAutoMovieHumanLimbGoal =
    tipped === undefined
      ? prepareHumanTouchLaidRest(body, side, effector, tangent, lay)(
          atFace,
          at,
          bend,
          facing,
          undefined,
          vessel?.lean,
        )
      : tipped.goal;
  const reference: IAutoMovieMotionHumanHandToFaceArm.IArm["reference"] =
    prepareHumanTouchArmReference(body, side)(atFace, goal);
  return {
    success: true,
    value: {
      lay,
      bend,
      reference,
      goal,
      ...(lean === undefined ? {} : { lean }),
      ...(facing === undefined ? {} : { facing }),
    },
  };
}
