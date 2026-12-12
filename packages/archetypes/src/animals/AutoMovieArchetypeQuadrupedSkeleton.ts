import type {
  IAutoMovieArticulatedRig,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { QUADRUPED_SKELETON_BONES } from "../internal/quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../internal/quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import type { QuadrupedSkeletonRotation } from "../internal/quadruped-anatomy/QuadrupedSkeletonRotation";
import { poseQuadrupedSkeletonArchetype } from "../internal/quadruped-anatomy/poseQuadrupedSkeletonArchetype";
import { prepareOfQuadrupedSkeletonArchetype } from "../internal/quadruped-anatomy/prepareOfQuadrupedSkeletonArchetype";
import { emitApplyQuadrupedCarrierPose } from "../internal/quadruped-placement/emitApplyQuadrupedCarrierPose";
import { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/** The animal's bars as an engine-readable named rigid skeleton. */
export namespace AutoMovieArchetypeQuadrupedSkeleton {
  /**
   * Every bone in the parent-first order a reader of {@link of} composes it:
   * the frames that reader returns and the joints it takes are lists with each
   * bone at its place here.
   */
  export const BONES: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
    QUADRUPED_SKELETON_BONES;

  /** Each bone's place in {@link BONES}. */
  export const INDEX: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Bone, number>
  > = QUADRUPED_SKELETON_INDEX;

  /**
   * Read the built links into the shared generic rig representation.
   *
   * @param source The animal as its producer built it: the parts every
   *   sample of it keeps in order.
   * @returns The reader of an animal built from the closed quadruped bone
   *   vocabulary, with the barrel its producer published: independent
   *   parent-local neutral data, each bar on a spherical joint about its
   *   anatomical axes (twist along the bar, flexion about the lateral axis
   *   made square to it, abduction across both). The joint is bounded by the
   *   dm_control dog's range for that joint, read from the dog's zero pose and
   *   moved to the bar's rest. Flexion that goniometry measures comes from its
   *   included angles instead: an equid's elbows, carpi, stifles, tarsi and
   *   fetlocks from the clinical tables (`AutoMovieArchetypeEquineJointLimits`),
   *   where a row measured extended only standing under full weight leaves
   *   extension open to the whole circle, and any other quadruped's elbows,
   *   carpi, stifles and tarsi from a dog's passive goniometry. Every range
   *   holds the bar's rest; a side that does not reach it is open to the whole
   *   circle. A face bone the species does not lay is left out. The
   *   reader refuses an animal that is no quadruped's and throws a
   *   `RangeError` for a missing bone part or transform.
   */
  export function prepareOf(
    source: Pick<AutoMovieArchetype, "parts">,
  ): (
    animal: Pick<AutoMovieArchetype, "id" | "archetype" | "record" | "parts">,
  ) => IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> {
    return prepareOfQuadrupedSkeletonArchetype(source);
  }

  /**
   * Pose an animal's real links and explicitly attached parts/contacts by
   * generic FK.
   *
   * @param animal The independent rest animal; it is not changed.
   * @param joints Current degree rotations, each at its bone's place in
   *   {@link BONES}; absent bones stay at neutral.
   * @param parts A carrier for every non-bone part, such as ears, tack or a
   *   hump; none for the part-skinned coat, which stays and is deformed by
   *   its bars.
   * @param contacts A carrier for every affordance; no contact is left behind
   *   by inference.
   * @param root Optional rigid model-space placement of the complete rig.
   * @returns A new model with moved links, accessories and contact frames.
   * @throws {RangeError} For incomplete/unknown carriers or an inadmissible
   *   rig/query.
   */
  export function pose<Id extends string, Dimension extends string>(
    animal: AutoMovieArchetype<Id, Dimension>,
    joints: readonly (QuadrupedSkeletonRotation | undefined)[],
    parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[],
    contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[],
    root?: IAutoMovieTransform,
  ): AutoMovieArchetype<Id, Dimension> {
    return poseQuadrupedSkeletonArchetype<Id, Dimension>(
      animal,
      joints,
      parts,
      contacts,
      root,
    );
  }

  /**
   * Emit parts and source contacts from two complete admitted FK states.
   *
   * @param animal Source model, unchanged; null accessory transforms mean
   *   identity.
   * @param rest Complete neutral frames of this source's quadruped tree, each
   *   at its bone's place in {@link BONES}.
   * @param posed Complete current frames of that same admitted tree, placed
   *   alike.
   * @param parts Explicit carrier for every non-bone part; none for the
   *   part-skinned coat.
   * @param contacts Explicit carrier for every original affordance.
   * @returns A model owning new part geometry/transforms and current contact
   *   frames.
   * @throws {RangeError} For incomplete vocabularies, missing/unknown carriers
   *   or non-rigid frames.
   */
  export function apply<Id extends string, Dimension extends string>(
    animal: AutoMovieArchetype<Id, Dimension>,
    rest: readonly (IAutoMovieTransform | undefined)[],
    posed: readonly (IAutoMovieTransform | undefined)[],
    parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[],
    contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[],
  ): AutoMovieArchetype<Id, Dimension> {
    return emitApplyQuadrupedCarrierPose(animal, rest, posed, parts, contacts);
  }
}
