import type { AutoMovieHumanSide } from "@automovie/interface";

import type { IClimbStairsPrintsEntry } from "./IClimbStairsPrintsEntry";
import type { IClimbStairsFeetSwing } from "./prepare-climb-stairs-feet/IClimbStairsFeetSwing";
import { prepareFoot } from "./prepare-climb-stairs-feet/prepareFoot";

/**
 * Prepare each stair foot's timed swings and select its active interval.
 * Parameter prints: The ordered footprints and their steps for each side.
 * Parameter swings: Each foot's clearance-path builder for two consecutive
 * footprints.
 * Returns: Each foot at any action second.
 */
export function prepareClimbStairsFeet(
  prints: Readonly<
    Record<AutoMovieHumanSide, readonly IClimbStairsPrintsEntry[]>
  >,
  swings: Readonly<Record<AutoMovieHumanSide, IClimbStairsFeetSwing>>,
): Record<AutoMovieHumanSide, ReturnType<typeof prepareFoot>> {
  return {
    left: prepareFoot(prints.left, swings.left),
    right: prepareFoot(prints.right, swings.right),
  };
}
