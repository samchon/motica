import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";
import type { IBuiltRouteFloorGrid } from "./IBuiltRouteFloorGrid";
import { visitBuiltRouteFloorGridCells } from "./visitBuiltRouteFloorGridCells";

const grid: IBuiltRouteFloorGrid = {
  x: 0,
  z: 0,
  columns: 4,
  rows: 3,
  maximumDiscRadius: 1.5,
  size: 1,
  margin: 0,
  cells: Array.from({ length: 12 }, (): number[] => []),
  marks: new Uint32Array(),
  stamp: 0,
};

test("visits cells from the segment's start toward its end in either direction", (): void => {
  const west: IAutoMovieVector3 = plan(0.5, 1.5);
  const east: IAutoMovieVector3 = plan(2.5, 1.5);
  assert.deepEqual(cells(west, east), [4, 5, 6]);
  assert.deepEqual(cells(east, west), [6, 5, 4]);
});

test("clamps an exterior vertical segment to the edge column even at its reach", (): void => {
  assert.deepEqual(cells(plan(-0.25, 2.5), plan(-0.25, 0.5), 0.2), [8, 4, 0]);
});

test("stops visiting cells when the visitor refuses to continue", (): void => {
  const observed: number[] = [];
  const completed: boolean = visitBuiltRouteFloorGridCells(
    grid,
    plan(0.5, 1.5),
    plan(3.5, 1.5),
    0,
    (cell: number): boolean => {
      observed.push(cell);
      return cell !== 5;
    },
  );
  assert.equal(completed, false);
  assert.deepEqual(observed, [4, 5]);
});

function plan(x: number, z: number): IAutoMovieVector3 {
  return { x, y: 0, z };
}

function cells(
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  reach: number = 0,
): number[] {
  const result: number[] = [];
  const completed: boolean = visitBuiltRouteFloorGridCells(
    grid,
    from,
    to,
    reach,
    (cell: number): boolean => {
      result.push(cell);
      return true;
    },
  );
  assert.equal(completed, true);
  return result;
}
