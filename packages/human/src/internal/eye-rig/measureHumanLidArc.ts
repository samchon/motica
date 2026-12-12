import type { AutoMovieVector3Tuple } from "@automovie/interface";

/**
 * Accumulate chord lengths along an open lid path.
 *
 * Three.js 7e89746a, Curve.getLengths, here at the mesh vertices.
 *
 * @param arc Vertex indices in traversal order.
 * @param point Position of a vertex in metres.
 * @returns Distance from the first vertex in metres.
 */
export function measureHumanLidArc(
  arc: readonly number[],
  point: (vertex: number) => AutoMovieVector3Tuple,
): Float64Array {
  const lengths: Float64Array = new Float64Array(arc.length);
  if (arc.length === 0) return lengths;
  let p: AutoMovieVector3Tuple = point(arc[0]!);
  for (let i: number = 1; i < arc.length; ++i) {
    const q: AutoMovieVector3Tuple = point(arc[i]!);
    lengths[i] = lengths[i - 1]! + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    p = q;
  }
  return lengths;
}
