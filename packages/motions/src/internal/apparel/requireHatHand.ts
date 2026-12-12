import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Admit an unoccupied hand for a hat gesture.
 * Parameter side: The selected hand.
 * Parameter held: Its held prop, if any.
 * When the hand is carrying a prop.
 */
export function requireHatHand(
  side: AutoMovieHumanSide,
  held: string | undefined,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (held !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "hand",
      value: side,
      reason: `The ${side} hand already holds ${held}`,
      fix: "free the hand or choose the other hand",
    });
  return { success: true, value: side };
}
