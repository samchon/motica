import type { IAutoMovieSubdivisionRingEigenbasis } from "@automovie/interface";

import { EIGEN_STEPS } from "./EIGEN_STEPS";
import type { SubdivisionRingEigenbasisReader } from "./SubdivisionRingEigenbasisReader";
import type { SubdivisionRingPoints } from "./SubdivisionRingPoints";
import { normalise } from "./normalise";
import { prepareSubdivisionRingStep } from "./prepareSubdivisionRingStep";
import { subdivisionRingEigenbasisDot } from "./subdivisionRingEigenbasisDot";
import { zeroSum } from "./zeroSum";

export function prepareSubdivisionRingEigenbasis(
  sharpness: readonly number[],
  faces: number,
): SubdivisionRingEigenbasisReader {
  const edgeCoordinates: number = 3 * sharpness.length;
  const size: number = 1 + sharpness.length + faces;
  const matrix: number[][] = [];
  const step: (ring: SubdivisionRingPoints) => SubdivisionRingPoints =
    prepareSubdivisionRingStep(sharpness, faces);
  for (let j: number = 0; j < size; ++j) {
    const unit: number[] = new Array<number>(size * 3).fill(0);
    unit[j * 3] = 1;
    const refined: SubdivisionRingPoints = step({
      centre: unit.slice(0, 3),
      edges: unit.slice(3, 3 + edgeCoordinates),
      diagonals: unit.slice(3 + edgeCoordinates),
    });
    const column: number[] = [
      ...refined.centre,
      ...refined.edges,
      ...refined.diagonals,
    ];
    for (let i: number = 0; i < size; ++i)
      (matrix[i] ??= [])[j] = column[i * 3]!;
  }
  function times(w: readonly number[]): number[] {
    const out: number[] = new Array<number>(size).fill(0);
    for (let i: number = 0; i < size; ++i)
      for (let j: number = 0; j < size; ++j) out[j]! += w[i]! * matrix[i]![j]!;
    return out;
  }

  let limit: number[] = new Array<number>(size).fill(0);
  limit[0] = 1;
  let first: number[] = new Array<number>(size).fill(0);
  let second: number[] = new Array<number>(size).fill(0);
  first[0] = -1;
  first[1] = 1;
  second[0] = -1;
  second[size - 1] = 1;
  for (let step: number = 0; step < EIGEN_STEPS; ++step) {
    limit = times(limit);
    first = normalise(zeroSum(times(first)));
    second = zeroSum(times(second));
    const along: number = subdivisionRingEigenbasisDot(second, first);
    second = normalise(
      second.map((x: number, i: number): number => x - along * first[i]!),
    );
  }
  return (
    ring: SubdivisionRingPoints,
  ): IAutoMovieSubdivisionRingEigenbasis.IResult => {
    const points: number[] = [...ring.centre, ...ring.edges, ...ring.diagonals];
    function apply(weights: readonly number[]): number[] {
      return [0, 1, 2].map((axis: number): number =>
        weights.reduce(
          (sum: number, weight: number, i: number): number =>
            sum + weight * points[i * 3 + axis]!,
          0,
        ),
      );
    }
    return { limit: apply(limit), tangents: [apply(first), apply(second)] };
  };
}
