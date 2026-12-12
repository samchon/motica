import type {
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryTrackLinkage,
  IAutoMovieRecoveryTrackPair,
  IAutoMovieResult,
} from "@automovie/interface";

import { findRecoveryComponentRoot } from "../connectivity/findRecoveryComponentRoot";
import { refuseRecoveryCameraBudget } from "../operation-results/refuseRecoveryCameraBudget";

/** Link reciprocal appearance matches into tracks in source view order. */
export function linkRecoveryCameraTracks(
  features: readonly IAutoMovieRecoveryImageFeaturesExtraction.IResult[],
  pairs: readonly IAutoMovieRecoveryTrackPair[],
  budget: IAutoMovieRecoveryCameraMapBudget,
): IAutoMovieResult<IAutoMovieRecoveryTrackLinkage, IAutoMovieRecoveryError.ICameraBudget, null> {
  const offsets: number[] = [0];
  for (const feature of features)
    offsets.push(offsets[offsets.length - 1]! + feature.points.length);
  const parent: number[] = Array.from(
    { length: offsets[offsets.length - 1]! },
    (_: unknown, at: number): number => at,
  );
  const linked: Set<number> = new Set<number>();
  let intersectionMatches: number = 0;
  for (const pair of pairs) {
    const reverse: Set<string> = new Set(
      pair.reverse.map(
        (match: (typeof pair.reverse)[number]): string =>
          `${match.secondIndex}:${match.firstIndex}`,
      ),
    );
    for (const match of pair.forward)
      if (reverse.has(`${match.firstIndex}:${match.secondIndex}`)) {
        const a: number = offsets[pair.first]! + match.firstIndex,
          b: number = offsets[pair.second]! + match.secondIndex;
        const first: number = findRecoveryComponentRoot(parent, a),
          second: number = findRecoveryComponentRoot(parent, b);
        parent[Math.max(first, second)] = Math.min(first, second);
        linked.add(a);
        linked.add(b);
        intersectionMatches++;
        if (linked.size > budget.maxObservations)
          return refuseRecoveryCameraBudget(
            "$input.budget.maxObservations", linked.size, budget.maxObservations,
            "camera-map: linked observation budget exhausted",
          );
      }
  }
  const grouped: Map<number, IAutoMovieRecoveryMapObservation[]> = new Map();
  for (const node of [...linked].sort(
    (a: number, b: number): number => a - b,
  )) {
    const root: number = findRecoveryComponentRoot(parent, node);
    let view: number = 0;
    while (node >= offsets[view + 1]!) view++;
    const featureIndex: number = node - offsets[view]!;
    const observations: IAutoMovieRecoveryMapObservation[] =
      grouped.get(root) ?? [];
    observations.push({
      viewIndex: view,
      featureIndex,
      pixel: [...features[view]!.points[featureIndex]!.point],
    });
    grouped.set(root, observations);
    if (grouped.size > budget.maxTracks)
      return refuseRecoveryCameraBudget(
        "$input.budget.maxTracks", grouped.size, budget.maxTracks,
        "camera-map: linked track budget exhausted",
      );
  }
  const tracks: IAutoMovieRecoveryTrackLinkage["tracks"] = [];
  let conflictingComponents: number = 0;
  for (const [id, observations] of grouped) {
    if (
      new Set(
        observations.map(
          (observation: IAutoMovieRecoveryMapObservation): number =>
            observation.viewIndex,
        ),
      ).size !== observations.length
    )
      conflictingComponents++;
    else tracks.push({ id, observations });
  }
  return {
    success: true,
    value: {
      tracks,
      linkedObservations: linked.size,
      components: grouped.size,
      conflictingComponents,
      intersectionMatches,
    },
  };
}
