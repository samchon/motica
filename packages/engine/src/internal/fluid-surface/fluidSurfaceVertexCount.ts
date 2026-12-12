import type { IAutoMovieFluidGrid } from "@automovie/interface";

/** Number of corners in the full drawable lattice. */
export function fluidSurfaceVertexCount(grid: IAutoMovieFluidGrid): number {
  return (grid.columns + 1) * (grid.rows + 1);
}
