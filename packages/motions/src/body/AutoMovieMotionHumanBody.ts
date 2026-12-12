import type {
  AutoMovieHumanSex,
  AutoMovieHumanoidBone,
  IAutoMovieHumanBodyAnthropometry,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLimits,
  IAutoMoviePhysicalProfile,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import { createHumanBody } from "../internal/body-kinematics/createHumanBody";
import { narrowHumanBody } from "../internal/body-kinematics/narrowHumanBody";

/** Prepare the rig data shared by a performer's motion laws. */
export namespace AutoMovieMotionHumanBody {
  /**
   * Derive a performer's body from a canonical rig and profile.
   *
   * @param skeleton The canonical rig.
   * @param profile Its physical profile.
   * @param anthropometry The measures the person's generator resolved that
   *   the rig cannot give (`IAutoMovieHumanCanonicalBody.IBody.anthropometry`);
   *   its hand breadth replaces the measure's, which a rig without a human
   *   identity reads from its hand colliders, about 5 % wide.
   * @param sex The person's sex (`AutoMovieHumanBodyAnatomy.sexOf` of the
   *   person's parameters), which the body carries for the laws measured by
   *   sex; omit it for a rig with no human identity.
   * @returns The body with its measure, surfaces, topology, rest joints, bone
   *   records by name, immutable canonical FK preparation, bone-local mass
   *   model and the bones its colliders ride, and its solved properties: each
   *   side's unloaded hanging arm, the quiet-stance alignment, the relaxed
   *   hanging arms, the tangle model and each flat hand's thumb twist, all made
   *   here once and only read after. Recreate it after editing the input rig or
   *   profile.
   * @throws {RangeError} When the shoulder ranges cannot place the relaxed
   *   arms clear of the body in the quiet stance.
   */
  export function create(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
    anthropometry?: IAutoMovieHumanBodyAnthropometry,
    sex?: AutoMovieHumanSex,
  ): IAutoMovieMotionHumanBody {
    const prepared: ReturnType<typeof createResult> = createResult(skeleton, profile, anthropometry, sex);
    if (!prepared.success)
      throw new RangeError(prepared.errors[0]?.reason ?? "The shoulders cannot support the relaxed stance");
    return prepared.value;
  }

  /**
   * Derive the motion body and report a refused quiet stance as data.
   *
   * @param skeleton The canonical rig.
   * @param profile Its physical profile.
   * @param anthropometry Optional measurements from the person's generator.
   * @param sex The person's sex, when the rig has a human identity.
   * @returns The prepared body, or a finding for the shoulders' quiet stance.
   */
  export function createResult(
    skeleton: IAutoMovieSkeleton,
    profile: IAutoMoviePhysicalProfile,
    anthropometry?: IAutoMovieHumanBodyAnthropometry,
    sex?: AutoMovieHumanSex,
  ): ReturnType<typeof createHumanBody> {
    return createHumanBody(skeleton, profile, anthropometry, sex);
  }

  /**
   * The same body with some joints' ranges narrowed, as a cast, a tight sleeve
   * or an injury narrows them (`AutoMovieMotionHumanLimits.narrow`).
   *
   * Every fit, check and projection reads a joint's range from the body's rig,
   * so a body whose rig carries the narrowed ranges makes every limb fit and
   * the pose clamp honour them while they fit: nothing is clamped after a fit,
   * so no contact breaks. Each narrowed axis is intersected with the rig's own
   * range (its constraint, else the engine's default humanoid table); an axis
   * the joint lacks stays locked. Only what reads the ranges is prepared again
   * (the rig's bone records, the limb chains, the limb reads, the settled
   * joints and the pose clamp); the measure, colliders, mass model and the
   * solved stance are the body's own. The result is memoized per body and set
   * of ranges, so asking again returns the same body, and narrowing a narrowed
   * body narrows its source.
   *
   * The performance uses it for the seconds an action's `limits` cover; a law
   * narrows ranges through `AutoMovieMotionHumanLimits.narrow` instead.
   *
   * @example
   *   // An elbow in a cast: flexion held between 60 and 90 degrees.
   *   const cast = AutoMovieMotionHumanBody.narrow(body, {
   *     leftLowerArm: {
   *       flexion: { minimum: 60, maximum: 90 },
   *       abduction: { minimum: 0, maximum: 0 },
   *       twist: { minimum: -90, maximum: 90 },
   *     },
   *   });
   *
   * @param body The body.
   * @param joints The narrowed ranges by bone, clinical degrees; each within
   *   the body's own (`AutoMovieMotionHumanLimits.of`).
   * @returns The narrowed body; when `joints` names no bone, the body itself,
   *   or the body it was narrowed from.
   */
  export function narrow(
    body: IAutoMovieMotionHumanBody,
    joints: Readonly<
      Partial<Record<AutoMovieHumanoidBone, IAutoMovieMotionHumanLimits.IJoint>>
    >,
  ): IAutoMovieMotionHumanBody {
    return narrowHumanBody(body, joints);
  }
}
