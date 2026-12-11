import { place } from "../human-formation/place";
import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
} from "@automovie/interface";

/**
 * A slot as a starting place.
 */
export function placeOf(
  origin: IAutoMovieMotionHumanFormation.IFrameResult,
  slot: IAutoMovieMotionHumanFormation.ILocal,
): IAutoMovieMotionHumanEnsemble.IPlace {
  return { at: place(origin, slot), yaw: origin.heading + slot.facing };
}
