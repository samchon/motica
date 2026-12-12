import type {
  AutoMovieSkinJoint,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

/**
 * Truncate nonnegative joint weights to glTF's four-influence limit, record the
 * discarded weight mass before renormalization, and normalize the kept weights
 * to sum to one.
 *
 * Given `mirror`, the joint's other side, a pair of sides tied at the cut, one
 * kept and one dropped, is dropped together, so a point on the plane of
 * symmetry keeps symmetric weights: kept alone, the side the name order
 * prefers pulled the midline toward it (Own).
 */
export function truncateAndNormalizeWeights(
  accumulated: Iterable<readonly [AutoMovieSkinJoint, number]>,
  fallback: AutoMovieSkinJoint = "hips",
  mirror?: (joint: AutoMovieSkinJoint) => AutoMovieSkinJoint,
): IAutoMovieHumanSkinWeightBinding {
  const entries: [AutoMovieSkinJoint, number][] = [];
  let totalAll: number = 0;
  for (const [joint, w] of accumulated) {
    if (w > 1e-9) {
      entries.push([joint, w]);
      totalAll += w;
    }
  }
  if (entries.length === 0 || totalAll <= 1e-12) {
    return {
      joints: [fallback, fallback, fallback, fallback],
      weights: [1, 0, 0, 0],
      discardedMass: 0,
    };
  }
  entries.sort(
    (a: [AutoMovieSkinJoint, number], b: [AutoMovieSkinJoint, number]): number =>
      b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const kept: [AutoMovieSkinJoint, number][] = entries.slice(0, 4);
  if (mirror !== undefined)
    while (kept.length > 1) {
      const [joint, w] = kept.at(-1)!;
      const other: AutoMovieSkinJoint = mirror(joint);
      const tied: boolean =
        other !== joint &&
        entries
          .slice(4)
          .some(([j, v]): boolean => j === other && Math.abs(v - w) <= 1e-12 * w);
      if (!tied) break;
      kept.pop();
    }
  let keptSum: number = 0;
  for (const [, w] of kept) keptSum += w;
  const discardedMass: number = Math.max(0, (totalAll - keptSum) / totalAll);

  const primary: AutoMovieSkinJoint = kept[0]![0];
  const joints: [
    AutoMovieSkinJoint,
    AutoMovieSkinJoint,
    AutoMovieSkinJoint,
    AutoMovieSkinJoint,
  ] = [
    kept[0]?.[0] ?? primary,
    kept[1]?.[0] ?? primary,
    kept[2]?.[0] ?? primary,
    kept[3]?.[0] ?? primary,
  ];
  const w0: number = (kept[0]?.[1] ?? 0) / keptSum;
  const w1: number = (kept[1]?.[1] ?? 0) / keptSum;
  const w2: number = (kept[2]?.[1] ?? 0) / keptSum;
  const w3: number = Math.max(0, 1 - w0 - w1 - w2);
  return {
    joints,
    weights: [w0, w1, w2, w3],
    discardedMass,
  };
}
