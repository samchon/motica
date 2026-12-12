import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieQuaternion,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { prepareOfQuadrupedSkeletonArchetype } from "../quadruped-anatomy/prepareOfQuadrupedSkeletonArchetype";
import type { IQuadrupedWorldPoseCarriers } from "./IQuadrupedWorldPoseCarriers";
import type { IQuadrupedWorldPoseLink } from "./IQuadrupedWorldPoseLink";
import type { IQuadrupedWorldPosePose } from "./IQuadrupedWorldPosePose";
import type { IQuadrupedWorldPosePrepared } from "./IQuadrupedWorldPosePrepared";
import type { IQuadrupedWorldPoseRotationRead } from "./IQuadrupedWorldPoseRotationRead";
import { emitApplyQuadrupedCarrierPose } from "./emitApplyQuadrupedCarrierPose";
import { framesQuadrupedWorldPose } from "./framesQuadrupedWorldPose";
import { prepareQuadrupedFrames } from "./prepareQuadrupedFrames";

/**
 * A quadruped's displayed pose as a world root frame and parent-local bone
 * rotations, the form an inertialized cut between two of its performances is
 * blended in.
 *
 * A performance of the shared quadruped body poses its bars, the face bars the
 * animal lays among them, about fixed parent-local attachments
 * (`prepareOfQuadrupedSkeletonArchetype`), so its pose
 * at one second is the trunk's world frame and each bone's rotation relative to
 * its parent. `read` takes that pose from any emitted model and its placement;
 * `emit` lays a pose back onto the source animal through the same carriers,
 * under a chosen placement. `capture` binds the transitions between the two
 * performances using the engine's world-frame and local rotation
 * inertialization. The cuts keep the full bounded follow-through.
 * @param animal The source animal in its neutral pose, never changed.
 * @param carriers The bone carrying each non-bone part and each contact, as
 * `QuadrupedCarriage.of` gives them.
 * @returns The prepared reader, emitter and blender.
 * @throws {RangeError} When the animal lacks a bar of the shared quadruped
 * body.
 */
export function QuadrupedWorldPose<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  carriers: IQuadrupedWorldPoseCarriers,
): IQuadrupedWorldPosePrepared<Id, D> {
  const framesOf: ReturnType<typeof prepareQuadrupedFrames> =
    prepareQuadrupedFrames(animal, QUADRUPED_SKELETON_BONES);
  const rig: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> =
    prepareOfQuadrupedSkeletonArchetype(animal)(animal);
  // The rig is read from these frames, so they are its neutral pose, each at its bone's skeleton place.
  const neutral: readonly (IAutoMovieTransform | undefined)[] = framesOf(animal);
  const bones: readonly IQuadrupedWorldPoseLink[] = rig.bones.map(
    (
      bone: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>["bones"][number],
    ): IQuadrupedWorldPoseLink => ({
      bone: bone.bone,
      parent: bone.parent,
      attachment: { ...bone.rest.translation },
    }),
  );
  const joints: readonly IQuadrupedWorldPoseRotationRead[] = bones.flatMap(
    ({ bone, parent }: IQuadrupedWorldPoseLink): IQuadrupedWorldPoseRotationRead[] =>
      parent === null
        ? []
        : [
            {
              index: QUADRUPED_SKELETON_INDEX[bone],
              parent: QUADRUPED_SKELETON_INDEX[parent],
            },
          ],
  );
  return { neutral, read, emit, capture };

  /**
   * The trunk's world frame and every bone's rotation relative to its parent.
   */
  function read(
    model: AutoMovieArchetype<Id, D>,
    placement: IAutoMovieTransform,
  ): IQuadrupedWorldPosePose {
    const frames: readonly (IAutoMovieTransform | undefined)[] = framesOf(model);
    const local: IAutoMovieQuaternion[] = [];
    for (const { index, parent } of joints)
      local[index] = AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(frames[parent]!.rotation),
        frames[index]!.rotation,
      );
    return {
      root: AutoMovieArchetypeFrame.compose(
        placement,
        frames[QUADRUPED_SKELETON_INDEX.trunk]!,
      ),
      local,
    };
  }

  /**
   * Lay a world pose on the source animal under a placement.
   */
  function emit(
    pose: IQuadrupedWorldPosePose,
    placement: IAutoMovieTransform,
  ): AutoMovieArchetype<Id, D> {
    return emitApplyQuadrupedCarrierPose(
      animal,
      neutral,
      framesQuadrupedWorldPose(bones, pose, placement),
      carriers.parts,
      carriers.contacts,
    );
  }

  /**
   * Bind the two frames at the cut and their one-sided samples. Reading the
   * transition needs only the incoming pose at the requested second.
   */
  function capture(
    source: IQuadrupedWorldPosePose,
    sourceBefore: IQuadrupedWorldPosePose,
    target: IQuadrupedWorldPosePose,
    targetAfter: IQuadrupedWorldPosePose,
    step: number,
    duration: number,
  ): (
    elapsed: number,
    pose: IQuadrupedWorldPosePose,
  ) => IQuadrupedWorldPosePose {
    const root: ReturnType<
      typeof AutoMovieEngineMotionSampling.prepareInertialTransform
    > = AutoMovieEngineMotionSampling.prepareInertialTransform(
      [sourceBefore.root, source.root],
      [target.root, targetAfter.root],
      step,
      duration,
      true,
    );
    const rotations: ReturnType<
      typeof AutoMovieEngineMotionSampling.prepareInertialRotation
    >[] = [];
    source.local.forEach(
      (rotation: IAutoMovieQuaternion | undefined, k: number): void => {
        if (rotation === undefined) return;
        rotations[k] = AutoMovieEngineMotionSampling.prepareInertialRotation(
          [sourceBefore.local[k]!, rotation],
          [target.local[k]!, targetAfter.local[k]!],
          step,
          duration,
          true,
        );
      },
    );
    return (
      elapsed: number,
      pose: IQuadrupedWorldPosePose,
    ): IQuadrupedWorldPosePose => {
      const local: IAutoMovieQuaternion[] = [];
      pose.local.forEach(
        (rotation: IAutoMovieQuaternion | undefined, k: number): void => {
          if (rotation === undefined) return;
          local[k] = rotations[k]?.(elapsed, rotation) ?? rotation;
        },
      );
      return { root: root(elapsed, pose.root), local };
    };
  }
}
