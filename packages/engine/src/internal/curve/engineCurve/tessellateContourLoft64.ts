import {
  type AutoMovieVector3Tuple,
  type IAutoMovieContourLoft64,
  type IAutoMovieContourLoftEmission64,
  type IAutoMovieContourLoftSink64,
  type IAutoMoviePrepareContourDocument64Document,
} from "@automovie/interface";

import { scale as scale64 } from "../engineCurveMath64/scale";
import { computeContourNormals64 } from "./computeContourNormals64";
import { generateContourLoft64 } from "./generateContourLoft64";

/**
 * Tessellate the contour kernel into its memory result.
 *
 * Coefficients and declared incidence keep their order.
 */
export function tessellateContourLoft64(
  input: IAutoMovieContourLoft64,
  document?: IAutoMoviePrepareContourDocument64Document,
): IAutoMovieContourLoft64.IResult {
  const vertices: Readonly<AutoMovieVector3Tuple>[] = [],
    triangles: [number, number, number][] = [];
  const sources: [
    string,
    readonly Readonly<AutoMovieVector3Tuple>[],
    number[],
  ][] = [];
  const sink: IAutoMovieContourLoftSink64 = {
    vertex: (index: number, pointMm: Readonly<AutoMovieVector3Tuple>): void => {
      if (index !== vertices.length)
        throw new Error("Contour vertex order differs from its memory sink");
      vertices.push(pointMm);
    },
    triangle: (a: number, b: number, c: number): void => {
      triangles.push([a, b, c]);
    },
    construction: (
      id: string,
      pointsMm: readonly Readonly<AutoMovieVector3Tuple>[],
      phase: (pointMm: Readonly<AutoMovieVector3Tuple>) => number,
    ): void => {
      sources.push([id, pointsMm, pointsMm.map(phase)]);
    },
  };
  const generated: IAutoMovieContourLoftEmission64 =
    generateContourLoft64(input, sink, document);
  const normals: number[] = computeContourNormals64(vertices, triangles);
  return {
    primitiveRanges: generated.primitiveRanges,
    interactionObservations: generated.interactionObservations,
    stripObservations: generated.stripObservations,
    mesh: {
      positions: vertices.flatMap(
        (point: Readonly<AutoMovieVector3Tuple>): AutoMovieVector3Tuple =>
          scale64(point, 0.001),
      ),
      indices: triangles.flat(),
      normals,
      uvs: null,
      skin: null,
    },
    construction: sources.map(
      ([id, points, phases]: [
        string,
        readonly Readonly<AutoMovieVector3Tuple>[],
        number[],
      ]): IAutoMovieContourLoft64.IResult["construction"][number] => ({
        id,
        closed: true,
        points: points.map(
          (point: Readonly<AutoMovieVector3Tuple>): AutoMovieVector3Tuple =>
            scale64(point, 0.001),
        ),
        phases,
      }),
    ),
    unresolved: generated.unresolved,
  };
}
