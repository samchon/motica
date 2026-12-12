import type { IAutoMovieJointMotion } from "../pose/IAutoMovieJointMotion";
import type { IAutoMovieHumanTonguePose } from "./IAutoMovieHumanTonguePose";

/**
 * One tongue helper's motion at full weight of one direction of a tongue pose
 * field, as one MetaHuman tongue control moves one tongue joint.
 *
 * A field value `v` of the motion's sign moves the joint by `|v|` times the
 * motion; the motions of every field add on each joint.
 */
export interface IAutoMovieHumanTongueMotion extends IAutoMovieJointMotion {
  /** The tongue pose field the motion answers. */
  field: keyof IAutoMovieHumanTonguePose;

  /** The sign of the field value the motion answers: 1 or -1. */
  direction: 1 | -1;
}
