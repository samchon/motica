import { HUMAN_BODY_FIT_MM } from "./HUMAN_BODY_FIT_MM";
import { HUMAN_BODY_FIT_SEQUENTIAL_CONVEX } from "./HUMAN_BODY_FIT_SEQUENTIAL_CONVEX";

/**
 * A hard equality's numerical acceptance, metres: sco's constraint tolerance
 * in the body fit's rows.
 */
export const HUMAN_BODY_FIT_REQUIRED_TOLERANCE: number =
  HUMAN_BODY_FIT_SEQUENTIAL_CONVEX.cntTolerance / HUMAN_BODY_FIT_MM;
