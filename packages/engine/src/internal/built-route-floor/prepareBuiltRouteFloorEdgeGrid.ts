import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import type { IBuiltRouteFloorGrid } from "./IBuiltRouteFloorGrid";
import { visitBuiltRouteFloorGridCells } from "./visitBuiltRouteFloorGridCells";

/**
 * Grid the floor's edges in square cells about as many as the edges, never
 * smaller than the radius up to the size of the floor, so a short test reads
 * a few cells and a cell holds a few edges.
 */
export function prepareBuiltRouteFloorEdgeGrid(
  edges: readonly IBuiltRouteFloorEdge[],
  radius: number,
): IBuiltRouteFloorGrid {
  let lowX: number = Infinity;
  let lowZ: number = Infinity;
  let highX: number = -Infinity;
  let highZ: number = -Infinity;
  for (const edge of edges) {
    lowX = Math.min(lowX, edge.from.x);
    lowZ = Math.min(lowZ, edge.from.z);
    highX = Math.max(highX, edge.from.x);
    highZ = Math.max(highZ, edge.from.z);
  }
  const width: number = highX - lowX;
  const depth: number = highZ - lowZ;
  const size: number = Math.max(
    Math.min(radius, Math.max(width, depth)),
    Math.sqrt((width * depth) / edges.length),
  );
  const columns: number = Math.max(1, Math.ceil(width / size));
  const rows: number = Math.max(1, Math.ceil(depth / size));
  const grid: IBuiltRouteFloorGrid = {
    x: lowX,
    z: lowZ,
    size,
    columns,
    rows,
    maximumDiscRadius: Math.min(width, depth) / 2,
    margin: size * 1e-6,
    cells: Array.from({ length: columns * rows }, (): number[] => []),
    marks: new Uint32Array(edges.length),
    stamp: 0,
  };
  edges.forEach((edge: IBuiltRouteFloorEdge, index: number): void => {
    visitBuiltRouteFloorGridCells(
      grid,
      edge.from,
      edge.to,
      0,
      (cell: number): boolean => {
        grid.cells[cell]!.push(index);
        return true;
      },
    );
  });
  return grid;
}
