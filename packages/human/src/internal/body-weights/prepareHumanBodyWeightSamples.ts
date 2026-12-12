import type { AutoMovieSkinJoint, AutoMovieVector3Tuple } from "@automovie/interface";

/**
 * Interpolate registered body samples with the compact modified Shepard
 * weights used in bindHumanFaceUnits. Renka 1988 (Algorithm 661, QS3VAL)
 * recommends 32 neighbours. The next distance gives a continuous radius
 * at the query even when a neighbour changes. Constant nodal values keep
 * each influence nonnegative and reproduce the source row at the node.
 *
 * A balanced k-d tree splits the longest extent at its median. Visit the
 * farther child only if its half space meets the current search ball.
 * Construction owns the tree and a reusable ordered distance buffer.
 *
 * @param positions Registered HM08 xyz triples in metres.
 * @param add Accumulate a fraction of one source row into the destination.
 * @returns A synchronous reader for a trusted point and an empty row.
 */
export function prepareHumanBodyWeightSamples(
  positions: readonly number[],
  add: (row: Map<AutoMovieSkinJoint, number>, vertex: number, share: number) => void,
): (point: AutoMovieVector3Tuple, row: Map<AutoMovieSkinJoint, number>) => void {
  const count: number = positions.length / 3;
  const axis: Uint8Array = new Uint8Array(count);
  const children: Int32Array = new Int32Array(2 * count);
  function build(vertices: number[]): number {
    if (vertices.length === 0) return -1;
    let split: number = 0;
    let span: number = -1;
    for (let d: number = 0; d < 3; ++d) {
      let low: number = Infinity;
      let high: number = -Infinity;
      for (const v of vertices) {
        const value: number = positions[3 * v + d]!;
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
      if (high - low > span) {
        span = high - low;
        split = d;
      }
    }
    vertices.sort((a: number, b: number): number => positions[3 * a + split]! - positions[3 * b + split]!);
    const middle: number = vertices.length >>> 1;
    const vertex: number = vertices[middle]!;
    axis[vertex] = split;
    children[2 * vertex] = build(vertices.slice(0, middle));
    children[2 * vertex + 1] = build(vertices.slice(middle + 1));
    return vertex;
  }
  const root: number = build(Array.from({ length: count }, (_, i: number): number => i));
  const limit: number = Math.min(32, count - 1);
  const ids: Int32Array = new Int32Array(limit + 1);
  const distances: Float64Array = new Float64Array(limit + 1);
  function visit(point: AutoMovieVector3Tuple, vertex: number): void {
    if (vertex < 0) return;
    const offset: number = 3 * vertex;
    const x: number = point[0] - positions[offset]!;
    const y: number = point[1] - positions[offset + 1]!;
    const z: number = point[2] - positions[offset + 2]!;
    const squared: number = x * x + y * y + z * z;
    if (squared < distances[limit]!) {
      let at: number = limit;
      while (at > 0 && distances[at - 1]! > squared) {
        distances[at] = distances[at - 1]!;
        ids[at] = ids[at - 1]!;
        --at;
      }
      distances[at] = squared;
      ids[at] = vertex;
    }
    const delta: number = axis[vertex] === 0 ? x : axis[vertex] === 1 ? y : z;
    const near: number = delta < 0 ? 0 : 1;
    visit(point, children[2 * vertex + near]!);
    if (delta * delta < distances[limit]!)
      visit(point, children[2 * vertex + 1 - near]!);
  }
  return (point: AutoMovieVector3Tuple, row: Map<AutoMovieSkinJoint, number>): void => {
    distances.fill(Infinity);
    visit(point, root);
    // The face binding uses the same squared one-nanometre coincidence test.
    if (distances[0]! <= 1e-18) {
      add(row, ids[0]!, 1);
      return;
    }
    const radius: number = Math.sqrt(distances[limit]!);
    let sum: number = 0;
    for (let i: number = 0; i < limit; ++i) {
      const distance: number = Math.sqrt(distances[i]!);
      const weight: number = ((radius - distance) / (radius * distance)) ** 2;
      distances[i] = weight;
      sum += weight;
    }
    // Equal distances give equal weights by symmetry.
    if (sum === 0) {
      for (const id of ids) add(row, id, 1 / ids.length);
      return;
    }
    for (let i: number = 0; i < limit; ++i) add(row, ids[i]!, distances[i]! / sum);
  };
}
