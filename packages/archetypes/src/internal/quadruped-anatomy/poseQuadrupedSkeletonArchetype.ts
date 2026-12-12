import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { emitApplyQuadrupedCarrierPose } from "../quadruped-placement/emitApplyQuadrupedCarrierPose";
import type { QuadrupedSkeletonRotation } from "./QuadrupedSkeletonRotation";
import { prepareOfQuadrupedSkeletonArchetype } from "./prepareOfQuadrupedSkeletonArchetype";
import { prepareQuadrupedRigOrder } from "./prepareQuadrupedRigOrder";
import type { IQuadrupedRigOrder } from "./IQuadrupedRigOrder";

/**
 * Pose an animal's real links and explicitly attached parts/contacts by generic
 * FK.
 */
export function poseQuadrupedSkeletonArchetype<Id extends string, Dimension extends string>(
  animal: AutoMovieArchetype<Id, Dimension>,
  joints: readonly (QuadrupedSkeletonRotation | undefined)[],
  parts: readonly (AutoMovieArchetypeQuadrupedBody.Bone | undefined)[],
  contacts: readonly AutoMovieArchetypeQuadrupedBody.Bone[],
  root?: IAutoMovieTransform,
): AutoMovieArchetype<Id, Dimension> {
  const rig: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> =
    prepareOfQuadrupedSkeletonArchetype(animal)(animal);
  const reader: IAutoMovieArticulatedRigReader<AutoMovieArchetypeQuadrupedBody.Bone> =
    AutoMovieEngineKinematics.prepareArticulatedRig(rig);
  const whole: IAutoMovieArticulatedRigReader.IDemand = reader.demand();
  // The reader lists its links in its own order; the carriers read them at the skeleton's places.
  const order: IQuadrupedRigOrder = prepareQuadrupedRigOrder(reader.bones);
  return emitApplyQuadrupedCarrierPose(
    animal,
    order.skeleton(whole.read()),
    order.skeleton(whole.read(order.reader(joints), root)),
    parts,
    contacts,
  );
}
