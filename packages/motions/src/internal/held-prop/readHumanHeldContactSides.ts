import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHeldPropEffector } from "./prepareHeldPropEffector";
import { readHeldPropRimTurns } from "./readHeldPropRimTurns";

/**
 * The effectors of an upright vessel at every side of its rim the search
 * tries (`SIDES`, the act's own side first), for an act that searches the
 * side with its own admission, as a drink does (`handToFaceVessel`).
 * Parameter context: The action's context; the prop is read in the hand at the
 * action's entry.
 * Parameter row: The act's use of the prop.
 * Parameter held: The prop and the entry grip already fitted for this action.
 * Parameter point: The prop's point; the row's own when absent.
 * Returns: One effector per side, in `SIDES`' order for the right hand and in
 * its mirror's for the left.
 * As `effector`.
 */
export function readHumanHeldContactSides(
  context: Parameters<typeof prepareHeldPropEffector>[0],
  row: IAutoMovieMotionHumanHeld.IUse,
  held: IAutoMovieMotionHumanHeld.IHeld,
  point: string | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanTouchEffector.IEffector[], IAutoMovieMotionError, null> {
  const effect: ReturnType<typeof prepareHeldPropEffector> = prepareHeldPropEffector(
    context,
    row,
    held,
    point,
  );
  return effect.success
    ? { ...effect, value: readHeldPropRimTurns(held.side).map(
      (turn: number): IAutoMovieMotionHumanTouchEffector.IEffector => effect.value(turn),
    ) }
    : effect;
}
