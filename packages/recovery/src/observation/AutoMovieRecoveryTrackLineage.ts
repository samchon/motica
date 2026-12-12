import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapPolicy,
  IAutoMovieRecoveryCameraSceneInput,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoverySceneTriangulation,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieRecoveryTrackPair,
} from "@automovie/interface";

import {
  initializeRecoverySceneSeed,
} from "../internal/camera-tracks/initializeRecoverySceneSeed";
import {
  matchRecoveryImageFeatures,
} from "../internal/camera-tracks/matchRecoveryImageFeatures";
import {
  triangulateRecoverySceneTrack,
} from "../internal/camera-tracks/triangulateRecoverySceneTrack";

/** Links features and triangulates tracks across registered views. */
export namespace AutoMovieRecoveryTrackLineage {
  /**
   * Triangulate a track from observations in already registered views. The
   * point and depths use the common map gauge, and its pixel errors and
   * parallax are measured against declared limits. Repeated views, unregistered
   * observations or insufficient support produce reasons without a point.
   */
  export function triangulateSceneTrack(
    observations: readonly IAutoMovieRecoveryMapObservation[],
    poses: readonly (IAutoMovieRecoveryMapPose | null)[],
    charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
    policy: IAutoMovieRecoveryCameraMapPolicy,
    budget: IAutoMovieRecoveryCameraMapBudget,
  ): IAutoMovieRecoverySceneTriangulation {
    return triangulateRecoverySceneTrack(
      observations,
      poses,
      charts,
      policy,
      budget,
    );
  }

  /**
   * Match two admitted descriptor populations by unique reciprocal nearest
   * choices and a strict first-to-second distance ratio. Fewer than two target
   * descriptors yield no match or comparison work. A nonempty search checks its
   * comparison cap before traversal. Returned matches keep their source feature
   * indices and original pixel coordinates.
   */
  export function matchImageFeatures(
    first: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult["points"][number][],
    second: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult["points"][number][],
    ratio: number,
    maxPairs: number,
  ): ReturnType<typeof matchRecoveryImageFeatures> {
    return matchRecoveryImageFeatures(first, second, ratio, maxPairs);
  }

  /**
   * Qualify the explicit relative seed for registered views zero and one.
   * Supply their admitted charts and matches and the globally linked tracks.
   * Only direct reciprocal pairs that survive global identity lineage enter the
   * seed's conditional pose evidence.
   */
  export function initializeSceneSeed(
    input: IAutoMovieRecoveryCameraSceneInput,
    features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
    charts: readonly IAutoMovieRecoveryCameraChartCreation.IResult[],
    pairs: readonly IAutoMovieRecoveryTrackPair[],
    tracks: IAutoMovieRecoveryTrackLinkage["tracks"],
    checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
  ): ReturnType<typeof initializeRecoverySceneSeed> {
    return initializeRecoverySceneSeed(
      input,
      features,
      charts,
      pairs,
      tracks,
      checkpoint,
    );
  }
}
