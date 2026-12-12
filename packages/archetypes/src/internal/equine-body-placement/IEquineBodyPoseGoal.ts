import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { EquineBodyPoseLimb } from "./EquineBodyPoseLimb";

/**
 * A whole-body pose.
 */
export interface IEquineBodyPoseGoal {
  /**
   * The trunk's rigid motion.
   */
  trunk: AutoMovieArchetypeFrame.IMotion;

  /**
   * Each limb's state.
   */
  limbs: Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, EquineBodyPoseLimb>>;

  /**
   * The tail's whole turn about the trunk's lateral axis, degrees, positive
   * raising a tail that hangs back: each caudal joint takes an equal share, so
   * the tail curls and its last bar takes the whole turn
   * (`curlQuadrupedTail`); carried rigidly with the trunk when absent.
   */
  tail?: number;
}
