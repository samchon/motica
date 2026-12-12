import type { IAutoMovieFluidDomain } from "@automovie/interface";

import type { IFluidSurfaceCell } from "./IFluidSurfaceCell";
import type { IFluidSurfaceGrid } from "./IFluidSurfaceGrid";
import { fluidSurfaceVertexCount } from "./fluidSurfaceVertexCount";

/** Bind the vertex lattice and each nonsolid cell's corners and velocity faces. */
export function prepareFluidSurfaceGrid(
  domain: IAutoMovieFluidDomain,
): IFluidSurfaceGrid {
  const { columns, rows, origin, cellX, cellZ }: IAutoMovieFluidDomain["grid"] =
    domain.grid;
  const stride: number = columns + 1;
  const x: number[] = Array.from(
    { length: stride },
    (_: unknown, column: number): number => origin.x + column * cellX,
  );
  const u: number[] = Array.from(
    { length: stride },
    (_: unknown, column: number): number => column / columns,
  );
  const vertexCount: number = fluidSurfaceVertexCount(domain.grid);
  const positions: number[] = new Array<number>(vertexCount * 3);
  const uvs: number[] = new Array<number>(vertexCount * 2);
  for (let row: number = 0; row <= rows; ++row) {
    const first: number = row * stride;
    const z: number = origin.z + row * cellZ;
    const v: number = row / rows;
    for (let column: number = 0; column <= columns; ++column) {
      const vertex: number = first + column;
      positions[vertex * 3] = x[column]!;
      positions[vertex * 3 + 1] = 0;
      positions[vertex * 3 + 2] = z;
      uvs[vertex * 2] = u[column]!;
      uvs[vertex * 2 + 1] = v;
    }
  }
  const cells: IFluidSurfaceCell[] = [];
  for (let row: number = 0; row < rows; ++row)
    for (let column: number = 0; column < columns; ++column) {
      const index: number = row * columns + column;
      if (domain.solid[index] === false) {
        const corner: number = row * stride + column;
        cells.push({
          index,
          corners: [corner, corner + 1, corner + stride, corner + stride + 1],
          westFace: index + row,
          northFace: index + columns,
        });
      }
    }

  return {
    domain: domain.id,
    originY: origin.y,
    bed: domain.bed,
    dry: domain.solver.dryDepth,
    positions,
    uvs,
    cells,
  };
}
