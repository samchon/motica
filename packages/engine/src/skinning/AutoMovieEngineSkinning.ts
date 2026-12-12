import {
  type AutoMovieHumanoidBone,
  type IAutoMovieHelperBone,
  type IAutoMovieHelperPose,
  type IAutoMovieJointAxes,
  type IAutoMovieMesh,
  type IAutoMovieMeshMorphTarget,
  type IAutoMoviePose,
  type IAutoMovieQuaternion,
  type IAutoMovieResolvedBone,
  type IAutoMovieSkinRollHelper,
  type IAutoMovieTransform,
} from "@automovie/interface";

import { prepareHelperLocals as prepareHelperLocalsOwner } from "../internal/helper-joints/prepareHelperLocals";
import { prepareMorphTargetWeights as prepareMorphTargetWeightsOwner } from "../internal/skinning/prepareMorphTargetWeights";
import { prepareSkinJacobians as prepareSkinJacobiansOwner } from "../internal/skinning/prepareSkinJacobians";
import { prepareSkinMesh as prepareSkinMeshOwner } from "../internal/skinning/prepareSkinMesh";
import { prepareSkinMeshInto as prepareSkinMeshIntoOwner } from "../internal/skinning/prepareSkinMeshInto";
import { resolveSkinRollHelperRotation as resolveSkinRollHelperRotationOwner } from "../internal/skinning/resolveSkinRollHelperRotation";

/** Public pose-driven mesh deformation operations. */
export namespace AutoMovieEngineSkinning {
  /**
   * Prepare pose-driven morph target weights, one per target.
   *
   * A target without a driver yields `undefined`. Supports both single-axis
   * and multi-factor compound drivers, each reading a humanoid bone's angle
   * from the pose's joints or a skeleton helper's from its helpers.
   */
  export function prepareMorphTargetWeights(
    targets: readonly Pick<IAutoMovieMeshMorphTarget, "name" | "driver">[],
  ): (pose: IAutoMoviePose) => (number | undefined)[] {
    return prepareMorphTargetWeightsOwner(targets);
  }

  /**
   * Prepare admitted mesh vertices and rest bones for skinning by posed bones,
   * and by the pose's helpers when the skeleton's `helpers` are given.
   *
   * A helper's scale scales the skin it carries before blending, Kavan et al.
   * 2008's split of a joint's non-rigid part from its blended rigid part.
   * `jointAxes` are the twist-swing sources' clinical axes, as
   * `AutoMovieEngineKinematics.skeletonJointAxes` merges them.
   */
  export function prepareSkinMesh(
    mesh: IAutoMovieMesh,
    rest: readonly IAutoMovieResolvedBone[],
    helpers?: readonly IAutoMovieHelperBone[],
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): (
    posed: readonly IAutoMovieResolvedBone[],
    morphWeights?: readonly (number | undefined)[],
    helperPoses?: readonly IAutoMovieHelperPose[],
  ) => number[] {
    return prepareSkinMeshOwner(mesh, rest, helpers, jointAxes);
  }

  /**
   * Prepare a zero-allocation skinning evaluator writing posed vertex
   * positions `[x, y, z, ...]` into a caller-owned `Float64Array`, posing the
   * skeleton's `helpers`, when given, by the pose's helper articulation.
   *
   * A helper's scale scales the skin it carries before blending, Kavan et al.
   * 2008's split of a joint's non-rigid part from its blended rigid part.
   * `jointAxes` are the twist-swing sources' clinical axes, as
   * `AutoMovieEngineKinematics.skeletonJointAxes` merges them.
   */
  export function prepareSkinMeshInto(
    mesh: IAutoMovieMesh,
    rest: readonly IAutoMovieResolvedBone[],
    helpers?: readonly IAutoMovieHelperBone[],
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): (
    posed: readonly IAutoMovieResolvedBone[],
    out: Float64Array,
    morphWeights?: readonly (number | undefined)[],
    helperPoses?: readonly IAutoMovieHelperPose[],
  ) => Float64Array {
    return prepareSkinMeshIntoOwner(mesh, rest, helpers, jointAxes);
  }

  /**
   * Prepare the reader of skinning's linear part at chosen vertices: the 3 x 3
   * matrix carrying a rest-space displacement of a vertex, such as a morph
   * target's, to its posed displacement as `prepareSkinMeshInto` skins it.
   * Skinning is affine in the rest position for fixed weights, so the matrix
   * is exact.
   *
   * @returns The reader writing nine row-major entries per listed vertex into
   *   `out`.
   */
  export function prepareSkinJacobians(
    mesh: IAutoMovieMesh,
    rest: readonly IAutoMovieResolvedBone[],
    helpers?: readonly IAutoMovieHelperBone[],
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): (
    posed: readonly IAutoMovieResolvedBone[],
    vertices: ArrayLike<number>,
    out: Float64Array,
    helperPoses?: readonly IAutoMovieHelperPose[],
  ) => Float64Array {
    return prepareSkinJacobiansOwner(mesh, rest, helpers, jointAxes);
  }

  /**
   * Prepare the posed local frames of a skeleton's helpers: each helper's rest
   * rotation times its clinical angles on its axes, its rest translation plus
   * its slide, relative to its parent, and the scale of the skin it carries. A
   * helper with `twistSwing` turns by its shares of its source's swing and
   * twist about the source's twist axis instead, in the source's rest axes,
   * read from the posed bones. A helper the pose does not list rests, and a
   * twist-swing helper rests without posed bones.
   *
   * @param helpers The skeleton's helpers, parents before children.
   * @param rest The skeleton's rest bones; needed when a helper has
   *   `twistSwing`.
   * @param jointAxes The twist-swing sources' clinical axes, as
   *   `AutoMovieEngineKinematics.skeletonJointAxes` merges them.
   * @returns The reader of a pose and its resolved bones, one local frame per
   *   helper in `helpers` order, in records reused across calls.
   */
  export function prepareHelperLocals(
    helpers: readonly IAutoMovieHelperBone[],
    rest?: readonly IAutoMovieResolvedBone[],
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): (
    pose: Pick<IAutoMoviePose, "helpers">,
    posed?: readonly IAutoMovieResolvedBone[],
  ) => readonly Pick<IAutoMovieTransform, "translation" | "rotation" | "scale">[] {
    return prepareHelperLocalsOwner(helpers, rest, jointAxes);
  }

  /**
   * Evaluate one VRM 1.0 roll-constrained helper joint's local rotation from
   * its source humanoid bone's rest and posed local rotations.
   */
  export function resolveRollHelperRotation(
    sourceRestLocal: IAutoMovieQuaternion,
    sourcePosedLocal: IAutoMovieQuaternion,
    helper: Pick<
      IAutoMovieSkinRollHelper,
      "parent" | "source" | "rest" | "rollAxis" | "weight"
    >,
  ): IAutoMovieQuaternion {
    return resolveSkinRollHelperRotationOwner(
      sourceRestLocal,
      sourcePosedLocal,
      helper,
    );
  }
}
