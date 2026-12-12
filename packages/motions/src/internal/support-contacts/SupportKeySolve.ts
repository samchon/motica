import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { type ISupportContactPlaced } from "./ISupportContactPlaced";
import { type SupportContactPlace } from "./SupportContactPlace";

/**
 * The solver of one key.
 * Parameter preferred: The posture kept nearest.
 * Parameter from: The key before, the seed.
 * Parameter contacts: The contacts.
 * Parameter at: Each contact's target point.
 * Parameter label: The key's name, for the refusal.
 * Parameter swings: The targets of the parts stepping, which bear on nothing;
 * none when absent.
 * Parameter held: Whether the preceding transfer already established this
 * stance's preference and exact contact set.
 * Parameter stancePrefer: Whether `preferred` is the stance's own stated
 * posture (`prefer`), placed and turned for this stance; a foot set down
 * anew then takes its heading (`prepareSupportKeyHeels`).
 * Parameter earlier: The earlier keys' postures that bore on the same parts
 * in the same ways, seed candidates beside `preferred` and `from`: a stance
 * returned to (the feet set back beside the hands after a handstand) starts
 * from the key that bore on those places, where the merit finds it the least
 * violated; none when absent.
 * Returns: The posture.
 * A `reach` refusal on `stances` when a placed contact
 * misses by more than `miss`.
 */
export type SupportKeySolve = (
  preferred: IAutoMovieMotionHumanPosture,
  from: IAutoMovieMotionHumanPosture,
  contacts: readonly ISupportContactPlaced[],
  at: SupportContactPlace,
  label: string,
  swings?: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[],
  held?: boolean,
  stancePrefer?: boolean,
  earlier?: readonly IAutoMovieMotionHumanPosture[],
  second?: number,
) => IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;
