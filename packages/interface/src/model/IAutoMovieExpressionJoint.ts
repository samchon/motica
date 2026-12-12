import type { AutoMovieArkitChannel } from "../expression/AutoMovieArkitChannel";
import type { IAutoMovieJointMotion } from "../pose/IAutoMovieJointMotion";

/**
 * Moves a joint by an ARKit channel's weight, for a channel a joint carries,
 * such as `jawOpen` on the jaw or `eyeBlinkLeft` on the left upper lid.
 *
 * At weight `w` the joint moves by `w` times the motion, summed with the
 * pose's own articulation and the other channels on the joint and clamped to
 * the joint's constraint, before the pose is placed, as RigLogic sums a joint's
 * control deltas. A shape the motion leaves is a corrective driven by the
 * joint's angle, so the face is the same whether a pose or the channel moved
 * the joint. The channel keeps its weight for a morph target of the same
 * name, which carries what the joint cannot, such as a humanoid bone's slide.
 */
export interface IAutoMovieExpressionJoint extends IAutoMovieJointMotion {
  /** ARKit channel whose weight moves the joint. */
  channel: AutoMovieArkitChannel;
}
