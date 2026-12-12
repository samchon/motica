import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartBoundaryChordsRefinement,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Split private map chords whose fixed endpoints lie on the same side of the
 * unit square.
 */
export function refineRecoveryChartBoundaryChords(
  input: IAutoMovieRecoveryChartBoundaryChordsRefinement.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartBoundaryChordsRefinement.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  const verticesMm: Readonly<AutoMovieVector3Tuple>[] = input.verticesMm.map(
      (
        point: Readonly<AutoMovieVector3Tuple>,
      ): Readonly<AutoMovieVector3Tuple> => [...point],
    ),
    vertexKeys: string[] = [...input.vertexKeys];
  let triangles: [number, number, number][] = input.triangles.map(
    (triangle: readonly [number, number, number]): [number, number, number] => [
      ...triangle,
    ],
  );
  function key(a: number, b: number): string {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }
  const sides: Set<number>[] = input.sides.map(
    (side: readonly number[]): Set<number> => new Set(side),
  ),
    boundary: Set<string> = new Set();
  for (const side of input.sides)
    for (let i: number = 1; i < side.length; i++)
      boundary.add(key(side[i - 1]!, side[i]!));
  const edges: Map<string, IRefineRecoveryChartBoundaryChordsEdgesEntry> =
    new Map();
  for (const triangle of triangles)
    for (let i: number = 0; i < 3; i++) {
      const a: number = triangle[i]!,
        b: number = triangle[(i + 1) % 3]!,
        id: string = key(a, b),
        old: IRefineRecoveryChartBoundaryChordsOld | undefined = edges.get(id);
      if (old) old.count++;
      else edges.set(id, { a, b, count: 1 });
    }
  const midpoints: Map<string, number> = new Map();
  for (const [id, edge] of edges)
    if (
      !boundary.has(id) &&
      sides.some(
        (side: Set<number>): boolean => side.has(edge.a) && side.has(edge.b),
      )
    ) {
      if (edge.count !== 2)
        return refuseRecoveryAdmission(
          "$input.triangles", edge,
          "Two incident private triangles for each interior chord on a fixed side.",
          "A private fixed-side interior chord must have exactly two coherent incidents",
          "Correct the triangle incidence around the named chord.",
        );
      const first: number =
          vertexKeys[edge.a]! < vertexKeys[edge.b]! ? edge.a : edge.b,
        second: number = first === edge.a ? edge.b : edge.a;
      const a: Readonly<AutoMovieVector3Tuple> = verticesMm[first]!,
        b: Readonly<AutoMovieVector3Tuple> = verticesMm[second]!,
        point: Readonly<AutoMovieVector3Tuple> = [
          a[0] + (b[0] - a[0]) / 2,
          a[1] + (b[1] - a[1]) / 2,
          a[2] + (b[2] - a[2]) / 2,
        ];
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (
        point.some((value: number): boolean => Math.abs(value) === Infinity) ||
        point.every((value: number, k: number): boolean => value === a[k]) ||
        point.every((value: number, k: number): boolean => value === b[k])
      )
        return refuseRecoveryAdmission(
          "$input.verticesMm", { first, second, point },
          "A distinct physical midpoint representable between the chord endpoints.",
          "A private chord midpoint is not representable distinctly",
          "Correct the chord endpoints or use a scale that preserves its midpoint.",
        );
      const midpoint: number = verticesMm.length;
      verticesMm.push(point);
      vertexKeys.push(
        `private-chord-midpoint:${JSON.stringify([vertexKeys[first], vertexKeys[second]])}`,
      );
      midpoints.set(id, midpoint);
    }
  const output: [number, number, number][] = [];
  for (const triangle of triangles) {
    let children: [number, number, number][] = [triangle];
    for (let i: number = 0; i < 3; i++) {
      const id: string = key(triangle[i]!, triangle[(i + 1) % 3]!),
        midpoint: number | undefined = midpoints.get(id);
      if (midpoint === undefined) continue;
      const next: [number, number, number][] = [];
      for (const child of children) {
        const at: number = child.findIndex(
          (vertex: number, k: number): boolean =>
            key(vertex, child[(k + 1) % 3]!) === id,
        );
        if (at < 0) next.push(child);
        else {
          const x: number = child[at]!,
            y: number = child[(at + 1) % 3]!,
            z: number = child[(at + 2) % 3]!;
          next.push([x, midpoint, z], [midpoint, y, z]);
        }
      }
      children = next;
    }
    output.push(...children);
  }
  triangles = output;
  return {
    success: true,
    value: { verticesMm, triangles, vertexKeys, subdividedChords: midpoints.size },
  };
}

interface IRefineRecoveryChartBoundaryChordsEdgesEntry {
  a: number;
  b: number;
  count: number;
}

interface IRefineRecoveryChartBoundaryChordsOld {
  a: number;
  b: number;
  count: number;
}
