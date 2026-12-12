import type {
  IAutoMovieCreateSupportSectionQuery,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSupportSectionVertex,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { determinantMatrix3 } from "../matrix/matrixDifferentials/determinantMatrix3";
import type { ICreateSupportSectionQueryEvaluateResult } from "./ICreateSupportSectionQueryEvaluateResult";
import type { ICreateSupportSectionQueryPair } from "./ICreateSupportSectionQueryPair";
import type { ICreateSupportSectionQueryVerticesEntry } from "./ICreateSupportSectionQueryVerticesEntry";

export function createSupportSectionQuery(
  input: IAutoMovieCreateSupportSectionQuery.IInput,
): IAutoMovieCreateSupportSectionQuery.Query {
  const normals: [number, number][] = input.normals.map(
    (normal: readonly [number, number]): [number, number] => [
      normal[0],
      normal[1],
    ],
  );
  const minimumDirectionSine: number = input.minimumDirectionSine;
  const normalAngles: number[] = normals.map(
    ([x, z]: [number, number]): number => Math.atan2(z, x),
  );
  const pairs: ICreateSupportSectionQueryPair[] = [];
  for (let i: number = 0; i < normals.length; i++)
    for (let j: number = i + 1; j < normals.length; j++) {
      const a: readonly [number, number] = normals[i],
        b: readonly [number, number] = normals[j];
      const determinant: number = determinantMatrix3([
        a[0],
        a[1],
        0,
        b[0],
        b[1],
        0,
        0,
        0,
        1,
      ]);
      if (determinant !== 0)
        pairs.push({
          i,
          j,
          determinant,
          determinantSquared: determinant ** 2,
          residualSign: -Math.sign(determinant),
          weak: Math.abs(determinant) < minimumDirectionSine,
        });
    }
  const pairIndices: (number | undefined)[][] = Array.from(
    { length: normals.length },
    (): (number | undefined)[] => new Array(normals.length),
  );
  for (let index: number = 0; index < pairs.length; index++)
    pairIndices[pairs[index].i][pairs[index].j] = index;
  const normalScale: number = Math.max(
    1,
    ...normals.flatMap((normal: [number, number]): number[] =>
      normal.map(Math.abs),
    ),
  );
  // If |h| <= (MAX / 16 / C) min(1, |d|), both products, their
  // difference and division by d remain finite with rounding headroom.
  // An unprovable bound merely falls back to the original full preflight.
  const finiteOffsetLimit: number = pairs.reduce(
    (limit: number, pair: (typeof pairs)[number]): number =>
      Math.min(
        limit,
        (Number.MAX_VALUE / 16 / normalScale) *
          Math.min(1, Math.abs(pair.determinant)),
      ),
    Number.MAX_VALUE,
  );
  let previous: number[] | undefined;
  const query: IAutoMovieCreateSupportSectionQuery.Query = (offsets) => {
    if (offsets.length !== normals.length)
      return refuseGeometry("surface", "invalid-support-offsets: each plane needs one offset", {
        path: "$input.offsets",
        value: offsets,
      });
    const vertices: Map<string, ICreateSupportSectionQueryVerticesEntry> =
      new Map();
    const scale: number = Math.max(...offsets.map(Math.abs));
    const coordinates: Float64Array = new Float64Array(2 * pairs.length);
    const computed: Uint8Array = new Uint8Array(pairs.length);
    function coordinate(index: number): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | undefined {
      if (computed[index]) return undefined;
      const pair: (typeof pairs)[number] = pairs[index];
      const a: readonly [number, number] = normals[pair.i],
        b: readonly [number, number] = normals[pair.j];
      const x: number =
        (offsets[pair.i] * b[1] - a[1] * offsets[pair.j]) / pair.determinant;
      const z: number =
        (a[0] * offsets[pair.j] - offsets[pair.i] * b[0]) / pair.determinant;
      // A near-parallel pair's tiny determinant can overflow its quotient.
      if (
        overflowsBinary64(x) ||
        overflowsBinary64(z)
      )
        return refuseGeometry(
          "surface",
          "overflowed-support-intersection: chart exceeds binary64 coordinates",
          { path: "$input.offsets", value: [pair.i, pair.j] },
        );
      coordinates[2 * index] = x;
      coordinates[2 * index + 1] = z;
      computed[index] = 1;
      return undefined;
    }
    if (finiteOffsetLimit <= 0 || scale > finiteOffsetLimit)
      for (let index: number = 0; index < pairs.length; index++) {
        const fault = coordinate(index);
        if (fault !== undefined) return fault;
      }
    function evaluate(
      index: number,
    ): ICreateSupportSectionQueryEvaluateResult | IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | undefined {
      const unavailable = coordinate(index);
      if (unavailable !== undefined) return unavailable;
      const pair: (typeof pairs)[number] = pairs[index];
      const { i, j, determinantSquared, residualSign }: typeof pair = pair;
      const a: readonly [number, number] = normals[i],
        b: readonly [number, number] = normals[j];
      const x: number = coordinates[2 * index],
        z: number = coordinates[2 * index + 1];
      const epsilon: number =
        (512 * Number.EPSILON * Math.max(scale, Math.abs(x), Math.abs(z))) /
        determinantSquared;
      let tight: number[] | undefined;
      let feasible: boolean = true;
      for (let k: number = 0; k < normals.length; k++) {
        if (k === i || k === j) continue;
        const residual: number =
          normals[k][0] * x + normals[k][1] * z - offsets[k];
        const sign: number =
          Math.abs(residual) > epsilon
            ? Math.sign(residual)
            : residualSign *
              Math.sign(
                determinantMatrix3([
                  a[0],
                  a[1],
                  offsets[i],
                  b[0],
                  b[1],
                  offsets[j],
                  normals[k][0],
                  normals[k][1],
                  offsets[k],
                ]),
              );
        if (sign > 0) {
          feasible = false;
          break;
        }
        if (sign === 0) {
          tight ??= [i, j];
          tight.push(k);
        }
      }
      if (!feasible) return undefined;
      tight ??= [i, j];
      tight.sort((a: number, b: number): number => a - b);
      let canonical: number = index;
      for (let first: number = 0; first < tight.length; first++)
        for (
          let second: number = first + 1;
          second < tight.length;
          second++
        ) {
          const candidate: number | undefined =
            pairIndices[tight[first]][tight[second]];
          if (candidate === undefined) continue;
          if (pairs[candidate].weak)
            return refuseGeometry(
              "surface",
              "weak-support-boundary: feasible plane pair is unresolved",
              { path: "$input.minimumDirectionSine", value: [tight[first], tight[second]] },
            );
          canonical = Math.min(canonical, candidate);
        }
      const fault = coordinate(canonical);
      if (fault !== undefined) return fault;
      return {
        pair: [pairs[canonical].i, pairs[canonical].j],
        tight,
        point: [coordinates[2 * canonical], coordinates[2 * canonical + 1]],
      };
    }
    let seedFeasible: boolean = previous !== undefined;
    if (previous)
      for (const index of previous) {
        const vertex: ReturnType<typeof evaluate> = evaluate(index);
        if (vertex === undefined) {
          seedFeasible = false;
          break;
        }
        if ("success" in vertex) return vertex;
        vertices.set(vertex.tight.join(":"), vertex);
      }
    if (!seedFeasible || vertices.size < 3) {
      seedFeasible = false;
      vertices.clear();
      for (let index: number = 0; index < pairs.length; index++) {
        const vertex: ReturnType<typeof evaluate> = evaluate(index);
        if (vertex === undefined) continue;
        if ("success" in vertex) return vertex;
        vertices.set(vertex.tight.join(":"), vertex);
      }
    }
    const result: IAutoMovieSupportSectionVertex[] = [
      ...vertices.values(),
    ].sort(
      (a: (typeof result)[number], b: (typeof result)[number]): number =>
        pairIndices[a.pair[0]][a.pair[1]]! -
        pairIndices[b.pair[0]][b.pair[1]]!,
    );
    if (result.length < 3)
      return refuseGeometry(
        "surface",
        "unsupported-support-section: positive-area polygon required",
        { path: "$input.offsets", value: result.length },
      );
    const centre: [number, number] = result.reduce(
      (
        sum: [number, number],
        vertex: (typeof result)[number],
      ): [number, number] => [
        sum[0] + vertex.point[0] / result.length,
        sum[1] + vertex.point[1] / result.length,
      ],
      [0, 0],
    );
    result.sort(
      (a: (typeof result)[number], b: (typeof result)[number]): number =>
        Math.atan2(a.point[1] - centre[1], a.point[0] - centre[0]) -
        Math.atan2(b.point[1] - centre[1], b.point[0] - centre[0]),
    );
    let area: number = 0;
    for (let i: number = 0; i < result.length; i++) {
      const a: [number, number] = result[i].point;
      const b: [number, number] = result[(i + 1) % result.length].point;
      area +=
        (a[0] - centre[0]) * (b[1] - centre[1]) -
        (a[1] - centre[1]) * (b[0] - centre[0]);
    }
    if (area <= 0 || overflowsBinary64(area))
      return refuseGeometry("surface", "unsupported-support-section: unresolved signed area", {
        path: "$input.offsets",
        value: area,
      });
    // With distinct feasible corners, the same bounded cyclic edge system still
    // owns the polygon. Only a collapse or full search requires a new seed.
    if (seedFeasible && result.length === previous!.length) return { success: true, value: result };
    const faces: (number | undefined)[] = result.map(
      (vertex: (typeof result)[number], index: number): number | undefined =>
        vertex.tight.find((plane: number): boolean =>
          result[(index + 1) % result.length].tight.includes(plane),
        ),
    );
    const seed: (number | undefined)[] = faces.map(
      (face: number | undefined, index: number): number | undefined => {
        const before: number | undefined =
          faces[(index + faces.length - 1) % faces.length];
        return before === undefined || face === undefined
          ? undefined
          : pairIndices[Math.min(before, face)][Math.max(before, face)];
      },
    );
    const angles: number[] = faces
      .flatMap((face: number | undefined): number[] =>
        face === undefined ? [] : [face],
      )
      .map((face: number): number => normalAngles[face])
      .sort((a: number, b: number): number => a - b);
    const bounded: boolean = angles.every(
      (angle: number, index: number): boolean =>
        (index + 1 === angles.length
          ? angles[0] + 2 * Math.PI
          : angles[index + 1]) -
          angle <
        Math.PI,
    );
    const complete: number[] = seed.flatMap(
      (index: number | undefined): number[] =>
        index === undefined ? [] : [index],
    );
    previous =
      bounded && complete.length === seed.length ? complete : undefined;
    return { success: true, value: result };
  };
  return query;
}
