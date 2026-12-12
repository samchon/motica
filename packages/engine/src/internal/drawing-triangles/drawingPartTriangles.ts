import type {
  IAutoMovieDrawingTriangle,
  IAutoMovieMesh,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { realizeGeometry } from "../primitive-meshing/realizeGeometry";
import { compose as composeMatrix4 } from "../matrix/matrix4/compose";
import { transformPoint as transformPointMatrix4 } from "../matrix/matrix4/transformPoint";

export function drawingPartTriangles(
  model: IAutoMovieModel,
  part: IAutoMovieModelPart,
): IAutoMovieDrawingTriangle[] {
  const source: IAutoMovieMesh = realizeGeometry(
    part.geometry,
  ).mesh;
  const positions: readonly number[] = source.positions;
  if (positions.length % 3 !== 0)
    throw new Error(
      `model "${model.id}" part "${part.id}" has ${positions.length} position scalars, which is not a multiple of 3`,
    );
  const vertexCount: number = positions.length / 3;
  const indices: readonly number[] =
    source.indices ??
    Array.from(
      { length: vertexCount },
      (_: unknown, index: number): number => index,
    );
  if (indices.length % 3 !== 0)
    throw new Error(
      `model "${model.id}" part "${part.id}" has ${indices.length} indices, which is not a multiple of 3`,
    );
  function corner(index: number): IAutoMovieVector3 {
    if (index < 0 || index >= vertexCount)
      throw new Error(
        `model "${model.id}" part "${part.id}" index ${index} is outside its ${vertexCount} vertices`,
      );
    return {
      x: positions[index * 3]!,
      y: positions[index * 3 + 1]!,
      z: positions[index * 3 + 2]!,
    };
  }
  const matrix: number[] | null =
    part.transform === null
      ? null
      : composeMatrix4(
          part.transform.translation,
          part.transform.rotation,
          part.transform.scale,
        );
  function place(point: IAutoMovieVector3): IAutoMovieVector3 {
    return matrix === null ? point : transformPointMatrix4(matrix, point);
  }
  const triangles: IAutoMovieDrawingTriangle[] = [];
  for (let index: number = 0; index < indices.length; index += 3)
    triangles.push({
      a: place(corner(indices[index]!)),
      b: place(corner(indices[index + 1]!)),
      c: place(corner(indices[index + 2]!)),
    });
  return triangles;
}
