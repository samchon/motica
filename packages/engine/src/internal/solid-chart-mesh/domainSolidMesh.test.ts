import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMissingGeometryRefusal } from "../test/engine/geometry/readMissingGeometryRefusal";
import type { AutoMovieVector2Tuple } from "@automovie/interface";


import { domainSolidMesh } from "./domainSolidMesh";

describe("domainSolidMesh", () => {
  // A 2 x 2 grid published as id 2 i + j at (station i, phase j).
  const grid = (phases: number[]): Map<number, AutoMovieVector2Tuple> =>
    new Map<number, AutoMovieVector2Tuple>([
      [0, [0, phases[0]!]],
      [1, [0, phases[1]!]],
      [2, [1, phases[0]!]],
      [3, [1, phases[1]!]],
    ]);
  const at = (i: number, j: number): number => 2 * i + j;

  test("walks all four sides of an open grid", () => {
    assert.deepEqual(domainSolidMesh(grid([0, 1]), [], [0, 1], [0, 1], at), {
      success: true,
      value: [
        { a: 0, b: 1, turn: 0 },
        { a: 2, b: 3, turn: 0 },
        { a: 0, b: 2, turn: 0 },
        { a: 1, b: 3, turn: 0 },
      ],
    });
  });

  test("closes each station side through one turn of a periodic grid and keeps no phase side", () => {
    assert.deepEqual(domainSolidMesh(grid([0, Math.PI]), [], [0, 1], [0, Math.PI], at, 2 * Math.PI), {
      success: true,
      value: [
        { a: 0, b: 1, turn: 0 },
        { a: 1, b: 0, turn: 1 },
        { a: 2, b: 3, turn: 0 },
        { a: 3, b: 2, turn: 1 },
      ],
    });
  });

  test("reads no sides for a grid without area", () => {
    assert.deepEqual(domainSolidMesh(grid([0, 1]), [], [0], [0, 1], at), { success: true, value: [] });
  });

  test("refuses a period that is not positive and coordinates that do not increase", () => {
    assert.equal(
      readMissingGeometryRefusal(domainSolidMesh(grid([0, 1]), [], [0, 1], [0, 1], at, 0)),
      "domain period must be positive",
    );
    assert.equal(
      readMissingGeometryRefusal(domainSolidMesh(grid([0, 1]), [], [0, 0], [0, 1], at)),
      "domain grid needs strictly increasing coordinates",
    );
    assert.equal(
      readMissingGeometryRefusal(domainSolidMesh(grid([0, 1]), [], [0, 1], [1, 1], at)),
      "domain grid needs strictly increasing coordinates",
    );
  });
});
