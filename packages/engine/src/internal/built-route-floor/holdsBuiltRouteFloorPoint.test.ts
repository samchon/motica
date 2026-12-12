import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieRingPlacement } from "@automovie/interface";


import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import { holdsBuiltRouteFloorPoint } from "./holdsBuiltRouteFloorPoint";

// Places a plan x against a band [low, high]: its ends are the rim.
const band =
  (low: number, high: number) =>
  (x: number): AutoMovieRingPlacement =>
    x < low || x > high ? "outside" : x === low || x === high ? "boundary" : "inside";

const FLOOR: Pick<IBuiltRouteFloor, "placeOuter" | "cuts"> = {
  placeOuter: band(0, 10),
  cuts: [
    { place: band(2, 3), rimmed: true },
    { place: band(6, 7), rimmed: false },
  ],
};
const at = (x: number): boolean => holdsBuiltRouteFloorPoint(FLOOR, { x, y: 0, z: 0 });

void test("holds a point on the surface or its rim and refuses one off it", (): void => {
  assert.equal(at(5), true);
  assert.equal(at(0), true);
  assert.equal(at(-1), false);
});

void test("keeps a hole's rim on the floor but not an obstacle's rim", (): void => {
  assert.equal(at(2.5), false);
  assert.equal(at(2), true);
  assert.equal(at(6.5), false);
  assert.equal(at(6), false);
});
