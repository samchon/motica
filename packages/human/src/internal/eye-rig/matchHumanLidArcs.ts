/**
 * Pair two sampled lid arcs by reciprocal nearest neighbours.
 *
 * PCL fd39f32a, CorrespondenceEstimation::determineReciprocalCorrespondences.
 * Use scalar distances and visit both directions in one pass. The caller
 * checks the order when an arc can double back at a canthus.
 *
 * @param a First arc's coordinates in traversal order.
 * @param b Second arc's coordinates in the same direction.
 * @returns Interior pairs of indices in increasing order.
 */
export function matchHumanLidArcs(
  a: ArrayLike<number>,
  b: ArrayLike<number>,
): [number, number][] {
  const nearestA: Int32Array = new Int32Array(b.length);
  const nearestB: Int32Array = new Int32Array(a.length);
  const gapA: Float64Array = new Float64Array(a.length).fill(Infinity);
  const gapB: Float64Array = new Float64Array(b.length).fill(Infinity);
  for (let i: number = 0; i < a.length; ++i)
    for (let j: number = 0; j < b.length; ++j) {
      const distance: number = Math.abs(a[i]! - b[j]!);
      if (distance < gapA[i]!) {
        gapA[i] = distance;
        nearestB[i] = j;
      }
      if (distance < gapB[j]!) {
        gapB[j] = distance;
        nearestA[j] = i;
      }
    }
  const pairs: [number, number][] = [];
  for (let i: number = 1; i + 1 < a.length; ++i) {
    const j: number = nearestB[i]!;
    if (j === 0 || j + 1 >= b.length || nearestA[j] !== i) continue;
    pairs.push([i, j]);
  }
  return pairs;
}
