import type { IAutoMovieJointMotion } from "../pose/IAutoMovieJointMotion";
import type { AutoMovieViseme } from "../production/AutoMovieViseme";

/**
 * Moves a joint by a viseme's weight while the model speaks, such as the jaw
 * and the tongue helpers toward a viseme's articulation.
 *
 * During a line each joint any viseme moves is the visemes' own: it moves by
 * the sum of its visemes' motions, each times the viseme's weight, in place of
 * the model's `expressionJoints` on that joint, and the sum is clamped to the
 * joint's constraint and slide range. A shape the motions leave is the morph
 * target `viseme_<name>`, weighted by the viseme. `{ sil: 1 }`, outside every
 * line, moves nothing and leaves the expression's joints as they are.
 *
 * References: Meta, Oculus Lipsync viseme reference, the 15 visemes
 * (`docs/sources/meta-ovrlipsync-visemes.md` in `@automovie/human`); Epic
 * Games, MetaHuman DNA Calibration (8297ff1), the `CTRL_expressions.tongue*`
 * controls, whose joint rows span a viseme's tongue.
 */
export interface IAutoMovieVisemeJoint extends IAutoMovieJointMotion {
  /** Viseme whose weight moves the joint. */
  viseme: AutoMovieViseme;
}
