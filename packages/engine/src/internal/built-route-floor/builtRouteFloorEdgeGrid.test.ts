import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";
import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import type { IBuiltRouteFloorGrid } from "./IBuiltRouteFloorGrid";
import { allNearbyBuiltRouteFloorEdges } from "./allNearbyBuiltRouteFloorEdges";
import { BUILT_ROUTE_CLEARANCE_SLACK } from "./BUILT_ROUTE_CLEARANCE_SLACK";
import {
  prepareBuiltRouteFloorEdgeGrid,
} from "./prepareBuiltRouteFloorEdgeGrid";

const boundary: IAutoMovieVector3[] = [
  at(0, 0), at(4, 0), at(4, 4), at(0, 4),
];
const edges: IBuiltRouteFloorEdge[] = boundary.map(
  (from: IAutoMovieVector3, i: number): IBuiltRouteFloorEdge => ({
    from,
    to: boundary[(i + 1) % boundary.length]!,
    closest: (point: IAutoMovieVector3): IAutoMovieVector3 => point,
  }),
);

test("indexes the two bounding edges of each square cell in row-major order", (): void => {
  const grid: IBuiltRouteFloorGrid = prepareBuiltRouteFloorEdgeGrid(edges, 0.25);
  assert.deepEqual([grid.x, grid.z, grid.size, grid.columns, grid.rows], [0, 0, 2, 2, 2]);
  assert.deepEqual(grid.cells, [[0, 3], [0, 1], [2, 3], [1, 2]]);

  const wide: IBuiltRouteFloorGrid = prepareBuiltRouteFloorEdgeGrid(edges, 5);
  assert.deepEqual([wide.size, wide.columns, wide.rows, wide.maximumDiscRadius], [4, 1, 1, 2]);
  assert.deepEqual(wide.cells, [[0, 1, 2, 3]]);
});

test("calls each shared edge once per traversal and respects a refused edge", (): void => {
  const floor: IBuiltRouteFloor = preparedFloor();
  const start: IAutoMovieVector3 = at(0.5, 0.5);
  const end: IAutoMovieVector3 = at(3.5, 0.5);
  const passed: number[] = [];
  const observed = (edge: IBuiltRouteFloorEdge): boolean => {
    passed.push(edges.indexOf(edge));
    return true;
  };
  assert.equal(allNearbyBuiltRouteFloorEdges(floor, start, end, observed), true);
  assert.deepEqual(passed, [0, 3, 1]);
  passed.length = 0;
  assert.equal(allNearbyBuiltRouteFloorEdges(floor, end, start, observed), true);
  assert.deepEqual(passed, [0, 1, 3]);

  passed.length = 0;
  const completed: boolean = allNearbyBuiltRouteFloorEdges(
    floor,
    start,
    end,
    (edge: IBuiltRouteFloorEdge): boolean => {
      passed.push(edges.indexOf(edge));
      return edge !== edges[3];
    },
  );
  assert.equal(completed, false);
  assert.deepEqual(passed, [0, 3]);
});

function at(x: number, z: number): IAutoMovieVector3 {
  return { x, y: 0, z };
}

function preparedFloor(): IBuiltRouteFloor {
  return {
    space: "square",
    surface: { id: "square", kind: "floor", polygon: boundary, height: { kind: "constant", value: 0 } },
    radius: 0.25,
    minimumClearance: 0.25 * (1 - BUILT_ROUTE_CLEARANCE_SLACK),
    canFitDisc: true,
    headroom: () => true,
    placeOuter: () => "inside",
    cuts: [],
    ground: () => 0,
    edges,
    grid: {
      x: 0,
      z: 0,
      size: 2,
      columns: 2,
      rows: 2,
      maximumDiscRadius: 2,
      margin: 0,
      cells: [[0, 3], [0, 1], [2, 3], [1, 2]],
      marks: new Uint32Array(4),
      stamp: 0,
    },
    corners: [],
    cornerDistances: null,
  };
}
