import type {
  IAutoMovieHumanJawArticulation,
  IAutoMovieHumanJawPose,
  IAutoMovieHumanPreparedSkinJaw,
} from "@automovie/interface";

/**
 * Turn a jaw pose into a prepared jaw's articulation.
 *
 * The opening is the chord the incisors' edge sweeps about the jaw joint, so
 * it turns the jaw `2 asin(opening / (2 reach))`; protrusion and lateral
 * excursion weigh `jawForward`, `jawLeft` and `jawRight` by the incisors'
 * edge's shift at weight 1, each clamped to `[0, 1]`.
 *
 * The jaw is MPFB2's `jaw` hinge (`rig.default.json` at d9648f3, CC0), so an
 * opening is a chord of the incisors' circle about it; the channels are
 * MakeHuman's `faceunits01` jaw targets (CC0), whose weights scale their
 * shifts linearly.
 *
 * @param jaw The prepared jaw.
 * @param pose The jaw pose, millimetres.
 * @returns The jaw's flexion and channel weights.
 */
export function readHumanJawPose(
  jaw: IAutoMovieHumanPreparedSkinJaw,
  pose: IAutoMovieHumanJawPose,
): IAutoMovieHumanJawArticulation {
  const opening: number = Math.max(0, pose.opening ?? 0);
  const lateral: number = pose.lateralExcursion ?? 0;
  const unit = (x: number): number => Math.min(1, Math.max(0, x));
  return {
    flexion:
      2 * Math.asin(Math.min(1, opening / (2 * jaw.reach))) * (180 / Math.PI),
    jawForward: unit((pose.protrusion ?? 0) / jaw.protrusion),
    jawLeft: unit(lateral / jaw.lateral),
    jawRight: unit(-lateral / jaw.lateral),
  };
}
