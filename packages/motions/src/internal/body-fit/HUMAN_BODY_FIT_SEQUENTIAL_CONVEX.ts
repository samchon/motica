import type { IAutoMovieMotionHumanSequentialConvex } from "@automovie/interface";

import { HUMAN_SEQUENTIAL_CONVEX_DEFAULTS } from "../sequential-convex/HUMAN_SEQUENTIAL_CONVEX_DEFAULTS";
import { HUMAN_BODY_FIT_MM } from "./HUMAN_BODY_FIT_MM";

/**
 * Sco's defaults (`HUMAN_SEQUENTIAL_CONVEX_DEFAULTS`) with its constraint
 * tolerance read in the body fit's rows.
 *
 * Sco states `cnt_tolerance_` (1e-4) for trajopt's rows, which are metres. The
 * body fit writes its rows in millimetres (`HUMAN_BODY_FIT_MM`), so read raw
 * the tolerance asked a tenth of a micrometre, and a fit whose residuals were
 * already below a tenth of a millimetre raised its penalty to the limit (#5004).
 * The arm optimiser reads the tolerance the same way (`TRAJECTORY`).
 *
 * The trust box stays sco's number in the body fit's units (degrees and
 * centimetres, `humanFitVariablesUnit`). Scaled to a radian's worth of degrees,
 * one step swings a foot farther than the exterior rows look for a contact
 * (`NEAR`, 0.04 m), against trajopt's rule that the check distance exceed what
 * a step can move (Schulman et al. 2014, section IV-A); a mounted rider's
 * stirrup foot then ended inside the arch.
 */
export const HUMAN_BODY_FIT_SEQUENTIAL_CONVEX: Readonly<IAutoMovieMotionHumanSequentialConvex.IParameters> =
  {
    ...HUMAN_SEQUENTIAL_CONVEX_DEFAULTS,
    cntTolerance: HUMAN_SEQUENTIAL_CONVEX_DEFAULTS.cntTolerance * HUMAN_BODY_FIT_MM,
  };
