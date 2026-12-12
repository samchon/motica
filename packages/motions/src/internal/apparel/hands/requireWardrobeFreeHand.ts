import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { wardrobeFinding } from "./wardrobeFinding";

/**
 * Admit a hand that is free to work the closure.
 */
export function requireWardrobeFreeHand(
  side: AutoMovieHumanSide,
  held: string | undefined,
): IAutoMovieResult<AutoMovieHumanSide, IAutoMovieMotionError, null> {
  if (held !== undefined)
    return refuseHumanMotion(wardrobeFinding("side", side, "free the hand that works the zip"));
  return { success: true, value: side };
}
