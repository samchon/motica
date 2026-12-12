import type {
  AutoMovieHumanoidBone,
  IAutoMovieBody,
  IAutoMovieCapsuleProxy,
  IAutoMovieMesh,
  IAutoMovieMeshTopologyValidationProps,
  IAutoMovieValidateSelfIntersection,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationAppendRangeSink,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { validateBody as validateBodyImplementation } from "../internal/shape-validation/validateBody";
import { validateCapsule as validateCapsuleImplementation } from "../internal/shape-validation/validateCapsule";
import { validateMesh as validateMeshImplementation } from "../internal/shape-validation/validateMesh";
import { validateMeshTopology as validateMeshTopologyImplementation } from "../internal/shape-validation/validateMeshTopology";
import { validateSelfIntersection as validateSelfIntersectionImplementation } from "../internal/shape-validation/validateSelfIntersection";

/** Validate meshes, bodies, capsules and self-intersection. */
export namespace AutoMovieEngineShapeValidation {
  /**
   * Admit tuple/cardinality buffers, dense numeric elements, vertex references,
   * skin bindings, a part skin's packing (its joints are the owning model's to
   * judge), morph targets and their drivers, and shared welded topology.
   */
  export function validateMesh(
    mesh: IAutoMovieMesh,
    path: string,
    boneNames: ReadonlySet<string>,
    collector: IAutoMovieViolationAppendRangeSink,
  ): void {
    validateMeshImplementation(mesh, path, boneNames, collector);
  }

  /**
   * Run shared welded topology checks with caller-selected closedness policy
   * and return canonical validation.
   */
  export function validateMeshTopology(
    props: IAutoMovieMeshTopologyValidationProps,
  ): IAutoMovieConstraintValidation {
    return validateMeshTopologyImplementation(props);
  }

  /**
   * Require positive mass, declared restitution in inclusive [0,1], optional
   * static and kinetic friction, optional center-of-mass coordinates and the
   * declared drag and contact ranges, a round body's gyration no more than a
   * thin shell's 2/3, all its mass at its radius. A missing restitution remains
   * unknown and does not invalidate kinematic model construction.
   */
  export function validateBody(
    body: IAutoMovieBody,
    path: string,
    collector: IAutoMovieViolationAppendRangeSink,
  ): void {
    validateBodyImplementation(body, path, collector);
  }

  /**
   * Require distinct skeleton endpoints that are declared and FK-reachable,
   * plus positive radius.
   */
  export function validateCapsule(
    capsule: IAutoMovieCapsuleProxy,
    path: string,
    skeletonBones: ReadonlySet<AutoMovieHumanoidBone>,
    reachableBones: readonly AutoMovieHumanoidBone[],
    collector: IAutoMovieViolationAppendSink,
  ): boolean {
    return validateCapsuleImplementation(
      capsule,
      path,
      skeletonBones,
      reachableBones,
      collector,
    );
  }

  /**
   * Sample valid capsule pairs through FK and warn when segment distance is
   * less than summed radii. A nonpositive rate yields a range finding before
   * the pose sweep.
   */
  export function validateSelfIntersection(
    props: IAutoMovieValidateSelfIntersection.IProps,
  ): IAutoMovieConstraintValidation {
    return validateSelfIntersectionImplementation(props);
  }
}
