import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBody,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGripChain } from "../../grasp/prepareHumanGripChain";
import type { IPads } from "./IPads";
import { prepareOpposes } from "./prepareOpposes";

/** Measure opposition at the wider pad of the two digits. */
export function prepareOpposed(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (at: IPads, between: IAutoMovieVector3) => boolean {
  const chainOf: ReturnType<typeof prepareHumanGripChain> =
    prepareHumanGripChain(body, side);
  return prepareOpposes(
    Math.max(chainOf("Thumb").radii[2], chainOf("Index").radii[2]),
  );
}
