import type {
  IAutoMovieCameraInspection,
  IAutoMovieHeightRule,
  IAutoMovieScene,
  IAutoMovieShot,
  IAutoMovieSkeleton,
  IAutoMovieValidateFilmContinuity,
  IAutoMovieValidateSceneEnvironment,
  IAutoMovieValidateScriptTree,
  IAutoMovieValidateSpace,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationAppendSink,
} from "@automovie/interface";

import { classifyCameraInspection } from "../internal/production-validation/classifyCameraInspection";
import { validateFilmContinuity as internalValidateFilmContinuity } from "../internal/production-validation/validateFilmContinuity";
import { validateSceneEnvironment as internalValidateSceneEnvironment } from "../internal/production-validation/validateSceneEnvironment";
import { validateScriptTree as internalValidateScriptTree } from "../internal/production-validation/validateScriptTree";
import { validateShotArtifact as internalValidateShotArtifact } from "../internal/production-validation/validateShotArtifact";
import { validateSpace as internalValidateSpace } from "../internal/production-validation/validateSpace";
import { validateSurfaceHeightRule as internalValidateSurfaceHeightRule } from "../internal/production-validation/validateSurfaceHeightRule";

/** Validate scripts, shots, spaces, environments and camera inspection. */
export namespace AutoMovieEngineProductionValidation {
  /**
   * Resolve end/opening states in playback order and compare adjacent beat
   * boundaries for advisory discontinuity. Invalid beat bindings are reported
   * at their authored paths, with independent actors still compared.
   */
  export function validateFilmContinuity(
    props: IAutoMovieValidateFilmContinuity.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateFilmContinuity(props);
  }

  /**
   * Validate the screenplay refinement tree against its script's flat beats,
   * the structural gate a script with a `tree` must pass before commit.
   *
   * Checks, all `error` severity:
   *
   * - Node ids are non-empty and unique.
   * - Exactly one root (`parent: null`) exists and it is the `intent`: the tree
   *   refines one film-level thought; a rootless forest or a second root is two
   *   films in one script.
   * - Every `parent` resolves, the refinement axis is acyclic, and each child's
   *   kind may refine its parent's kind ({@link ALLOWED_PARENTS}); a beat is
   *   always a leaf.
   * - `temporal` and every `interactsWith` entry resolve to an existing node and
   *   never to the node itself.
   * - Beat-kind nodes join the flat `beats` 1:1: every beat node names a real
   *   beat id, no two nodes claim one beat, and every beat is claimed: a tree
   *   that forgets a beat silently drops authored structure.
   * - Dialogue anchors are finite and `>= 0` when non-null.
   * - Intent logline and theme are nonblank and exactly match the flat script
   *   header, so screenplay rendering cannot silently replace authored
   *   metadata.
   * - Group rationales are nonblank prose, rather than empty bracketed headings.
   *
   * The cross-edge semantics (feedback propagation up the refinement chain) are
   * consumed later; this validator only guarantees the graph is well-formed.
   */
  export function validateScriptTree(
    props: IAutoMovieValidateScriptTree.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateScriptTree(props);
  }

  /**
   * Admit shot/scene/camera references, performances, motion clips, polygon
   * body cue, practical surface track, flame cue, surface graphic track and
   * font source staged-node references, a bound flame's light clip, a feed
   * camera other than the shot's own, metadata and delivered-camera clearance
   * correspondence.
   *
   * A replay host can pass its staged skeleton resolver to check polygon cue
   * pivots and branch overlap on the same rig it will draw. Without a resolver,
   * cue checks cover staged node ids, duplicate targets and fields.
   */
  export function validateShotArtifact(
    shot: IAutoMovieShot,
    scene: IAutoMovieScene,
    motionIds: ReadonlySet<string> | null,
    skeleton?: (subject: string) => IAutoMovieSkeleton | null,
  ): IAutoMovieConstraintValidation {
    return internalValidateShotArtifact(shot, scene, motionIds, skeleton);
  }

  /**
   * Admit environment image/background, intensity, exposure and shadow policy.
   *
   * A declared image requires a null flat background. Color delegates to
   * validateColor's linear RGBA and matching sRGB label contract. Intensity is
   * nonnegative, exposure positive, and rotation finite degrees.
   *
   * Supplying admitted light traits also checks the supported shadow profile,
   * retaining its original scene-light paths on refusal. It collects all
   * independent faults without changing input or requiring a renderer.
   */
  export function validateSceneEnvironment(
    props: IAutoMovieValidateSceneEnvironment.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateSceneEnvironment(props);
  }

  /**
   * Admit unique surface ids and resolving walkable ids, XZ footprint rings
   * with strictly interior disjoint holes, one ground rule and optional opaque
   * color.
   */
  export function validateSpace(
    props: IAutoMovieValidateSpace.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateSpace(props);
  }

  /**
   * Record unsupported numeric values in a surface height rule.
   *
   * Constant and plane coefficients must be finite. A heightfield uses finite
   * origins, positive finite spacings and at least two knots per axis. Counts
   * must be safe integers. Each axis must advance through distinct finite
   * coordinates, and the row-major sample array must be dense and finite.
   *
   * @param rule The height rule with its world-space lengths in metres.
   * @param path Prefix of the fields reported as range violations.
   * @param collector Recipient of the violations.
   */
  export function validateSurfaceHeightRule(
    rule: IAutoMovieHeightRule,
    path: string,
    collector: IAutoMovieViolationAppendSink,
  ): void {
    internalValidateSurfaceHeightRule(rule, path, collector);
  }

  /**
   * Classify delivery framing and the available occlusion evidence.
   *
   * An excluded projection has no occlusion grade. Pixel measurements use
   * nonnegative safe integer counts, with visible at most isolated. Zero
   * isolated pixels reports an absent target footprint. A finite limit in [0,
   * 1] grades the measured ratio. Valid sparse ray counts supply evidence when
   * pixel counts are unavailable or invalid.
   *
   * @param input Framing result, optional counts and optional occlusion limit.
   * @returns The framing and status of the strongest available observation.
   */
  export function classifyAutoMovieCameraInspection(
    input: IAutoMovieCameraInspection,
  ): IAutoMovieCameraInspection.IResult {
    return classifyCameraInspection(input);
  }
}
